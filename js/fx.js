// 全屏氛围特效：星空 / 流星 / 花瓣 / 心迹 / 绽放 / 心形心跳 / 心电
(function () {
    'use strict';

    const TAU = Math.PI * 2;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const reduce =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 心跳加速：点一下加一档，随后自然回落
    const RUSH_STEP = 0.34; // 每点一下增加的强度
    const RUSH_MAX = 1; // 强度上限（连点最多到这里）
    const RUSH_FADE = 3.0; // 回落时间常数（秒）：单击后约 2.5s 内仍可感知，随后归零
    let rushLevel = 0;
    let rushStamp = 0;

    function updateRush() {
        const now = performance.now();
        if (!rushStamp) {
            rushStamp = now;
            return rushLevel;
        }
        const dt = Math.min(0.05, (now - rushStamp) / 1000);
        rushStamp = now;
        if (rushLevel > 0) {
            rushLevel *= Math.pow(0.05, dt / RUSH_FADE); // 指数向静息回落
            if (rushLevel < 0.01) rushLevel = 0; // 阈值略高，回落末段直接归零，避免残值与下一次点击叠加
        }
        return rushLevel;
    }

    function triggerRush(strength) {
        const s = Math.max(0, Math.min(1, strength == null ? 1 : strength));
        rushLevel = Math.min(RUSH_MAX, rushLevel + RUSH_STEP * s);
    }

    // 全屏联动特效：点击心形触发
    const SURGE_MS = 3000;
    let surgeLevel = 0;
    let surgeUntil = 0;

    function updateSurge() {
        const remain = surgeUntil - performance.now();
        if (remain <= 0) {
            surgeLevel = 0;
            return 0;
        }
        surgeLevel = remain / SURGE_MS;
        return surgeLevel;
    }

    function triggerSurge() {
        if (performance.now() < surgeUntil) return false;
        surgeUntil = performance.now() + SURGE_MS;
        surgeLevel = 1;
        return true;
    }

    // 单位心形路径（参数方程，中心在原点）
    const heartPath = (() => {
        const p = new Path2D();
        const steps = 30;
        for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * TAU;
            const x = Math.pow(Math.sin(t), 3);
            const y =
                (13 * Math.cos(t) -
                    5 * Math.cos(2 * t) -
                    2 * Math.cos(3 * t) -
                    Math.cos(4 * t)) /
                16;
            if (i) p.lineTo(x, -y);
            else p.moveTo(x, -y);
        }
        p.closePath();
        return p;
    })();

    function heartXY(t, k) {
        const x = Math.pow(Math.sin(t), 3);
        const y =
            (13 * Math.cos(t) -
                5 * Math.cos(2 * t) -
                2 * Math.cos(3 * t) -
                Math.cos(4 * t)) /
            16;
        return [x * k, -y * k];
    }

    // 精灵图（离屏预渲染，保证性能）
    function sprite(size, paint) {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        paint(c.getContext('2d'), size);
        return c;
    }

    const GLOW = sprite(64, (c, s) => {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,246,252,.95)');
        g.addColorStop(0.3, 'rgba(255,140,190,.5)');
        g.addColorStop(1, 'rgba(255,120,175,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
    });

    const GLOW_GOLD = sprite(64, (c, s) => {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,252,240,.95)');
        g.addColorStop(0.3, 'rgba(255,214,150,.5)');
        g.addColorStop(1, 'rgba(255,196,120,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
    });

    function heartSprite(from, mid, to, glow) {
        return sprite(96, (c, s) => {
            c.translate(s / 2, s / 2);
            c.scale(s * 0.42, s * 0.42);
            const g = c.createLinearGradient(0, -1, 0, 1);
            g.addColorStop(0, from);
            g.addColorStop(0.5, mid);
            g.addColorStop(1, to);
            c.shadowColor = glow;
            c.shadowBlur = 10;
            c.fillStyle = g;
            c.fill(heartPath);
        });
    }

    const HEART = heartSprite('#fff0f7', '#ff8fb8', '#d94f96', 'rgba(255,110,175,.9)');
    const HEART_GOLD = heartSprite('#fffaf0', '#ffd9a0', '#e6a44e', 'rgba(255,200,130,.9)');

    // 花瓣：上浅下深的粉色叶片，带一点外发光
    const PETAL = sprite(64, (c, s) => {
        c.translate(s / 2, s / 2);
        const g = c.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,225,238,.95)');
        g.addColorStop(0.45, 'rgba(255,140,185,.9)');
        g.addColorStop(1, 'rgba(214,80,150,.7)');
        c.shadowColor = 'rgba(255,120,180,.6)';
        c.shadowBlur = 8;
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(0, -s * 0.42);
        c.bezierCurveTo(s * 0.44, -s * 0.28, s * 0.34, s * 0.3, 0, s * 0.44);
        c.bezierCurveTo(-s * 0.34, s * 0.3, -s * 0.44, -s * 0.28, 0, -s * 0.42);
        c.closePath();
        c.fill();
    });

    // 全屏氛围引擎
    const FX = {};
    let booted = false;

    FX.init = function () {
        if (booted) return;
        booted = true;

        const canvas = document.createElement('canvas');
        canvas.className = 'fx-canvas';
        document.body.appendChild(canvas);
        const ctx = canvas.getContext('2d');

        let W = 0,
            H = 0,
            dpr = 1;
        const stars = [];
        const parts = [];
        const rings = [];

        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            W = window.innerWidth;
            H = window.innerHeight;
            canvas.width = Math.round(W * dpr);
            canvas.height = Math.round(H * dpr);
            canvas.style.width = W + 'px';
            canvas.style.height = H + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            buildStars();
        }

        function buildStars() {
            stars.length = 0;
            const n = Math.max(28, Math.round((W * H) / 16000));
            for (let i = 0; i < n; i++) {
                stars.push({
                    x: Math.random() * W,
                    y: Math.random() * H,
                    r: rnd(0.5, 1.7),
                    a: rnd(0.15, 0.75),
                    ph: rnd(0, TAU),
                    sp: rnd(0.5, 1.8),
                    vy: rnd(-4, 4),
                });
            }
        }
        resize();
        window.addEventListener('resize', resize);

        // 生成器
        function spark(x, y) {
            parts.push({
                k: 'spark',
                x: x + rnd(-5, 5),
                y: y + rnd(-5, 5),
                s: rnd(9, 22),
                vx: rnd(-18, 18),
                vy: rnd(-46, -16),
                rot: rnd(-0.5, 0.5),
                vr: rnd(-1.5, 1.5),
                life: 1,
                decay: rnd(0.7, 1.3),
                gold: Math.random() < 0.25,
            });
        }

        function burst(x, y, n) {
            n = n || 18;
            rings.push({ x: x, y: y, r: 8, max: rnd(90, 150), life: 1 });
            for (let i = 0; i < n; i++) {
                const a = rnd(0, TAU);
                const sp = rnd(80, 330);
                parts.push({
                    k: 'burst',
                    x: x,
                    y: y,
                    vx: Math.cos(a) * sp,
                    vy: Math.sin(a) * sp - 50,
                    s: rnd(8, 26),
                    rot: rnd(0, TAU),
                    vr: rnd(-2.4, 2.4),
                    life: 1,
                    decay: rnd(0.5, 1),
                    gold: Math.random() < 0.3,
                });
            }
        }

        // 流星：z0 = 起始景深（远）。随 life 递减，z 由远及近
        function shoot() {
            const fromTop = Math.random() < 0.6;
            const x = fromTop ? rnd(0, W) : -40;
            const y = fromTop ? -20 : rnd(0, H * 0.45);
            const ang = rnd(0.35, 0.75);
            const sp = rnd(420, 760);
            parts.push({
                k: 'shoot',
                x: x,
                y: y,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp,
                len: rnd(90, 200),
                z0: rnd(2.6, 4.2), // 起点很远
                life: 1,
                decay: rnd(0.42, 0.62),
            });
        }

        // 花瓣：飘落 + 摆动 + 自转
        function spawnPetal(top) {
            parts.push({
                k: 'petal',
                x: rnd(-40, W + 40),
                y: top ? rnd(-H * 0.25, -20) : rnd(-40, H * 0.3),
                s: rnd(12, 32),
                vy: rnd(22, 66),
                sway: rnd(0.5, 1.2),
                amp: rnd(10, 34),
                ph: rnd(0, TAU),
                rot: rnd(0, TAU),
                vr: rnd(-0.7, 0.7),
                a: rnd(0.3, 0.75),
            });
        }

        // 花瓣默认不飘，由页面在合适时机调用 FX.petals(true) 开启
        // 开启时先铺一层已在画面内的花瓣，避免刚开启还要等它们从上方飘进来
        FX.petals = function (on) {
            petalsOn = on !== false;
            if (!petalsOn) return;
            let n = 0;
            for (const p of parts) if (p.k === 'petal') n++;
            const target = Math.round(W / 170);
            while (n < target) {
                spawnPetal(false);
                n++;
            }
        };

        FX.burst = burst;
        FX.bloom = function (x, y) {
            const cx = x == null ? W / 2 : x;
            const cy = y == null ? H / 2 : y;
            burst(cx, cy, 30);
            rings.push({ x: cx, y: cy, r: 10, max: 260, life: 1, big: true });
            for (let i = 0; i < 16; i++) {
                parts.push({
                    k: 'burst',
                    x: cx + rnd(-30, 30),
                    y: cy + rnd(-20, 20),
                    vx: rnd(-90, 90),
                    vy: rnd(-160, -40),
                    s: rnd(14, 34),
                    rot: rnd(0, TAU),
                    vr: rnd(-2, 2),
                    life: 1,
                    decay: rnd(0.35, 0.7),
                    gold: Math.random() < 0.5,
                });
            }
        };

        // 点击心形：全屏联动 —— 立刻补一批流星，随后 3s 内保持高密度
        FX.surge = function () {
            if (!triggerSurge()) return;
            for (let i = 0; i < 10; i++) shoot();
        };

        // 交互：光标心迹 + 点击绽放
        let lastX = -999,
            lastY = -999;
        window.addEventListener(
            'pointermove',
            (e) => {
                const dx = e.clientX - lastX,
                    dy = e.clientY - lastY;
                if (dx * dx + dy * dy < 260) return;
                lastX = e.clientX;
                lastY = e.clientY;
                if (parts.length < 260) spark(e.clientX, e.clientY);
            },
            { passive: true }
        );

        window.addEventListener(
            'pointerdown',
            (e) => {
                burst(e.clientX, e.clientY, 14);
            },
            { passive: true }
        );

        // 主循环
        let petalAcc = 0;
        let petalsOn = false;
        let shootTimer = rnd(1, 2.5);
        let last = performance.now();

        function frame(now) {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            updateSurge();

            ctx.clearRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'lighter';

            // 星空
            ctx.globalAlpha = 1;
            for (const st of stars) {
                st.ph += st.sp * dt;
                st.y += st.vy * dt;
                if (st.y < -3) st.y = H + 3;
                else if (st.y > H + 3) st.y = -3;
                const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(st.ph));
                ctx.globalAlpha = st.a * tw;
                const d = st.r * 6;
                ctx.drawImage(GLOW, st.x - d / 2, st.y - d / 2, d, d);
            }

            // 花瓣补给：按屏宽维持一个稀疏的飘落层
            if (petalsOn) {
                petalAcc += dt;
                const petalTarget = Math.round(W / 170);
                let petalCount = 0;
                for (const p of parts) if (p.k === 'petal') petalCount++;
                if (petalAcc > 0.35 && petalCount < petalTarget) {
                    petalAcc = 0;
                    spawnPetal(true);
                }
            }

            // 流星：surge 时一次多发、间隔更短
            shootTimer -= dt;
            if (shootTimer <= 0) {
                const n = 1 + Math.round(4 * surgeLevel);
                for (let i = 0; i < n; i++) shoot();
                shootTimer = rnd(1.2, 3.2) / (1 + 4.5 * surgeLevel);
            }

            // 粒子
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i];
                if (p.k === 'petal') {
                    p.ph += dt * p.sway;
                    p.y += p.vy * dt;
                    p.rot += p.vr * dt;
                    const x = p.x + Math.sin(p.ph) * p.amp;
                    ctx.globalAlpha = p.a;
                    ctx.save();
                    ctx.translate(x, p.y);
                    ctx.rotate(p.rot);
                    ctx.drawImage(PETAL, -p.s / 2, -p.s / 2, p.s, p.s);
                    ctx.restore();
                    if (p.y - p.s > H) parts.splice(i, 1);
                } else if (p.k === 'spark') {
                    p.life -= p.decay * dt;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    p.vy += 30 * dt;
                    p.rot += p.vr * dt;
                    p.s *= 1 - 0.6 * dt;
                    if (p.life <= 0 || p.s < 1) {
                        parts.splice(i, 1);
                        continue;
                    }
                    ctx.globalAlpha = Math.max(0, p.life);
                    const img = p.gold ? HEART_GOLD : HEART;
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rot);
                    ctx.drawImage(img, -p.s / 2, -p.s / 2, p.s, p.s);
                    ctx.restore();
                } else if (p.k === 'burst') {
                    p.life -= p.decay * dt;
                    p.vy += 220 * dt; // 重力
                    p.vx *= 1 - 1.1 * dt;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    p.rot += p.vr * dt;
                    if (p.life <= 0) {
                        parts.splice(i, 1);
                        continue;
                    }
                    ctx.globalAlpha = Math.max(0, p.life);
                    const img = p.gold ? HEART_GOLD : HEART;
                    const sc = p.s * (0.6 + 0.4 * p.life);
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rot);
                    ctx.drawImage(img, -sc / 2, -sc / 2, sc, sc);
                    ctx.restore();
                } else if (p.k === 'shoot') {
                    p.life -= p.decay * dt;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    if (p.life <= 0 || p.x > W + 80 || p.y > H + 80) {
                        parts.splice(i, 1);
                        continue;
                    }
                    // 由远至近：life 1→0 时 z 由 z0 收敛到 0.45（近）
                    const z = 0.45 + (p.z0 - 0.45) * Math.max(0, p.life);
                    const persp = 3 / (2 + z); // 远≈0.55 → 近≈1.22
                    const inv = 1 / Math.hypot(p.vx, p.vy);
                    const len = p.len * persp; // 近处拖尾更长
                    const nx = p.x - p.vx * inv * len;
                    const ny = p.y - p.vy * inv * len;
                    const a = Math.min(1, Math.max(0, p.life) * 1.7) * Math.min(1, 0.4 + 0.8 * persp);
                    const grad = ctx.createLinearGradient(p.x, p.y, nx, ny);
                    grad.addColorStop(0, 'rgba(255,240,252,' + a.toFixed(3) + ')');
                    grad.addColorStop(0.3, 'rgba(255,176,216,' + (a * 0.55).toFixed(3) + ')');
                    grad.addColorStop(1, 'rgba(255,150,200,0)');
                    ctx.globalAlpha = 1;
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = Math.max(0.6, 2.4 * persp); // 近处更粗
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(nx, ny);
                    ctx.stroke();
                    // 流星头部光点：越近越大越亮
                    const hd = 5 + 9 * persp;
                    ctx.globalAlpha = a;
                    ctx.drawImage(GLOW, p.x - hd / 2, p.y - hd / 2, hd, hd);
                }
            }

            // 绽放光环
            for (let i = rings.length - 1; i >= 0; i--) {
                const r = rings[i];
                r.r += (r.max - r.r) * Math.min(1, dt * (r.big ? 2.4 : 4)) + 40 * dt;
                r.life -= dt * (r.big ? 0.6 : 1.2);
                if (r.life <= 0) {
                    rings.splice(i, 1);
                    continue;
                }
                ctx.globalAlpha = Math.max(0, r.life) * 0.55;
                ctx.strokeStyle = r.big ? 'rgba(255,214,150,.9)' : 'rgba(255,150,195,.9)';
                ctx.lineWidth = r.big ? 2.5 : 1.6;
                ctx.beginPath();
                ctx.arc(r.x, r.y, r.r, 0, TAU);
                ctx.stroke();
            }

            ctx.globalAlpha = 1;
            requestAnimationFrame(frame);
        }

        if (reduce) {
            // 减少动态：仅保留静态星空
            ctx.globalCompositeOperation = 'lighter';
            ctx.clearRect(0, 0, W, H);
            for (const st of stars) {
                ctx.globalAlpha = st.a;
                const d = st.r * 6;
                ctx.drawImage(GLOW, st.x - d / 2, st.y - d / 2, d, d);
            }
        } else {
            requestAnimationFrame(frame);
        }
    };

    // 心形粒子阵（love.html 的浪漫心跳）
    FX.heartMosaic = function (canvas, size) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        // 心形专用精灵：比通用粒子更饱和一档（只影响心，不动其它特效）
        const HGLOW = sprite(64, (c, s) => {
            const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(255,246,252,.98)');
            g.addColorStop(0.28, 'rgba(255,105,175,.62)');
            g.addColorStop(1, 'rgba(255,64,148,0)');
            c.fillStyle = g;
            c.fillRect(0, 0, s, s);
        });
        const HGLOW_GOLD = sprite(64, (c, s) => {
            const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(255,252,238,.98)');
            g.addColorStop(0.28, 'rgba(255,202,112,.62)');
            g.addColorStop(1, 'rgba(255,172,64,0)');
            c.fillStyle = g;
            c.fillRect(0, 0, s, s);
        });

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        let W = 0,
            H = 0,
            R = 0;
        let edge = []; // 轮廓粒子（按 t 排序，连成心形光链）
        let inner = []; // 心内星尘
        let motes = []; // 心搏迸发的火花
        let rings = []; // 心搏扩散的柔光环
        let ex = []; // 轮廓粒子当帧坐标（预分配，避免每帧新建数组）
        let ey = [];
        let ez = []; // 轮廓粒子当帧透视系数
        let beat = 0; // 平滑时间：呼吸、闪烁等相位用
        let beatPhase = 0; // 心跳相位（累计推进，心率变化时不会跳变）
        let lastBeat = 0; // 已完成的心搏序号，用于「每跳一次迸发一次」
        let surgeOn = false; // 全屏联动是否处于起势中（用于只迸发一次）

        // 3D 投影所需的共享变量（每帧更新，避免反复分配对象）
        let cx = 0,
            cy = 0; // 心形中心
        let cosY = 1,
            sinY = 0; // 绕 Y 轴（左右摆动）
        let cosX = 1,
            sinX = 0; // 绕 X 轴（轻微俯仰）
        let FOV = 1; // 透视焦距
        let px = 0,
            py = 0,
            pz = 1; // 投影结果：屏幕坐标 + 透视系数

        function project(X, Y, Z) {
            const x1 = X * cosY + Z * sinY;
            const z1 = -X * sinY + Z * cosY;
            const y1 = Y * cosX - z1 * sinX;
            const z2 = Y * sinX + z1 * cosX;
            const persp = FOV / (FOV + z2);
            px = cx + x1 * persp;
            py = cy + y1 * persp;
            pz = persp;
        }

        function layout() {
            const stageW = canvas.parentElement ? canvas.parentElement.clientWidth : 0;
            const base = Math.round(stageW || size || 220);
            // 画布比心更大，为迸发火花 / 光晕留出空间，避免被方形边界裁出「方框」
            W = Math.round(base * 1.6);
            H = W;
            canvas.width = W * dpr;
            canvas.height = H * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            canvas.style.width = W + 'px';
            canvas.style.height = H + 'px';

            R = base * 0.41;

            // 粒子密度：小屏适当降量，保证移动端帧率
            const dense = Math.min(window.innerWidth, window.innerHeight) >= 700;
            // 立体心：以 R 为基准的半厚度（中心最厚，边缘收拢成壳）
            const TH = R * 0.52;

            // 轮廓：沿心形参数方程铺一圈，连成流动的光链
            edge = [];
            const NE = dense ? 440 : 260;
            for (let i = 0; i < NE; i++) {
                const t = (i / NE) * TAU;
                const k = rnd(0.99, 1.035);
                const [hx, hy] = heartXY(t, R * k);
                edge.push({
                    x: hx,
                    y: hy,
                    z: 0,
                    r: rnd(0.9, 2.1),
                    ph: rnd(0, TAU),
                    sp: rnd(0.8, 2.2),
                    gold: Math.random() < 0.2,
                });
            }
            ex = new Array(NE).fill(0);
            ey = new Array(NE).fill(0);
            ez = new Array(NE).fill(1);

            // 心内星尘：填满整个体积（中心厚、外缘收拢），配合前后景深形成立体感
            inner = [];
            const NI = dense ? 980 : 560;
            for (let i = 0; i < NI; i++) {
                const t = rnd(0, TAU);
                const k = Math.sqrt(Math.random()) * 0.97;
                const [hx, hy] = heartXY(t, R * k);
                // 厚度包络：中心最厚，靠近轮廓处收拢为 0（枕形体积）
                const thick = TH * Math.sqrt(Math.max(0, 1 - Math.pow(k / 0.97, 2)));
                const zr = Math.pow(Math.random(), 0.62); // 略偏表面，粒子更均匀饱满
                inner.push({
                    x: hx,
                    y: hy,
                    z: (Math.random() < 0.5 ? -1 : 1) * zr * thick,
                    r: rnd(0.6, 1.7),
                    ph: rnd(0, TAU),
                    sp: rnd(0.7, 2.4),
                    drift: rnd(0.4, 1.3),
                    gold: Math.random() < 0.3,
                });
            }
        }

        layout();
        // 移动端地址栏显隐会频繁触发 resize，这里做防抖，避免反复重建粒子
        let layoutTimer = 0;
        window.addEventListener('resize', () => {
            clearTimeout(layoutTimer);
            layoutTimer = setTimeout(layout, 180);
        });

        // 心搏包络：一周期内“咚—咚”双峰，其余时间平缓休息
        const PERIOD = 1.05; // 静息时一次心跳（秒）
        function thump(p) {
            const a = Math.exp(-Math.pow((p - 0.035) / 0.058, 2)); // 第一声「咚」
            const b =
                0.62 * Math.exp(-Math.pow((p - 0.2) / 0.075, 2)); // 第二声「咚」
            return a + b;
        }

        const TAU2 = TAU;

        function draw(dt) {
            updateRush();
            updateSurge();
            const period = PERIOD / (1 + rushLevel); // 加速时周期缩短（单击一档 → 约 1.34 倍）
            const p = beatPhase - Math.floor(beatPhase);
            const pulse = thump(p);
            const breathe = 0.014 * Math.sin(beat * 1.1);
            const s = 1 + 0.07 * pulse + breathe;
            cx = W / 2;
            cy = H / 2;

            // 固定视角：只保留轻微俯仰用来区分前后景深，不做转体动画
            const ry = 0;
            const rx = -0.15;
            cosY = Math.cos(ry);
            sinY = Math.sin(ry);
            cosX = Math.cos(rx);
            sinX = Math.sin(rx);
            FOV = R * 4.6;

            ctx.clearRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'lighter';

            // 点击心形：从心形轮廓向外迸发一大批粒子（全屏联动的起势，只迸发一次）
            if (surgeLevel > 0.02 && !surgeOn) {
                surgeOn = true;
                const nBurst = Math.round(edge.length * 0.24);
                for (let i = 0; i < nBurst; i++) {
                    const e = edge[(Math.random() * edge.length) | 0];
                    const ang = Math.atan2(e.y, e.x) + rnd(-0.45, 0.45);
                    const sp = rnd(70, 250);
                    motes.push({
                        x: cx + e.x * s,
                        y: cy + e.y * s,
                        vx: Math.cos(ang) * sp,
                        vy: Math.sin(ang) * sp,
                        s: rnd(2.4, 6),
                        life: 1,
                        decay: rnd(0.6, 1.3),
                        gold: Math.random() < 0.45,
                    });
                }
                rings.push({ r: R * 0.6, life: 1 });
                rings.push({ r: R * 0.95, life: 1 });
            } else if (surgeLevel <= 0.02) {
                surgeOn = false;
            }

            // 每完成一次心搏：迸发火花 + 扩散光环
            const idx = Math.floor(beatPhase);
            if (idx !== lastBeat) {
                lastBeat = idx;
                const cnt = 8 + Math.round(10 * rushLevel) + Math.round(16 * surgeLevel);
                for (let i = 0; i < cnt; i++) {
                    const e = edge[(Math.random() * edge.length) | 0];
                    const ang = Math.atan2(e.y, e.x) + rnd(-0.6, 0.6);
                    const sp = rnd(26, 92) * (1 + 0.5 * rushLevel);
                    motes.push({
                        x: cx + e.x * s,
                        y: cy + e.y * s,
                        vx: Math.cos(ang) * sp,
                        vy: Math.sin(ang) * sp,
                        s: rnd(2, 5.2),
                        life: 1,
                        decay: rnd(0.8, 1.8),
                        gold: Math.random() < 0.5,
                    });
                }
                rings.push({ r: R * 0.72, life: 1 });
            }

            // 1) 背后柔光晕（随心跳呼吸）
            const haloR = R * (1.45 + 0.32 * pulse);
            const halo = ctx.createRadialGradient(cx, cy, R * 0.12, cx, cy, haloR);
            halo.addColorStop(0, 'rgba(255,120,190,' + (0.1 + 0.22 * pulse).toFixed(3) + ')');
            halo.addColorStop(0.55, 'rgba(255,92,164,' + (0.05 + 0.12 * pulse).toFixed(3) + ')');
            halo.addColorStop(1, 'rgba(178,104,255,0)');
            ctx.globalAlpha = 1;
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(cx, cy, haloR, 0, TAU2);
            ctx.fill();

            // 2) 心搏扩散的柔光环
            for (let i = rings.length - 1; i >= 0; i--) {
                const rg = rings[i];
                rg.life -= dt * 0.85;
                rg.r += (R * 1.18 - rg.r) * Math.min(1, dt * 2.2) + 26 * dt;
                if (rg.life <= 0) {
                    rings.splice(i, 1);
                    continue;
                }
                ctx.globalAlpha = Math.max(0, rg.life) * 0.5;
                ctx.strokeStyle = 'rgba(255,175,215,1)';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.arc(cx, cy, rg.r, 0, TAU2);
                ctx.stroke();
            }

            // 3) 轮廓光链（复用预分配坐标数组；z=0 保持光链本身干净利落）
            for (let i = 0; i < edge.length; i++) {
                const d = edge[i];
                project(d.x * s, d.y * s, 0);
                ex[i] = px + Math.sin(beat * 1.8 + d.ph) * 0.6;
                ey[i] = py + Math.cos(beat * 1.5 + d.ph) * 0.6;
                ez[i] = pz;
            }
            ctx.globalAlpha = 0.16 + 0.55 * pulse;
            ctx.strokeStyle = 'rgba(255,124,186,1)';
            ctx.lineWidth = 1.1 + 1.1 * pulse;
            ctx.beginPath();
            ctx.moveTo(ex[0], ey[0]);
            for (let i = 1; i < ex.length; i++) ctx.lineTo(ex[i], ey[i]);
            ctx.closePath();
            ctx.stroke();

            // 4) 轮廓粒子（近大远小、近亮远淡）
            for (let i = 0; i < edge.length; i++) {
                const d = edge[i];
                const tw = 0.5 + 0.5 * Math.sin(beat * d.sp + d.ph);
                const persp = ez[i];
                const dep = Math.max(0.4, Math.min(1.15, persp));
                ctx.globalAlpha = Math.min(1, (0.34 + 0.3 * tw + 0.6 * pulse) * dep);
                const dd = d.r * (6 + 3.4 * pulse) * persp;
                ctx.drawImage(d.gold ? HGLOW_GOLD : HGLOW, ex[i] - dd / 2, ey[i] - dd / 2, dd, dd);
                ctx.globalAlpha = (0.75 + 0.25 * tw) * dep;
                ctx.fillStyle = d.gold ? '#ffdda2' : '#ffaed0';
                ctx.beginPath();
                ctx.arc(ex[i], ey[i], d.r * (0.6 + 0.55 * pulse) * persp, 0, TAU2);
                ctx.fill();
            }

            // 5) 心内星尘（3D 体积：位置/大小/亮度均随透视变化）
            for (let i = 0; i < inner.length; i++) {
                const d = inner[i];
                const tw = 0.5 + 0.5 * Math.sin(beat * d.sp + d.ph);
                const jx = Math.sin(beat * 1.75 * d.drift + d.ph) * 0.9;
                const jy = Math.cos(beat * 1.5 * d.drift + d.ph) * 0.9;
                const jz = Math.sin(beat * 1.25 * d.drift + d.ph * 1.7) * R * 0.05;
                project(d.x * s + jx, d.y * s + jy, d.z * s + jz);
                const dep = Math.max(0.4, Math.min(1.15, pz));
                ctx.globalAlpha = Math.min(1, (0.12 + 0.28 * tw + 0.42 * pulse) * dep);
                const dd = d.r * (5 + 3 * pulse) * pz;
                ctx.drawImage(d.gold ? HGLOW_GOLD : HGLOW, px - dd / 2, py - dd / 2, dd, dd);
                ctx.globalAlpha = (0.32 + 0.42 * tw) * dep;
                ctx.fillStyle = d.gold ? '#ffd99c' : '#ff9dc6';
                ctx.beginPath();
                ctx.arc(px, py, d.r * (0.5 + 0.4 * pulse) * pz, 0, TAU2);
                ctx.fill();
            }

            // 6) 心搏迸发的火花
            for (let i = motes.length - 1; i >= 0; i--) {
                const m = motes[i];
                m.life -= m.decay * dt;
                m.x += m.vx * dt;
                m.y += m.vy * dt;
                m.vy += 26 * dt;
                m.vx *= 1 - 1.2 * dt;
                if (m.life <= 0) {
                    motes.splice(i, 1);
                    continue;
                }
                const dd = m.s * 4;
                ctx.globalAlpha = Math.max(0, m.life) * 0.9;
                ctx.drawImage(m.gold ? HGLOW_GOLD : HGLOW, m.x - dd / 2, m.y - dd / 2, dd, dd);
            }

            ctx.globalAlpha = 1;

            // 相位按 dt/period 累计推进：心率变化只影响推进速度
            beatPhase += dt / period;
        }

        if (reduce) {
            draw(0);
            return;
        }

        let last = performance.now();
        function tick(now) {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            beat += dt;
            draw(dt);
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    };

    // 背景心率波动图谱（向左滚动，模拟监护仪）
    FX.ecgMonitor = function (canvas) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const STEP = 1; // 每 1px 采样一个点
        let W = 0,
            H = 0,
            cy = 0,
            amp = 0;
        let buf = [];
        let phase = 0;
        let dist = 0;
        let widen = 1; // QRS 加宽系数：心跳越快、峰谷间距越密，按比例加宽尖峰避免采样丢失
        let lineGrad = null; // 波形渐变（仅尺寸变化时重建）
        let lineHot = null; // 心率偏高时叠加的红色渐变
        let grid = null; // 网格位图（缓存，避免每帧重复描线）

        // 心率（次/分）高于预设值 62 就染红：静息 60 → 单击约 86 已可见偏红 →…
        const HOT_BPM = 62;
        const HOT_BPM_MAX = 122;
        let heat = 0; // 0 = 静息粉，1 = 满档红

        // 扫描光点精灵（预渲染，避免每帧新建径向渐变）
        const DOT = sprite(64, (c, s) => {
            const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(255,242,250,0.9)');
            g.addColorStop(0.4, 'rgba(255,150,200,0.38)');
            g.addColorStop(1, 'rgba(255,120,180,0)');
            c.fillStyle = g;
            c.fillRect(0, 0, s, s);
        });
        const DOT_HOT = sprite(64, (c, s) => {
            const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(255,236,236,0.95)');
            g.addColorStop(0.4, 'rgba(255,92,96,0.5)');
            g.addColorStop(1, 'rgba(255,60,70,0)');
            c.fillStyle = g;
            c.fillRect(0, 0, s, s);
        });

        function buildGrid() {
            grid = document.createElement('canvas');
            grid.width = Math.round(W * dpr);
            grid.height = Math.round(H * dpr);
            const g = grid.getContext('2d');
            g.setTransform(dpr, 0, 0, dpr, 0, 0);
            g.strokeStyle = 'rgba(255,120,175,0.07)';
            g.lineWidth = 1;
            g.beginPath();
            for (let x = 0; x < W; x += 46) {
                g.moveTo(x, 0);
                g.lineTo(x, H);
            }
            for (let y = cy % 46; y < H; y += 46) {
                g.moveTo(0, y);
                g.lineTo(W, y);
            }
            g.stroke();
        }

        function applySize() {
            W = window.innerWidth;
            H = window.innerHeight;
            cy = H * 0.52;
            amp = Math.min(H * 0.17, 150);
            canvas.width = W * dpr;
            canvas.height = H * dpr;
            canvas.style.width = W + 'px';
            canvas.style.height = H + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            buf = new Array(Math.ceil(W / STEP) + 2).fill(0);
            lineGrad = ctx.createLinearGradient(0, 0, W, 0);
            lineGrad.addColorStop(0, 'rgba(255,110,175,0.04)');
            lineGrad.addColorStop(0.55, 'rgba(255,130,190,0.32)');
            lineGrad.addColorStop(1, 'rgba(255,190,225,0.9)');
            lineHot = ctx.createLinearGradient(0, 0, W, 0);
            lineHot.addColorStop(0, 'rgba(255,58,72,0.05)');
            lineHot.addColorStop(0.55, 'rgba(255,52,72,0.55)');
            lineHot.addColorStop(1, 'rgba(255,74,86,1)');
            buildGrid();
        }

        // 移动端地址栏显隐会频繁触发 resize，做防抖
        let resizeTimer = 0;
        function resize() {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applySize, 160);
        }
        applySize();
        window.addEventListener('resize', resize);

        // 单个心搏周期内的 PQRST 波形（0 基线，R 峰 ≈ 1）
        function ecg(t, w) {
            let y = 0;
            y += 0.14 * Math.exp(-Math.pow((t - 0.16) / (0.028 * w), 2)); // P 波
            y -= 0.16 * Math.exp(-Math.pow((t - 0.3) / (0.009 * w), 2)); // Q
            y += 1.0 * Math.exp(-Math.pow((t - 0.335) / (0.01 * w), 2)); // R 尖峰
            y -= 0.3 * Math.exp(-Math.pow((t - 0.37) / (0.013 * w), 2)); // S
            y += 0.26 * Math.exp(-Math.pow((t - 0.53) / (0.045 * w), 2)); // T 波
            return y;
        }

        function render() {
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(0, 0, W, H);
            // 网格：缓存位图直接贴图，替代每帧重复描线
            ctx.drawImage(grid, 0, 0, W, H);

            // 波形：宽淡 + 细亮 两层描边模拟辉光（比 shadowBlur 便宜很多）
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = lineGrad;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let i = 0; i < buf.length; i++) {
                const x = W - (buf.length - 1 - i) * STEP;
                const y = cy - buf[i] * amp;
                if (i) ctx.lineTo(x, y);
                else ctx.moveTo(x, y);
            }
            ctx.globalAlpha = 0.26;
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // 心率高于阈值：同一路径再压一层红（source-over 才真正把色相拉向红
            const redMix = heat;
            if (redMix > 0.01) {
                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = lineHot;
                ctx.globalAlpha = 0.85 * redMix;
                ctx.lineWidth = 5;
                ctx.stroke();
                ctx.globalAlpha = Math.min(1, 1.15 * redMix);
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.globalCompositeOperation = 'lighter';
            }

            // 右侧扫描光点（精灵贴图，避免每帧新建径向渐变）
            const hy = cy - buf[buf.length - 1] * amp;
            ctx.globalAlpha = 1;
            ctx.drawImage(DOT, W - 6 - 24, hy - 24, 48, 48);
            if (redMix > 0.01) {
                ctx.globalAlpha = 0.35 + 0.65 * redMix;
                ctx.drawImage(DOT_HOT, W - 6 - 26, hy - 26, 52, 52);
            }
        }

        if (reduce) {
            render();
            return;
        }

        let last = performance.now();
        function tick(now) {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            updateRush();
            // 心率周期：静息 1.0s → 加速满档约 0.44s（2.25 倍快，与心形的加速幅…
            const period = 1.0 / (1 + 1.25 * rushLevel);
            // 心率高于预设值才染红，回落时同步褪回粉色
            heat = Math.pow(Math.max(0, Math.min(1, (60 / period - HOT_BPM) / (HOT_BPM_MAX - HOT_BPM))), 0.72);
            // 走纸速度基本恒定：心跳越快，一个心搏占的横向像素越少 → 峰谷间距越短
            const speed = 130 * (1 + 0.06 * rushLevel);
            // 相邻两个 R 峰之间的像素距离：静息约 130px → 单击约 92px → 满档约…
            const spacing = speed * period;
            // 间距越密，把 QRS 尖峰按比例加宽，防止 1px 采样漏掉尖峰
            widen = Math.max(1, 120 / spacing);

            // 相位随「走纸距离」推进（而非按帧推进），保证每个采样点的波形都精确
            dist += speed * dt;
            while (dist >= STEP) {
                dist -= STEP;
                phase = (phase + STEP / spacing) % 1;
                buf.push(ecg(phase, widen));
                buf.shift();
            }

            render();
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    };

    // 触发心跳加速（点击心口）
    FX.rush = function (strength) {
        triggerRush(strength);
    };


    window.FX = FX;
})();
