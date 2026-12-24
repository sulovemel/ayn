/*!
 * butterfly3d.js — 名字化蝶过场（Three.js 粒子蝴蝶）
 * 移植自 https://github.com/cjhgit/mengdie （MIT），按其许可保留出处
 * 用法：window.ButterflyStage3D(canvas).play(name, onDone)
 */
(function () {
'use strict';
window.ButterflyStage3D = function (canvas) {
if (!canvas) return null;
const _vw = canvas.clientWidth || window.innerWidth || 1280;
const _vh = canvas.clientHeight || window.innerHeight || 720;
const _aspect = _vw / _vh;
const _tiny = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    Math.min(screen.width || 9999, screen.height || 9999) <= 820;
const _cap = _tiny ? 1440 : 2560;
const WIDTH = Math.round(_aspect >= 1 ? _cap : _cap * _aspect);
const HEIGHT = Math.round(_aspect >= 1 ? _cap / _aspect : _cap);
const LOOP=28,TAU=Math.PI*2;
const renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, _tiny?1.5:2));
renderer.setClearColor(0x000000,0);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
const scene=new THREE.Scene();scene.background=null;
const camera=new THREE.PerspectiveCamera(22.9,16/9,.1,80);camera.position.set(0,0,15.9);camera.lookAt(0,0,0);
const CAM_Z=15.9;
let _lastResizeW = 0, _lastResizeH = 0;let _camBaseZ = CAM_Z;
function resize(){
 const w=canvas.clientWidth||window.innerWidth||1,h=canvas.clientHeight||window.innerHeight||1;
 if (w === _lastResizeW && h === _lastResizeH) return;
 _lastResizeW = w; _lastResizeH = h;
 renderer.setSize(w,h,false);
 const a=w/h;camera.aspect=a;camera.position.z=CAM_Z*(a<1.32?1.32/a:1);_camBaseZ=camera.position.z;camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);
const butterfly=new THREE.Group();scene.add(butterfly);
let seed=11042;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}const range=(a,b)=>a+(b-a)*rand();
const TEXT_IN=1.9,TEXT_HOLD=1.3,TEXT_MORPH=2.3,TEXT_END=TEXT_IN+TEXT_HOLD+TEXT_MORPH;const B_START=TEXT_IN+TEXT_HOLD+.6;const INTRO_DURATION=5.0,FLIGHT_START=9.9,FLIGHT_LOOP=13,FLIGHT_SPAN=9.7,RISE_START=19.6,RISE_DURATION=2.1,DISSOLVE_START=20.9,DISSOLVE_DURATION=2.6;
const FINISH_TIME=DISSOLVE_START+2.4;
const uniforms={uDustTop:{value:2},uDustBottom:{value:-2},uDissolve:{value:0},uFlight:{value:0},uTime:{value:0},uUnfold:{value:0},uPhase:{value:0},uPixel:{value:WIDTH/1920},uForeAngle:{value:.035},uHindAngle:{value:.035},uFlex:{value:0},uActivity:{value:0},uHaloWidth:{value:1},uHaloStrength:{value:1}};
const deformation=`
 uniform float uDissolve;uniform float uDustTop;uniform float uDustBottom;uniform float uFlight;uniform float uTime;uniform float uUnfold;uniform float uPhase;uniform float uForeAngle;uniform float uHindAngle;uniform float uFlex;uniform float uActivity;
 float dustHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
 float dustFront(float worldY){return clamp((uDustTop-worldY)/max(.01,uDustTop-uDustBottom),0.,1.)*.70;}
 float dustProgress(vec3 p,float kind,float worldY){
  if(kind<-.5&&kind> -1.5)return 0.;
  float born=dustFront(worldY)+dustHash(p)*.045;
  return smoothstep(born,born+.23,uDissolve);
 }
 vec3 driftWorld(vec3 world,vec3 source,float kind){
  float progress=dustProgress(source,kind,source.y),h=dustHash(source);
  world.y+=progress*(1.25+h*1.9);world.x+=sin(h*31.)*progress*.38;world.z+=cos(h*23.)*progress*.25;
  return world;
 }
 float dustVisibility(vec3 p,float kind,float worldY){return 1.-dustProgress(p,kind,worldY);}
 vec3 deformWing(vec3 p,float kind){
  if(kind>.5){float side=sign(p.x),r=max(abs(p.x)-.055,0.);float angle=kind>1.5?uHindAngle:uForeAngle;angle+=uFlex*pow(r/4.,1.4);float oldZ=p.z;p.x=side*(.055+r*cos(angle));p.z=oldZ*cos(angle)+r*sin(angle);p.y+=uFlex*.07*r/4.;p.z+=.009*uActivity*sin(p.y*2.+uPhase)*pow(r/4.,2.);}else if(kind< -1.5&&kind> -2.5){float tip=smoothstep(.46,1.43,p.y);tip*=tip;float side=sign(p.x);p.x+=tip*.0045*(.7*sin(uPhase*49.+side*1.7)+.3*sin(uPhase*31.+side));p.y+=tip*.0015*sin(uPhase*37.+side*.6);p.z+=tip*.0025*sin(uPhase*43.+side);}
  if(kind>.5)p.x*=.88;
  return p;
 }
 float entrance(vec3 p,float kind,float phase){
  if(kind> .5){
   float radial=clamp(length(vec2(abs(p.x)-.055,p.y))/4.7,0.,1.);
   float scatter=fract(sin(dot(p.xy,vec2(127.1,311.7))+phase*74.7)*43758.5453);
   float born=2.3+radial*2.4+scatter*1.1;
   return smoothstep(born,born+.55+scatter*.25,uTime);
  }
  if(kind<-.5&&kind> -1.5)return 1.;
  if(kind< -2.5)return smoothstep(6.,7.4,uTime)*(1.-uFlight);
  if(kind< -1.5){float along=clamp((p.y-.46)/.97,0.,1.);float born=1.15+along*2.05;return smoothstep(born,born+.34,uTime);}
  if(abs(p.x)>.35)return smoothstep(5.,6.6,uTime);
  float born=.12+phase*1.95;
  return smoothstep(born,born+.34,uTime);
 }
 float lineEntrance(vec3 p,float kind,float flow,float phase){
  if(kind>.5){float born=5.6+max(flow,0.)*1.2+fract(phase)*.2;return smoothstep(born,born+.5,uTime);}
  return entrance(p,kind,phase);
 }`;
const energyFlow=`
 float photonEnergy(float f,float phase){float speed=3.+floor(mod(phase*11.,3.));float head=fract(uPhase*speed/6.283185+phase);float d=head-f;float core=exp(-pow(d/.045,2.));float tail=exp(-max(d,0.)/.13)*smoothstep(-.015,.015,d)*.35;return (core+tail)*pow(max(0.,1.-f),.85)*smoothstep(0.,.035,head);}`;
const pointVertex=`${deformation}
 ${energyFlow}
 uniform float uPixel;attribute float aSize;attribute float aPower;attribute float aPhase;attribute float aKind;attribute float aSoft;attribute float aFlow;
 varying vec3 vColor;varying float vPower;varying float vSoft;
 void main(){float radial=clamp(length(vec2(abs(position.x)-.055,position.y))/4.7,0.,1.);float entry=aKind>.5&&(aFlow>=0.||aFlow< -1.5)?lineEntrance(position,aKind,aFlow< -1.5?radial:aFlow,aPhase):entrance(position,aKind,aPhase);vec3 p=deformWing(position,aKind);if(aKind>.5&&aFlow<0.){float settle=1.-entry;p.xy+=vec2(sin(aPhase*83.),cos(aPhase*57.))*.035*settle;p.z+=.09*settle*sin(aPhase*47.); }if(aKind==0.&&abs(position.x)<.35){float settle=1.-entry;p.x+=sin(aPhase*83.)*.11*settle;p.y+=cos(aPhase*57.)*.13*settle;}vColor=color;float rhythm=uPhase*(8.+floor(mod(aPhase*11.,7.)))+aPhase*6.283185;float breathing=.83+.17*sin(uPhase*3.+aPhase*6.283185);float twinkle=.78+.22*sin(rhythm);float sparkle=pow(max(0.,sin(uPhase*(19.+floor(mod(aPhase*13.,9.)))+aPhase*31.)),18.);bool background=aKind<-.5&&aKind> -1.5;float gain=background?2.4:(aKind>.5?1.6:1.15);if(aKind>.5&&aFlow<0.)gain*=.86;float brightness=1.+sparkle*.55;if(aFlow>=0.&&aKind>.5)brightness=.07+photonEnergy(aFlow,aPhase)*1.9;vPower=aPower*breathing*twinkle*brightness*gain*entry*mix(1.,.8,uFlight)*dustVisibility(position,aKind,p.y);vSoft=aSoft;gl_PointSize=aSize*uPixel*(background?1.5:(aKind>.5?2.:1.5))*(1.+sparkle*.055)*mix(1.,length(modelMatrix[0].xyz)*15./max(5.,-(modelViewMatrix*vec4(p,1.)).z),uFlight);gl_Position=projectionMatrix*viewMatrix*vec4(driftWorld((modelMatrix*vec4(p,1.)).xyz,position,aKind),1.);}`;
const pointFragment=`varying vec3 vColor;varying float vPower;varying float vSoft;
 void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float core=pow(max(0.,1.-r),1.35);float haze=exp(-r*5.)*.48;float alpha=mix(core,haze,vSoft);gl_FragColor=vec4(vColor*vPower,alpha);}`;
const pointMaterial=new THREE.ShaderMaterial({uniforms,vertexShader:pointVertex,fragmentShader:pointFragment,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false});
const lineMaterial=new THREE.ShaderMaterial({uniforms,vertexShader:`${deformation}
 uniform float uHaloWidth;attribute vec3 aCentre;attribute float aKind;attribute float aPower;attribute float aAcross;attribute float aFlow;attribute float aPhase;varying vec3 vColor;varying float vPower;varying float vAcross;varying float vRoot;varying float vFlow;varying float vPhase;void main(){vColor=color;vPower=aPower*lineEntrance(aCentre,aKind,aFlow,aPhase)*dustVisibility(aCentre,aKind,deformWing(aCentre,aKind).y);vAcross=aAcross;vFlow=aFlow;vPhase=aPhase;vRoot=aKind>.5?mix(.50,1.,smoothstep(.08,.55,abs(position.x))):1.;vec3 p=aCentre+(position-aCentre)*(aFlow>=0.?uHaloWidth:1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(deformWing(p,aKind),1.);}`,fragmentShader:`uniform float uPhase;uniform float uHaloStrength;${energyFlow}
 varying vec3 vColor;varying float vPower;varying float vAcross;varying float vRoot;varying float vFlow;varying float vPhase;void main(){float cover=1.-smoothstep(.06,1.,abs(vAcross));float pulse=vFlow<0.?0.:photonEnergy(vFlow,vPhase);float glow=vFlow<0.?.8:.60*pow(max(0.,1.-vFlow),.5)+pulse*2.1;vec3 tint=vColor*(.95+pulse*.2);gl_FragColor=vec4(tint,min(.85,vPower*.65)*cover*vRoot*glow*uHaloStrength);}`,side:THREE.DoubleSide,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false});
const data={p:[],c:[],size:[],power:[],phase:[],kind:[],soft:[],flow:[]},lineData={p:[],c:[],kind:[],power:[],flow:[],phase:[],width:[]};
const palette=[0x8eeaff,0x69cfff,0x6c9fff,0xb7b1ff,0xe7aeff,0xffbfd9,0xffe6a7,0xc8f5d6,0xf0ffff].map(c=>new THREE.Color(c));
const flowPalette=[0x24ddff,0x398bff,0x9971ff,0xea78ff,0xff81b9,0xffcc66,0x80edbf].map(c=>new THREE.Color(c));
function dustColor(){const r=rand();return palette[r<.24?0:r<.43?1:r<.60?2:r<.70?3:r<.78?4:r<.85?5:r<.92?6:r<.96?7:8];}
function point(x,y,z,size,power,color,kind=0,flow=-1,soft=0,phase=rand()){data.p.push(x,y,z);data.c.push(color.r,color.g,color.b);data.size.push(size);data.power.push(power);data.phase.push(phase);data.kind.push(kind);data.soft.push(soft);data.flow.push(flow);}
function mirroredPoint(x,y,z,size,power,color,kind,flow=-1,soft=0,phase=rand()){point(x,y,z,size,power,color,kind,flow,soft,phase);point(-x,y,z,size,power,color,kind,flow,soft,phase+.07);}
function segment(a,b,color,kind,power=.7,mirror=true,flowA=-1,flowB=-1,phase=0,width=0){for(const sign of mirror?[1,-1]:[1]){for(let j=0;j<2;j++){const p=j===0?a:b,f=j===0?flowA:flowB;lineData.p.push(p.x*sign,p.y,p.z);lineData.c.push(color.r,color.g,color.b);lineData.kind.push(kind);lineData.power.push(power);lineData.flow.push(f);lineData.phase.push(phase);lineData.width.push(width>0?width*(.07+.93*Math.pow(Math.max(0,Math.sin(Math.PI*f)),.65))*(.7+.3*Math.exp(-Math.pow((f-.35)/.2,2))):0);}}}
function inside(x,y,polygon){let yes=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;}
function wingZ(x,y,kind){return Math.sin(x*.9)*Math.sin(y*.75)*.035;}
const foreShape=new THREE.Shape();foreShape.moveTo(.08,.06);foreShape.bezierCurveTo(.40,.62,1.10,1.45,2.05,1.94);foreShape.bezierCurveTo(2.88,2.38,3.82,2.76,3.97,2.40);foreShape.bezierCurveTo(4.06,2.17,3.40,1.17,3.23,.90);foreShape.bezierCurveTo(3.58,.50,3.27,.13,2.82,.08);foreShape.bezierCurveTo(2.20,-.02,1.54,.09,.77,-.01);foreShape.bezierCurveTo(.42,-.04,.19,0,.08,.06);
const hindShape=new THREE.Shape();hindShape.moveTo(.075,.13);hindShape.bezierCurveTo(.45,.25,.86,.24,1.18,.18);hindShape.bezierCurveTo(1.72,.08,2.60,-.31,3.02,-1);hindShape.bezierCurveTo(3.19,-1.38,2.67,-1.62,2.50,-1.87);hindShape.bezierCurveTo(2.45,-2.02,2.78,-2.70,2.75,-2.72);hindShape.bezierCurveTo(2.55,-2.64,2.24,-2.11,2.10,-2.13);hindShape.bezierCurveTo(1.78,-2.44,1.26,-2.35,.96,-1.90);hindShape.bezierCurveTo(.59,-1.37,.30,-.40,.075,.13);
const referenceEdgeDetails=[];
function referenceEdge(shape,kind){const source=shape.getSpacedPoints(2400).slice(0,-1),n=source.length,total=shape.getLength();let area=0;for(let i=0;i<n;i++){const a=source[i],b=source[(i+1)%n];area+=a.x*b.y-b.x*a.y;}const marks=kind===1?[[3.76,1.94,.035,.075],[3.62,1.66,.052,.064],[3.48,1.42,.067,.073],[3.35,1.18,.058,.061],[3.29,.77,.072,.080],[3.39,.54,.058,.067],[3.18,.30,.063,.074],[2.88,.10,.041,.069]]:[[2.96,-1.05,.056,.080],[2.86,-1.29,.092,.070],[2.64,-1.53,.076,.060],[2.49,-1.79,.085,.065],[2.13,-2.10,.056,.060],[1.87,-2.25,.105,.075],[1.58,-2.27,.078,.085],[1.29,-2.19,.092,.070],[1.08,-2.04,.062,.060]];const cuts=marks.map(([x,y,depth,width])=>{let index=0,best=Infinity;for(let i=0;i<n;i++){const d=(source[i].x-x)**2+(source[i].y-y)**2;if(d<best){best=d;index=i;}}return {arc:index/n*total,depth,width};});const result=new THREE.Shape();for(let i=0;i<n;i++){const p=source[i],a=source[(i+n-1)%n],b=source[(i+1)%n],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,arc=i/n*total;let inset=0;for(const cut of cuts){let d=Math.abs(arc-cut.arc);d=Math.min(d,total-d);inset-=cut.depth*Math.exp(-.5*(d/cut.width)**2);}const sign=area>0?1:-1,x=p.x+sign*dy/len*inset,y=p.y-sign*dx/len*inset;if(i===0)result.moveTo(x,y);else result.lineTo(x,y);}result.closePath();shape.copy(result);shape.updateArcLengths();referenceEdgeDetails.push({kind,roundedNotches:cuts.length,maxInset:Math.max(...cuts.map(c=>c.depth)),periodicTeeth:false});}
referenceEdge(foreShape,1);referenceEdge(hindShape,2);
const foreTargets=[[3.82,2.35],[3.52,1.93],[3.28,1.52],[3.18,1.13],[3.22,.72],[3.08,.35],[2.58,.15]];
const hindTargets=[[2.92,-.99],[2.59,-1.48],[2.64,-2.55],[2.07,-2.11],[1.55,-2.21],[1.01,-1.80]];
const forePolygon=foreShape.getSpacedPoints(900),hindPolygon=hindShape.getSpacedPoints(900);
function seamHeight(x){return -.015-.105*Math.pow(Math.max(0,x),1.5);}
function wingRegion(x,y,kind){const fore=inside(x,y,forePolygon),hind=inside(x,y,hindPolygon);if(fore&&hind)return kind===1?y>=seamHeight(x):y<seamHeight(x);return kind===1?fore:hind;}
function unionBoundary(x,y){const e=.035;return !((inside(x-e,y,forePolygon)||inside(x-e,y,hindPolygon))&&(inside(x+e,y,forePolygon)||inside(x+e,y,hindPolygon))&&(inside(x,y-e,forePolygon)||inside(x,y-e,hindPolygon))&&(inside(x,y+e,forePolygon)||inside(x,y+e,hindPolygon)));}
const wingRecords=[];
const flowPaths={1:[
 [[.10,.05],[.45,.35],[1.1,1.08],[1.9,1.74],[2.7,2.0],[3.35,2.20],[3.82,2.35]],
 [[.10,.04],[.42,.25],[.85,.65],[1.40,.95],[2.05,1.18],[2.70,1.50],[3.52,1.93]],
 [[.10,.025],[.44,.12],[.88,.38],[1.2,.69],[1.53,.87],[2.1,1.15],[2.74,1.18],[3.28,1.52]],
 [[.11,.025],[.52,.09],[.9,.31],[1.14,.52],[1.52,.67],[2.03,.90],[2.59,1.10],[3.18,1.13]],
 [[.10,.005],[.44,.07],[.87,.20],[1.27,.35],[1.65,.42],[2.0,.70],[2.55,.81],[3.22,.72]],
 [[.11,.005],[.5,.04],[.88,.11],[1.16,.12],[1.5,.32],[1.95,.37],[2.52,.45],[3.08,.35]],
 [[.10,-.01],[.45,-.035],[.82,-.015],[1.12,.04],[1.37,.12],[1.7,.08],[2.08,.17],[2.58,.15]]
 ],2:[
 [[.11,-.02],[.5,-.06],[.84,-.12],[1.2,-.28],[1.60,-.40],[2.0,-.56],[2.5,-.62],[2.92,-.99]],
 [[.11,-.02],[.50,-.1],[.88,-.24],[1.12,-.43],[1.42,-.62],[1.72,-.82],[2.17,-1.03],[2.59,-1.48]],
 [[.11,-.025],[.48,-.13],[.80,-.32],[1.09,-.62],[1.37,-.95],[1.61,-1.2],[1.92,-1.55],[2.25,-1.91],[2.64,-2.55]],
 [[.11,-.025],[.43,-.16],[.75,-.4],[.94,-.77],[1.10,-1.03],[1.42,-1.4],[1.71,-1.72],[2.07,-2.11]],
 [[.11,-.025],[.38,-.16],[.60,-.45],[.76,-.78],[.89,-1.05],[1.16,-1.38],[1.35,-1.73],[1.55,-2.21]],
 [[.11,-.025],[.32,-.22],[.50,-.48],[.64,-.73],[.75,-1.05],[.91,-1.41],[1.01,-1.80]]
 ]};
function createWing(shape,kind,count,targets){
 const polygon=shape.getSpacedPoints(900);const bounds={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity};polygon.forEach(p=>{bounds.minX=Math.min(bounds.minX,p.x);bounds.maxX=Math.max(bounds.maxX,p.x);bounds.minY=Math.min(bounds.minY,p.y);bounds.maxY=Math.max(bounds.maxY,p.y);});
 const curves=[],samples=[];
 flowPaths[kind].forEach((points,i)=>{for(let strand=0;strand<6;strand++){const phase=((i*6+strand)*.61803398875+kind*.137)%1,adjusted=points.map((p,j)=>{const u=j/(points.length-1),envelope=Math.sin(u*Math.PI),offset=((strand-2.5)*.012+Math.sin(u*9+phase*TAU)*.005)*envelope,x=p[0]+(strand-2.5)*.003*envelope,y=p[1]+offset;return new THREE.Vector3(x,y,wingZ(x,y,kind));}),c=new THREE.CatmullRomCurve3(adjusted,false,'centripetal');c.flowMeta={base:i,strand,phase};curves.push(c);for(let j=0;j<=40;j++){const p=c.getPoint(j/40);samples.push({x:p.x,y:p.y,vein:i,flow:j/40});}}});
 const begin=data.size.length;
 for(let i=0;i<count;i++){let x,y;do{x=range(bounds.minX,bounds.maxX);y=range(bounds.minY,bounds.maxY);}while(!wingRegion(x,y,kind));let best=Infinity,nearest=samples[0];for(const p of samples){const d=(x-p.x)*(x-p.x)+(y-p.y)*(y-p.y);if(d<best){best=d;nearest=p;}}const close=Math.sqrt(best),color=rand()<.36?palette[(nearest.vein+kind*2)%palette.length]:dustColor();const band=.55+.45*Math.sin(x*5.3+y*7.8+Math.sin(y*3.)*.7);const small=range(.65,1.45),power=range(.24,.77)*(close<.045?1.45:1)*(band*.5+.65),spark=rand()<.005;mirroredPoint(x,y,wingZ(x,y,kind)+range(-.012,.012),spark?range(1.8,2.8):small,spark?power*2.8:power,color,kind);}
 for(let i=0;i<1450;i++){const p=shape.getPoint(i/1450);if(!unionBoundary(p.x,p.y))continue;const color=palette[(Math.floor(i/58)+kind*2)%palette.length],bright=rand()<.02;mirroredPoint(p.x+range(-.003,.003),p.y+range(-.003,.003),wingZ(p.x,p.y,kind),bright?range(1.8,2.7):range(.65,1.2),bright?range(1.6,2.6):range(.6,1.25),color,kind,-2);if(i%2===0)mirroredPoint(p.x*.994,p.y*.994,wingZ(p.x,p.y,kind),range(.6,.9),range(.25,.6),dustColor(),kind,-2);}
 for(let i=0;i<polygon.length-1;i++){const a=polygon[i],b=polygon[i+1];if(!unionBoundary(a.x,a.y)||!unionBoundary(b.x,b.y))continue;segment(new THREE.Vector3(a.x,a.y,wingZ(a.x,a.y,kind)),new THREE.Vector3(b.x,b.y,wingZ(b.x,b.y,kind)),palette[0],kind,.15);}
 curves.forEach((curve,i)=>{
  const info=curve.flowMeta,baseIndex=info.base,strand=info.strand,colorIndex=((kind===1?[0,2,4,5,0,1,6]:[4,5,0,1,6,2])[baseIndex]+[0,3,6,1,4,2][strand])%flowPalette.length,base=flowPalette[colorIndex],tint=flowPalette[(colorIndex+1)%flowPalette.length],phase=info.phase,width=(.0018+(kind===1?[.0045,.0055,.010,.008,.0075,.004,.0045]:[.006,.008,.010,.0055,.006,.0045])[baseIndex]*.16)*(strand===0?1:.82+strand*.025);let previous=null,previousU=0;
  for(let j=0;j<=220;j++){const u=j/220,p=curve.getPoint(u);if(!wingRegion(p.x,p.y,kind)){previous=null;continue;}p.z=wingZ(p.x,p.y,kind)+.006;const color=base.clone().lerp(tint,.10+.15*Math.sin(u*Math.PI));if(previous)segment(previous,p,color,kind,.82,true,previousU,u,phase,width);previous=p.clone();previousU=u;const envelope=.35+.65*Math.pow(Math.max(0,Math.sin(Math.PI*u)),.6);if(j%3===0)mirroredPoint(p.x+range(-.003,.003),p.y+range(-.003,.003),p.z,range(.45,.8),range(.22,.65)*envelope,color,kind,u,0,phase);if(j%12===0)mirroredPoint(p.x+range(-.02,.02),p.y+range(-.02,.02),p.z,range(.45,.7),range(.1,.32),dustColor(),kind);}
 });
 for(let i=0;i<850;i++){const p=shape.getPoint(rand());if(!unionBoundary(p.x,p.y))continue;const s=range(.015,.21),x=p.x+range(-s,s),y=p.y+range(-s,s);mirroredPoint(x,y,wingZ(x,y,kind)+range(-.08,.08),range(.6,1.4),range(.15,.65),dustColor(),kind,-2);}
 wingRecords.push({kind,fillPairs:count,points:data.size.length-begin,strands:curves.length,bounds});
}
function mix(a,b,u){return a+(b-a)*u;}
createWing(foreShape,1,13000,foreTargets);createWing(hindShape,2,10000,hindTargets);
const darkBody=new THREE.MeshBasicMaterial({color:0x081329,transparent:true,opacity:.73,depthWrite:false});
function bodyEllipsoid(x,y,z,sx,sy,sz){const m=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),darkBody);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.renderOrder=1;butterfly.add(m);}
bodyEllipsoid(0,.1,.01,.085,.28,.075);bodyEllipsoid(0,-.52,.01,.065,.55,.055);bodyEllipsoid(0,.405,.01,.11,.105,.08);
for(let i=0;i<2400;i++){const section=rand(),y=section<.16?range(.31,.49):section<.5?range(-.12,.32):range(-1.06,-.08),r=section<.16?.105*Math.sqrt(Math.max(0,1-Math.pow((y-.4)/.1,2))):section<.5?.082*Math.sqrt(Math.max(0,1-Math.pow((y-.1)/.24,2))):.064*Math.pow(Math.max(0,1-Math.pow((y+.50)/.57,2)),.55),a=rand()*TAU;point(Math.cos(a)*r,y,Math.sin(a)*r*.55+.03,range(.65,1.35),range(.45,1.25),rand()<.65?palette[0]:dustColor(),0);}
function filament(curve,color,count,power,size,kind=0){let previous=null;for(let i=0;i<=count;i++){const p=curve.getPoint(i/count);point(p.x,p.y,p.z,size,power,color,kind,i/count);if(previous)segment(previous,p,color,kind,power*.38,false);previous=p;}}
for(let side of [-1,1]){const c=new THREE.CubicBezierCurve3(new THREE.Vector3(side*.045,.46,.03),new THREE.Vector3(side*.12,.82,.03),new THREE.Vector3(side*.43,1.08,.02),new THREE.Vector3(side*.50,1.43,.02));filament(c,palette[6],88,.72,.78,-2);for(let j=0;j<15;j++){const a=j/15*TAU;point(side*(.5+Math.cos(a)*.018),1.43+Math.sin(a)*.026,.025,.75,.9,palette[6],-2);}for(let k=0;k<3;k++){const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(side*.04,.17-k*.11,.055),new THREE.Vector3(side*.15,.10-k*.13,.06),new THREE.Vector3(side*.24,-.02-k*.12,.035));filament(curve,palette[0],24,.23,.55);}}
for(let k=0;k<2;k++){const pts=[];for(let j=0;j<=420;j++){const u=j/420,a=.18+u*TAU*.85,x=Math.cos(a)*(4.15+k*.25),y=-.75+Math.sin(a)*(.50+k*.13)+x*.055,z=Math.sin(a)*.3-.15;pts.push(new THREE.Vector3(x,y,z));if(j%2===0)point(x,y,z,range(.55,.85),range(.13,.36),k?palette[6]:palette[0],-3,u);}for(let j=0;j<pts.length-1;j++)segment(pts[j],pts[j+1],k?palette[6]:palette[0],-3,.12,false);}
function geometryFrom(data){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(data.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(data.c,3));g.setAttribute('aSize',new THREE.Float32BufferAttribute(data.size,1));g.setAttribute('aPower',new THREE.Float32BufferAttribute(data.power,1));g.setAttribute('aPhase',new THREE.Float32BufferAttribute(data.phase,1));g.setAttribute('aKind',new THREE.Float32BufferAttribute(data.kind,1));g.setAttribute('aSoft',new THREE.Float32BufferAttribute(data.soft,1));g.setAttribute('aFlow',new THREE.Float32BufferAttribute(data.flow,1));return g;}
const particleGeometry=geometryFrom(data),particles=new THREE.Points(particleGeometry,pointMaterial);particles.frustumCulled=false;particles.renderOrder=3;butterfly.add(particles);
const ribbons={p:[],c:[],kind:[],power:[],across:[],flow:[],phase:[],centre:[]};
for(let i=0;i<lineData.kind.length;i+=2){const k=i*3,a=new THREE.Vector3(...lineData.p.slice(k,k+3)),b=new THREE.Vector3(...lineData.p.slice(k+3,k+6)),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<.000001)continue;const power=lineData.power[i];for(const [end,side,e] of [[a,-1,0],[a,1,0],[b,-1,1],[a,1,0],[b,1,1],[b,-1,1]]){const width=lineData.width[i+e]||(power>.6?.007:power>.25?.003:.0015),nx=-dy/len*width,ny=dx/len*width;ribbons.p.push(end.x+nx*side,end.y+ny*side,end.z);ribbons.c.push(...lineData.c.slice(k+e*3,k+e*3+3));ribbons.kind.push(lineData.kind[i]);ribbons.power.push(power);ribbons.across.push(side);ribbons.flow.push(lineData.flow[i+e]);ribbons.phase.push(lineData.phase[i+e]);ribbons.centre.push(end.x,end.y,end.z);}}
const lineGeometry=new THREE.BufferGeometry();lineGeometry.setAttribute('position',new THREE.Float32BufferAttribute(ribbons.p,3));lineGeometry.setAttribute('color',new THREE.Float32BufferAttribute(ribbons.c,3));lineGeometry.setAttribute('aKind',new THREE.Float32BufferAttribute(ribbons.kind,1));lineGeometry.setAttribute('aPower',new THREE.Float32BufferAttribute(ribbons.power,1));lineGeometry.setAttribute('aAcross',new THREE.Float32BufferAttribute(ribbons.across,1));lineGeometry.setAttribute('aFlow',new THREE.Float32BufferAttribute(ribbons.flow,1));lineGeometry.setAttribute('aPhase',new THREE.Float32BufferAttribute(ribbons.phase,1));lineGeometry.setAttribute('aCentre',new THREE.Float32BufferAttribute(ribbons.centre,3));const lines=new THREE.Mesh(lineGeometry,lineMaterial);lines.frustumCulled=false;lines.renderOrder=2;butterfly.add(lines);
const filamentHaloMaterial=lineMaterial.clone();filamentHaloMaterial.uniforms={...uniforms,uHaloWidth:{value:3.2},uHaloStrength:{value:.18}};const filamentHalo=new THREE.Mesh(lineGeometry,filamentHaloMaterial);filamentHalo.frustumCulled=false;filamentHalo.renderOrder=1.9;butterfly.add(filamentHalo);
const stars={size:[]};
const screenVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

// 开场粒子文字：名字 → 化作蝴蝶
const TEXT_CANVAS_W=1600,TEXT_CANVAS_H=560,TEXT_WORLD_W=5.2;
const _tc=document.createElement('canvas');_tc.width=TEXT_CANVAS_W;_tc.height=TEXT_CANVAS_H;
const _tx=_tc.getContext('2d');
const TEXT_FONT='"PingFang SC","Microsoft YaHei","Heiti SC","Noto Sans SC","Source Han Sans SC",sans-serif';
const textUniforms={uTextIn:{value:0},uMorph:{value:0},uTime:{value:0},uPixel:{value:WIDTH/1920}};
const textData={p:[],t:[],w:[],c:[],size:[],seed:[]};
const textGeo=new THREE.BufferGeometry();
const textWorldH=TEXT_WORLD_W*TEXT_CANVAS_H/TEXT_CANVAS_W;
let TEXT_COUNT=0;
function buildText(name){
 const s=String(name==null?'':name).replace(/\s+/g,' ').trim()||'你好';
 _tx.clearRect(0,0,TEXT_CANVAS_W,TEXT_CANVAS_H);
 _tx.fillStyle='#ffffff';_tx.textAlign='center';_tx.textBaseline='middle';
 let fs=300;
 _tx.font='900 '+fs+'px '+TEXT_FONT;
 const maxW=TEXT_CANVAS_W*.92;
 const w0=_tx.measureText(s).width;
 if(w0>maxW)fs=Math.max(48,Math.floor(fs*maxW/w0));
 _tx.font='900 '+fs+'px '+TEXT_FONT;
 _tx.fillText(s,TEXT_CANVAS_W/2,TEXT_CANVAS_H/2);
 const px=_tx.getImageData(0,0,TEXT_CANVAS_W,TEXT_CANVAS_H).data;
 const _a=_aspect,_z=CAM_Z*(_a<1.32?1.32/_a:1);
 const _visW=2*_z*Math.tan((camera.fov*Math.PI/180)/2)*_a;
 const _drawn=_tx.measureText(s).width;
 const _frac=_drawn/TEXT_CANVAS_W*TEXT_WORLD_W/Math.max(.001,_visW);
 const _minFrac=_a<0.85?.72:0;
 const _boost=_minFrac>0&&_frac<_minFrac?_minFrac/Math.max(.001,_frac):1;
 const tWorldW=TEXT_WORLD_W*_boost,tWorldH=textWorldH*_boost;
 const tSizeBoost=Math.min(2.1,Math.pow(_boost,.8));
 const pts=[];
 for(let y=0;y<TEXT_CANVAS_H;y+=3)for(let x=0;x<TEXT_CANVAS_W;x+=3){if(px[(y*TEXT_CANVAS_W+x)*4+3]>140)pts.push(x,y);}
 TEXT_COUNT=Math.min(Math.floor(pts.length/2),4200);
 textData.p.length=0;textData.t.length=0;textData.w.length=0;textData.c.length=0;textData.size.length=0;textData.seed.length=0;
 for(let i=0;i<TEXT_COUNT;i++){
  const k=Math.floor(rand()*(pts.length/2))*2;
  const ux=pts[k]/TEXT_CANVAS_W-.5,uy=pts[k+1]/TEXT_CANVAS_H-.5;
  textData.t.push(ux*tWorldW,-uy*tWorldH,0);
  const wi=Math.floor(rand()*data.size.length);
  textData.w.push(data.p[wi*3],data.p[wi*3+1],data.p[wi*3+2]);
  const a=rand()*TAU,e=Math.acos(range(-1,1)),r=range(7,13);
  textData.p.push(Math.sin(e)*Math.cos(a)*r,Math.sin(e)*Math.sin(a)*r*.7,Math.cos(e)*r*.5);
  const c=Math.random()<.72?palette[0]:palette[8];
  textData.c.push(c.r,c.g,c.b);
  textData.size.push(range(2.0,4.0)*tSizeBoost);
  textData.seed.push(Math.random());
 }
 textGeo.setAttribute('position',new THREE.Float32BufferAttribute(textData.p,3));
 textGeo.setAttribute('aText',new THREE.Float32BufferAttribute(textData.t,3));
 textGeo.setAttribute('aWing',new THREE.Float32BufferAttribute(textData.w,3));
 textGeo.setAttribute('aColor',new THREE.Float32BufferAttribute(textData.c,3));
 textGeo.setAttribute('aSize',new THREE.Float32BufferAttribute(textData.size,1));
 textGeo.setAttribute('aSeed',new THREE.Float32BufferAttribute(textData.seed,1));
 textGeo.computeBoundingSphere();
}
buildText('GBK');
const textMaterial=new THREE.ShaderMaterial({uniforms:textUniforms,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false,
 vertexShader:`attribute vec3 aText;attribute vec3 aWing;attribute vec3 aColor;attribute float aSize;attribute float aSeed;
  uniform float uTextIn;uniform float uMorph;uniform float uTime;uniform float uPixel;
  varying vec3 vColor;varying float vAlpha;
  void main(){
   float tin=clamp((uTextIn-aSeed*.45)/.55,0.,1.);tin=tin*tin*(3.-2.*tin);
   float m=clamp((uMorph-aSeed*.35)/.65,0.,1.);m=m*m*(3.-2.*m);
   vec3 p=mix(mix(position,aText,tin),aWing,m);
   p+=m*(1.-m)*vec3(sin(aSeed*37.)*.9,cos(aSeed*53.)*.55,sin(aSeed*71.)*.6);
   p.x+=sin(uTime*1.4+aSeed*23.)*.02*(1.-m);p.y+=cos(uTime*1.2+aSeed*19.)*.02*(1.-m);
   vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
   float tw=.8+.2*sin(uTime*3.+aSeed*31.);
   gl_PointSize=aSize*uPixel*(.55+.45*tin)*tw;
   vColor=aColor;vAlpha=tin*(1.-smoothstep(.72,1.,m))*tw;
  }`,
 fragmentShader:`varying vec3 vColor;varying float vAlpha;
  void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float core=pow(max(0.,1.-r),1.3);float haze=exp(-r*5.)*.4;gl_FragColor=vec4(vColor,(core*.95+haze*.35)*vAlpha);}`});
const textPoints=new THREE.Points(textGeo,textMaterial);textPoints.frustumCulled=false;textPoints.renderOrder=4;scene.add(textPoints);
function target(w,h){return new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});}
const mainTarget=target(WIDTH,HEIGHT),brightTarget=target(960,540),blurA=target(960,540),blurB=target(960,540),lowA=target(480,270),lowB=target(480,270);
const postScene=new THREE.Scene(),postCamera=new THREE.Camera(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial());quad.frustumCulled=false;postScene.add(quad);
const brightMat=new THREE.ShaderMaterial({toneMapped:false,uniforms:{image:{value:mainTarget.texture},texel:{value:new THREE.Vector2(1/WIDTH,1/HEIGHT)}},vertexShader:screenVertex,fragmentShader:`varying vec2 vUv;uniform sampler2D image;uniform vec2 texel;
 void main(){vec3 sum=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 c=texture2D(image,vUv+vec2(float(x),float(y))*texel*2.).rgb;float b=max(c.r,max(c.g,c.b));sum+=c*max(0.,b-.25)/(b+.0001);}gl_FragColor=vec4(sum/9.,1.);}`});
const blurMat=new THREE.ShaderMaterial({toneMapped:false,uniforms:{image:{value:null},direction:{value:new THREE.Vector2()}},vertexShader:screenVertex,fragmentShader:`varying vec2 vUv;uniform sampler2D image;uniform vec2 direction;
 void main(){vec3 c=texture2D(image,vUv).rgb*.227027;c+=(texture2D(image,vUv+direction).rgb+texture2D(image,vUv-direction).rgb)*.194595;c+=(texture2D(image,vUv+direction*2.).rgb+texture2D(image,vUv-direction*2.).rgb)*.121622;c+=(texture2D(image,vUv+direction*3.).rgb+texture2D(image,vUv-direction*3.).rgb)*.054054;c+=(texture2D(image,vUv+direction*4.).rgb+texture2D(image,vUv-direction*4.).rgb)*.016216;gl_FragColor=vec4(c,1.);}`});
const composeMat=new THREE.ShaderMaterial({uniforms:{image:{value:mainTarget.texture},bloom:{value:blurB.texture},softBloom:{value:lowB.texture}},vertexShader:screenVertex,fragmentShader:`varying vec2 vUv;uniform sampler2D image;uniform sampler2D bloom;uniform sampler2D softBloom;
 void main(){vec3 c=texture2D(image,vUv).rgb+texture2D(bloom,vUv).rgb*.85+texture2D(softBloom,vUv).rgb*.55;float vignette=1.-.23*smoothstep(.25,.84,length((vUv-.5)*vec2(1.1,1.)));c*=vignette;gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.a=clamp(max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b)*1.35,0.,1.);
 }`});
function pass(material,output){quad.material=material;renderer.setRenderTarget(output);renderer.render(postScene,postCamera);}
function blur(input,output,x,y){blurMat.uniforms.image.value=input.texture;blurMat.uniforms.direction.value.set(x,y);pass(blurMat,output);}
let fixed=false,lastState=null,started=0,running=false,rafId=0,onFinish=null,finishFired=false;
const strokes=[{start:5.6,duration:.6,amplitude:.5},{start:12.2,duration:1.4,amplitude:.83},{start:13.55,duration:1.2,amplitude:.67},{start:22.1,duration:1.45,amplitude:.72}];
function smoother(x){x=Math.max(0,Math.min(1,x));return x*x*x*(x*(x*6-15)+10);}

// 复用对象：避免每帧创建临时 Vector3 / Quaternion / Euler / {angle,activity}
const _wingResting = { angle: 0, activity: 0 };
const _wingAir = { angle: 0, activity: 0 };
const _wingAirTip = { angle: 0, activity: 0 };
const _wingMotion = { angle: 0, activity: 0, wave: 0 };
const _wingTip = { angle: 0, activity: 0 };

function wingMotion(seconds, out){
 const t=((seconds%LOOP)+LOOP)%LOOP;
 let angle=0,activity=0;
 for(let i=0;i<strokes.length;i++){
  const stroke=strokes[i];
  const u=(t-stroke.start)/stroke.duration;
  if(u<0||u>1)continue;
  let value;
  if(u<.28)value=smoother(u/.28);
  else if(u<.72)value=1-1.09*smoother((u-.28)/.44);
  else value=-.09*(1-smoother((u-.72)/.28));
  angle+=value*stroke.amplitude;
  const sn=Math.sin(Math.PI*u);
  const act=sn*sn;
  if(act>activity)activity=act;
 }
 out.angle=angle;out.activity=activity;
 return out;
}
function airborneWing(t, out){
 const cycle=TAU*(8*t+1.2/1.1*(1-Math.cos(t*1.1))),wave=Math.cos(cycle);
 // 飞行中扇翅保持上扬：翅面不会与视线共面（否则叠成一条白线），画面里也更好读
 out.angle=.55+.28*wave;out.wave=wave;out.activity=1;
 return out;
}

// 绕飞轨迹：横向与纵深都放大，飞行中朝向会扫过「侧—后—前」
const flightPath=new THREE.CatmullRomCurve3(Array.from({length:48},(_,i)=>{
 const a=i/48*TAU;return new THREE.Vector3(2.3*Math.sin(a),.58*Math.sin(a*2),1.45*(Math.cos(a)-1));
}),true,'centripetal');
flightPath.arcLengthDivisions=1600;flightPath.updateArcLengths();
const flightBasis=new THREE.Matrix4(),flightQuaternion=new THREE.Quaternion(),restQuaternion=new THREE.Quaternion();

// flightPose 内部临时对象
const _fp0 = new THREE.Vector3();
const _fp1 = new THREE.Vector3();
const _fp2 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _dorsal = new THREE.Vector3();
const _right2 = new THREE.Vector3();
const _fwd2 = new THREE.Vector3();
const _before = new THREE.Vector3();
const _after = new THREE.Vector3();
const _bankQ = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _pose = { p: _fp0, quaternion: flightQuaternion, bank: 0 };

// 侧视窗口：身体水平横穿画面、双翅叠成一条（对应轨迹切向接近 ±X 的一段）
// 进/出各留 1.6s 渐变，避免姿态硬切
const SIDE_IN=4.6,SIDE_FULL=6.2,SIDE_OUT=7.4,SIDE_END=9.0;
function sideWeight(t){
 if(t<=SIDE_IN||t>=SIDE_END)return 0;
 if(t<SIDE_FULL)return smoother((t-SIDE_IN)/(SIDE_FULL-SIDE_IN));
 if(t<=SIDE_OUT)return 1;
 return 1-smoother((t-SIDE_OUT)/(SIDE_END-SIDE_OUT));
}
// 侧视姿态：朝向 -X，背部朝上 → 模型 +X 轴（翼展）指向镜头，两翅在屏幕上叠合
const _sideBasis=new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,-1),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0));
const _sideQ=new THREE.Quaternion().setFromRotationMatrix(_sideBasis);
const _wobQ=new THREE.Quaternion(),_wobEuler=new THREE.Euler();
// 折翅权重：进入比姿态略快、退出拖到姿态回去之后，避免「侧姿态 + 半折翅」把翅面看成一条亮线
function sideFold(t){
 if(t<=SIDE_IN)return 0;
 if(t<=SIDE_END)return smoother(Math.min(1,(t-SIDE_IN)/.9));
 return 1-smoother(Math.min(1,(t-SIDE_END)/.55));
}

function flightPose(t){
 const u=((t/FLIGHT_LOOP)%1+1)%1;
 const p=flightPath.getPointAt(u,_fp0);
 p.y=p.y*.8-.45;
 flightPath.getPointAt((u+.008)%1,_fp1);
 flightPath.getPointAt((u+.992)%1,_fp2);
 const forward=_fwd.subVectors(_fp1,_fp2).normalize();
 forward.y*=.18;forward.normalize();
 const right=_right.crossVectors(forward,_yAxis).normalize();
 const normal=_normal.crossVectors(right,forward).normalize();
 const toCamera=_toCam.subVectors(camera.position,p).normalize();
 const sw=sideWeight(t);
 // 侧视退出、翅膀还在张开的那一段，让背向更朝向镜头，避免翅面斜切出亮边
 const dorsal=_dorsal.copy(normal).lerp(toCamera,.57).normalize();
 const right2=_right2.crossVectors(forward,dorsal).normalize();
 const forward2=_fwd2.crossVectors(dorsal,right2).normalize();
 flightPath.getTangentAt((u+.998)%1,_before);
 flightPath.getTangentAt((u+.002)%1,_after);
 const turn=_before.z*_after.x-_before.x*_after.z;
 flightBasis.makeBasis(right2,forward2,dorsal);
 flightQuaternion.setFromRotationMatrix(flightBasis);
 const bank=THREE.MathUtils.clamp(-turn*4,-.20,.20);
 _bankQ.setFromAxisAngle(_yAxis,bank);
 flightQuaternion.multiply(_bankQ);
 // 进入侧视窗口时把姿态切到「侧视」，进退都走平滑过渡；窗口内叠一点轻摆，避免像静止建模
 if(sw>0){
  flightQuaternion.slerp(_sideQ,sw);
  _wobQ.setFromEuler(_wobEuler.set(Math.sin(t*2.1)*.07*sw,Math.sin(t*1.3+1.1)*.03*sw,Math.sin(t*1.7+.6)*.08*sw));
  flightQuaternion.multiply(_wobQ);
 }
 _pose.bank=bank;
 return _pose;
}

const _restEuler = new THREE.Euler();
const _tmpV = new THREE.Vector3();

const fluxBounds=new THREE.Box3();
for(let i=0;i<data.kind.length;i++){if(data.kind[i]===-3)continue;fluxBounds.expandByPoint(_tmpV.fromArray(data.p,i*3));}

// 复用 lastState，避免每帧分配小对象
const _lastState = {
    seconds: 0, dissolve: 0, entranceComplete: false, dissolveEnd: false,
    takeoff: 0, phase: 0, wingAngle: 0, activity: 0, particles: 0, veinSegments: 0,
};

function renderAt(seconds){
 const elapsed=Math.max(0,seconds-B_START),phase=((seconds%LOOP)+LOOP)%LOOP/LOOP*TAU;
 const flightTime=Math.max(0,seconds-FLIGHT_START),takeoff=smoother(flightTime/1.8);
 const sideMix=sideWeight(flightTime);
 let resting;
 if(elapsed<6.9)resting=wingMotion(elapsed,_wingResting);
 else{_wingResting.angle=0;_wingResting.activity=0;resting=_wingResting;}
 const air=airborneWing(flightTime,_wingAir);
 const airTip=airborneWing(Math.max(0,flightTime-.018),_wingAirTip);
 _wingMotion.angle=THREE.MathUtils.lerp(resting.angle,air.angle,takeoff);
 _wingMotion.activity=THREE.MathUtils.lerp(resting.activity,1,takeoff);
 _wingMotion.wave=air.wave||0;
 const tip=takeoff>0?airTip:wingMotion(Math.max(0,elapsed-.105),_wingTip);

 const bo=Math.max(0,seconds-B_START);
 uniforms.uTime.value=bo/.75;uniforms.uUnfold.value=smoother(bo/INTRO_DURATION);uniforms.uFlight.value=takeoff;
 textUniforms.uTextIn.value=THREE.MathUtils.clamp(seconds/TEXT_IN,0,1);
 textUniforms.uMorph.value=THREE.MathUtils.clamp((seconds-TEXT_IN-TEXT_HOLD)/TEXT_MORPH,0,1);
 textUniforms.uTime.value=seconds;
 textPoints.visible=seconds<TEXT_END+.4;
 darkBody.opacity=.73*smoother((bo/.75-1.2)/1.7);uniforms.uPhase.value=phase;
 const foldMix=sideFold(flightTime);
 uniforms.uForeAngle.value=.035+_wingMotion.angle*(1-foldMix*.9)+foldMix*(1.16+.28*(_wingMotion.wave||0));uniforms.uHindAngle.value=uniforms.uForeAngle.value;
 uniforms.uFlex.value=(tip.angle-_wingMotion.angle)*.16;uniforms.uActivity.value=_wingMotion.activity;

 const pose=flightPose(flightTime);
 butterfly.position.set(0,Math.sin(phase)*.035,0).lerp(pose.p,takeoff);
 restQuaternion.setFromEuler(_restEuler.set(0,Math.sin(phase)*.035,Math.sin(phase*2)*.012));
 butterfly.quaternion.copy(restQuaternion).slerp(pose.quaternion,takeoff);
 const camDist=Math.max(1,camera.position.z-butterfly.position.z);
 butterfly.scale.setScalar(THREE.MathUtils.lerp(.74,.82,smoother(flightTime/9))*camDist/camera.position.z);
 const rise=smoother((seconds-RISE_START)/RISE_DURATION);
 butterfly.position.y+=rise*.95;butterfly.position.z-=rise*1.9;butterfly.scale.multiplyScalar(1+rise*.02);
 const dissolveT=THREE.MathUtils.clamp((seconds-DISSOLVE_START)/DISSOLVE_DURATION,0,1);
 uniforms.uDissolve.value=smoother(dissolveT);

 // 视角切换：飞行中相机缓慢横向绕行并轻微仰视，配合朝向形成侧面 / 斜后 / 正面
 // 竖屏视野窄，跟随力度加大、绕行幅度收小，避免翅膀出画
 const viewT=THREE.MathUtils.clamp(flightTime/FLIGHT_SPAN,0,1);
 const swing=Math.sin(viewT*Math.PI)*takeoff;
 const narrow=_aspect<1;
 // 纵向跟随多一点让振翅不出画，起势爬升时再放松，保留往上升的观感
 const trackY=(narrow?.85:.72)-rise*.42;
 camera.position.x=swing*(narrow?.55:1.7);
 // 侧视时轮廓变高，把相机退一点，翅膀才不会顶出画面
 camera.position.z=_camBaseZ+sideMix*3.0;
 camera.position.y=-swing*(narrow?.25:.5);
 camera.lookAt(butterfly.position.x*(narrow?.86:.45),butterfly.position.y*trackY,0);

 butterfly.updateMatrixWorld(true);camera.updateMatrixWorld();
 uniforms.uDustTop.value=fluxBounds.max.y;uniforms.uDustBottom.value=fluxBounds.min.y;
 darkBody.opacity*=1-smoother(uniforms.uDissolve.value/.12);
 renderer.setRenderTarget(mainTarget);renderer.render(scene,camera);pass(brightMat,brightTarget);blur(brightTarget,blurA,1.6/960,0);blur(blurA,blurB,0,1.6/540);blur(blurB,lowA,2/480,0);blur(lowA,lowB,0,2/270);pass(composeMat,null);

 _lastState.seconds=seconds;
 _lastState.dissolve=uniforms.uDissolve.value;
 _lastState.entranceComplete=seconds>=TEXT_END;
 _lastState.dissolveEnd=seconds>=FINISH_TIME;
 _lastState.takeoff=takeoff;
 _lastState.phase=phase;
 _lastState.wingAngle=uniforms.uForeAngle.value;
 _lastState.activity=uniforms.uActivity.value;
 _lastState.particles=data.size.length;
 _lastState.veinSegments=lineData.p.length/6;
 lastState=_lastState;
 return lastState;
}
function tick(now){
 if(!running)return;
 const s=(now-started)/1000;
 renderAt(s);
 if(!finishFired&&s>=FINISH_TIME){
  finishFired=true;running=false;rafId=0;
  const cb=onFinish;onFinish=null;if(cb)cb();
  return;
 }
 rafId=requestAnimationFrame(tick);
}
function play(name,done){
 if(running)return;
 buildText(name);
 fixed=false;finishFired=false;onFinish=typeof done==='function'?done:null;
 textUniforms.uTextIn.value=0;textUniforms.uMorph.value=0;uniforms.uDissolve.value=0;
 resize();renderAt(0);
 started=performance.now();running=true;rafId=requestAnimationFrame(tick);
}
function stop(){
 running=false;if(rafId)cancelAnimationFrame(rafId);rafId=0;
 renderer.setRenderTarget(null);renderer.setClearColor(0x000000,0);renderer.clear();
}
function setTime(t){
 running=false;if(rafId)cancelAnimationFrame(rafId);rafId=0;fixed=true;renderAt(t);
}
function anyBad(arr){for(let i=0;i<arr.length;i++){const v=arr[i];if(v!==v||v===Infinity||v===-Infinity)return 1;}return 0;}
function audit(){
 return {points:data.size.length,textPoints:TEXT_COUNT,starField:0,internalResolution:[WIDTH,HEIGHT],
  invalidValues:anyBad(data.p)+anyBad(data.size)+anyBad(data.power),
  programErrors:renderer.info.programs.filter(p=>p.diagnostics&&!p.diagnostics.runnable).length,
  state:lastState};
}
resize();
renderer.setRenderTarget(null);renderer.setClearColor(0x000000,0);renderer.clear();
return {play:play,stop:stop,setTime:setTime,renderAt:renderAt,audit:audit};
};
})();
