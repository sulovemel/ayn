/* ============================================================
 * fx.js — 浪漫特效引擎（零依赖）
 * 星空 · 飘落玫瑰花瓣 · 光标心迹 · 点击绽放 · 流星 · 心形粒子阵
 * 用法：FX.init()            全屏氛围特效
 *       FX.bloom(x, y)       中心心形绽放（进入 / 展开全文时）
 *       FX.burst(x, y, n)    指定位置点击绽放
 *       FX.heartMosaic(canvas)  用粒子拼出的心跳
 * ============================================================ */
(function () {
    'use strict';

    const TAU = Math.PI * 2;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const reduce =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- 心跳加速：点击心口后快速跳动数下 ----------
     * rushLevel  0~1，供心跳 / 心电图读取
     * rushPeak   本次加速峰值
     * rushUntil  结束时间戳（performance.now）
     */
    const RUSH_MS = 3200;
    let rushLevel = 0;
    let rushPeak = 0;
    let rushUntil = 0;

    function updateRush() {
        const remain = rushUntil - performance.now();
        if (remain <= 0) {
            rushLevel = 0;
            rushPeak = 0;
            return 0;
        }
        rushLevel = rushPeak * (remain / RUSH_MS);
        return rushLevel;
    }

    /* 触发一次加速（strength 0~1） */
    function triggerRush(strength) {
        const s = Math.min(1, strength == null ? 1 : strength);
        rushPeak = Math.max(rushPeak, s);
        rushUntil = performance.now() + RUSH_MS;
        rushLevel = rushPeak;
    }

    /* ---------- 单位心形路径（参数方程，中心在原点） ---------- */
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

    /* ---------- 精灵图（离屏预渲染，保证性能） ---------- */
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

    /* ============================================================
     * 全屏氛围引擎
     * ============================================================ */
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

        /* ---------- 生成器 ---------- */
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

        function shoot() {
            const fromTop = Math.random() < 0.6;
            const x = fromTop ? rnd(0, W) : -40;
            const y = fromTop ? -20 : rnd(0, H * 0.45);
            const ang = rnd(0.35, 0.75);
            const sp = rnd(520, 900);
            parts.push({
                k: 'shoot',
                x: x,
                y: y,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp,
                len: rnd(90, 200),
                life: 1,
                decay: 0.55,
            });
        }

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

        /* ---------- 交互：光标心迹 + 点击绽放 ---------- */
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

        /* ---------- 主循环 ---------- */
        let petalAcc = 0;
        let shootTimer = rnd(1, 2.5);
        let last = performance.now();

        function frame(now) {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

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

            // 花瓣补给
            petalAcc += dt;
            const target = Math.round(W / 170);
            const petals = parts.filter((p) => p.k === 'petal').length;
            if (petalAcc > 0.35 && petals < target) {
                petalAcc = 0;
                spawnPetal(true);
            }

            // 流星
            shootTimer -= dt;
            if (shootTimer <= 0) {
                shoot();
                shootTimer = rnd(1.2, 3.2);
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
                    if (p.life <= 0 || p.x > W + 60 || p.y > H + 60) {
                        parts.splice(i, 1);
                        continue;
                    }
                    const nx = p.x - (p.vx / Math.hypot(p.vx, p.vy)) * p.len;
                    const ny = p.y - (p.vy / Math.hypot(p.vx, p.vy)) * p.len;
                    const grad = ctx.createLinearGradient(p.x, p.y, nx, ny);
                    grad.addColorStop(0, 'rgba(255,235,250,' + Math.max(0, p.life) + ')');
                    grad.addColorStop(1, 'rgba(255,150,200,0)');
                    ctx.globalAlpha = 1;
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = 2;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(nx, ny);
                    ctx.stroke();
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

    /* ============================================================
     * 心形粒子阵（love.html 的浪漫心跳）
     * 轮廓光链 + 心内星尘 + 心搏迸发火花 + 扩散柔光环
     * ============================================================ */
    FX.heartMosaic = function (canvas, size) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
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
        let beat = 0;
        let lastBeat = -1;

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

            // 轮廓：沿心形参数方程铺一圈，连成流动的光链
            edge = [];
            const NE = 170;
            for (let i = 0; i < NE; i++) {
                const t = (i / NE) * TAU;
                const k = rnd(0.99, 1.035);
                const [hx, hy] = heartXY(t, R * k);
                edge.push({
                    x: hx,
                    y: hy,
                    r: rnd(0.9, 2.1),
                    ph: rnd(0, TAU),
                    sp: rnd(0.8, 2.2),
                    gold: Math.random() < 0.2,
                });
            }
            ex = new Array(NE).fill(0);
            ey = new Array(NE).fill(0);

            // 心内星尘：缩放的嵌套心形，营造体积感
            inner = [];
            const NI = 190;
            for (let i = 0; i < NI; i++) {
                const t = rnd(0, TAU);
                const k = Math.sqrt(Math.random()) * 0.92;
                const [hx, hy] = heartXY(t, R * k);
                inner.push({
                    x: hx,
                    y: hy,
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

        /* 心搏包络：一周期内“咚—咚”双峰，其余时间平缓休息 */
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
            const period = PERIOD / (1 + rushLevel); // 加速时周期缩短（最多约 2 倍，避免过快）
            const p = (beat % period) / period;
            const pulse = thump(p);
            const breathe = 0.014 * Math.sin(beat * 1.1);
            const s = 1 + 0.07 * pulse + breathe;
            const cx = W / 2,
                cy = H / 2;

            ctx.clearRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'lighter';

            // 每完成一次心搏：迸发火花 + 扩散光环
            const idx = Math.floor(beat / period);
            if (idx !== lastBeat) {
                lastBeat = idx;
                const cnt = 8 + Math.round(10 * rushLevel);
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
            halo.addColorStop(0, 'rgba(255,140,195,' + (0.1 + 0.22 * pulse).toFixed(3) + ')');
            halo.addColorStop(0.55, 'rgba(255,110,170,' + (0.05 + 0.12 * pulse).toFixed(3) + ')');
            halo.addColorStop(1, 'rgba(190,120,255,0)');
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

            // 3) 轮廓光链（复用预分配坐标数组）
            for (let i = 0; i < edge.length; i++) {
                const d = edge[i];
                ex[i] = cx + d.x * s + Math.sin(beat * 1.8 + d.ph) * 0.6;
                ey[i] = cy + d.y * s + Math.cos(beat * 1.5 + d.ph) * 0.6;
            }
            ctx.globalAlpha = 0.16 + 0.55 * pulse;
            ctx.strokeStyle = 'rgba(255,155,205,1)';
            ctx.lineWidth = 1.1 + 1.1 * pulse;
            ctx.beginPath();
            ctx.moveTo(ex[0], ey[0]);
            for (let i = 1; i < ex.length; i++) ctx.lineTo(ex[i], ey[i]);
            ctx.closePath();
            ctx.stroke();

            // 4) 轮廓粒子
            for (let i = 0; i < edge.length; i++) {
                const d = edge[i];
                const tw = 0.5 + 0.5 * Math.sin(beat * d.sp + d.ph);
                ctx.globalAlpha = Math.min(1, 0.34 + 0.3 * tw + 0.6 * pulse);
                const dd = d.r * (6 + 3.4 * pulse);
                ctx.drawImage(d.gold ? GLOW_GOLD : GLOW, ex[i] - dd / 2, ey[i] - dd / 2, dd, dd);
                ctx.globalAlpha = 0.75 + 0.25 * tw;
                ctx.fillStyle = d.gold ? '#ffe6bf' : '#ffd0e2';
                ctx.beginPath();
                ctx.arc(ex[i], ey[i], d.r * (0.6 + 0.55 * pulse), 0, TAU2);
                ctx.fill();
            }

            // 5) 心内星尘
            for (const d of inner) {
                const tw = 0.5 + 0.5 * Math.sin(beat * d.sp + d.ph);
                const ix = cx + d.x * s + Math.sin(beat * 1.3 * d.drift + d.ph) * 0.9;
                const iy = cy + d.y * s + Math.cos(beat * 1.1 * d.drift + d.ph) * 0.9;
                ctx.globalAlpha = Math.min(1, 0.12 + 0.28 * tw + 0.42 * pulse);
                const dd = d.r * (5 + 3 * pulse);
                ctx.drawImage(d.gold ? GLOW_GOLD : GLOW, ix - dd / 2, iy - dd / 2, dd, dd);
                ctx.globalAlpha = 0.32 + 0.42 * tw;
                ctx.fillStyle = d.gold ? '#ffe3b8' : '#ffc0d8';
                ctx.beginPath();
                ctx.arc(ix, iy, d.r * (0.5 + 0.4 * pulse), 0, TAU2);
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
                ctx.drawImage(m.gold ? GLOW_GOLD : GLOW, m.x - dd / 2, m.y - dd / 2, dd, dd);
            }

            ctx.globalAlpha = 1;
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

    /* ============================================================
     * 背景心率波动图谱（向左滚动，模拟监护仪）
     * ============================================================ */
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
        let lineGrad = null; // 波形渐变（仅尺寸变化时重建）
        let grid = null; // 网格位图（缓存，避免每帧重复描线）

        // 扫描光点精灵（预渲染，避免每帧新建径向渐变）
        const DOT = sprite(64, (c, s) => {
            const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(255,242,250,0.9)');
            g.addColorStop(0.4, 'rgba(255,150,200,0.38)');
            g.addColorStop(1, 'rgba(255,120,180,0)');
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

        /* 单个心搏周期内的 PQRST 波形（0 基线，R 峰 ≈ 1） */
        function ecg(t) {
            let y = 0;
            y += 0.14 * Math.exp(-Math.pow((t - 0.16) / 0.028, 2)); // P 波
            y -= 0.16 * Math.exp(-Math.pow((t - 0.3) / 0.009, 2)); // Q
            y += 1.0 * Math.exp(-Math.pow((t - 0.335) / 0.01, 2)); // R 尖峰
            y -= 0.3 * Math.exp(-Math.pow((t - 0.37) / 0.013, 2)); // S
            y += 0.26 * Math.exp(-Math.pow((t - 0.53) / 0.045, 2)); // T 波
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

            // 右侧扫描光点（精灵贴图，避免每帧新建径向渐变）
            const hy = cy - buf[buf.length - 1] * amp;
            ctx.globalAlpha = 1;
            ctx.drawImage(DOT, W - 6 - 24, hy - 24, 48, 48);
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
            const period = 1.0 / (1 + 1.2 * rushLevel); // 心率周期（秒）
            phase = (phase + dt / period) % 1;

            const speed = 74 * (1 + 0.8 * rushLevel); // 向左滚动速度
            dist += speed * dt;
            while (dist >= STEP) {
                dist -= STEP;
                buf.push(ecg(phase));
                buf.shift();
            }

            render();
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    };

    /* 触发心跳加速（点击心口） */
    FX.rush = function (strength) {
        triggerRush(strength);
    };

    window.FX = FX;
})();
