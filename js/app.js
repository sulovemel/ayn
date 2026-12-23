// app.js — 优化版
// 主逻辑：口令校验、年份切换、计时、打字机、弹窗、特效编排

(() => {
    'use strict';

    const $ = (sel, root = document) => root.querySelector(sel);
    const FX = window.FX;

    const els = {
        bg: $('#bg'),
        entryBtn: $('#entry-btn'),
        gate: $('#gate'),
        gatePanel: $('#gate-panel'),
        gateInput: $('#gate-input'),
        enterBtn: $('#enter-btn'),
        gateError: $('#gate-error'),
        app: $('#app'),
        brand: $('#brand'),
        nameWrap: $('#name-wrap'),
        nameTag: $('#name-tag'),
        nameEye: $('#name-eye'),
        alert: $('#alert'),
        alertEye: $('#alert-eye'),
        butterfly: $('#butterfly-canvas'),
        nav: $('#timeline'),
        phrase: $('#phrase'),
        title: $('#mem-title'),
        time: $('#mem-time'),
        detailBtn: $('#detail-btn'),
        modal: $('#modal'),
        modalTitle: $('#modal-title'),
        modalBody: $('#modal-body'),
        modalClose: $('#modal-close'),
        typed: $('#typed-lines'),
        days: $('#days'),
        titleDays: $('#title-days'),
        brandDays: $('#brand-days'),
        clock: $('#clock'),
    };

    // 打字机同时展示的行数（下方新增，上方消失）
    const TYPE_LINES = 3;

    let currentKey = 'now';
    let butterfly = null;
    let unlocking = false;

    // 背景：随年份“渐渐遗忘”（越久远越黯淡、模糊）
    let _lastBgOpacity = null;
    function paintBg(opacity) {
        const o = opacity == null ? 0.7 : Number(opacity);
        if (o === _lastBgOpacity) return;
        _lastBgOpacity = o;
        const clarity = Math.max(0, Math.min(1, 1 - (o - 0.55) / 0.45));
        const veil = 0.88 - clarity * 0.46;
        const blur = (1 - clarity) * 22;
        els.bg.style.setProperty('--veil', veil.toFixed(3));
        els.bg.style.setProperty('--blur', blur.toFixed(2) + 'px');
        els.bg.style.setProperty('--fade', (1 - clarity).toFixed(3));
    }

    // 计时

    // 精确年数：先算完整的日历周年数，再按当前这一年的实际占比取小数
    function yearsBetween(from, to) {
        if (to <= from) return 0;
        let y = to.getFullYear() - from.getFullYear();
        const anniv = new Date(from);
        anniv.setFullYear(from.getFullYear() + y);
        if (anniv > to) {
            y -= 1;
            anniv.setFullYear(from.getFullYear() + y);
        }
        const next = new Date(anniv);
        next.setFullYear(anniv.getFullYear() + 1);
        return y + (to - anniv) / (next - anniv);
    }

    // 缓存上次解析的日期字符串对应的 Date，避免每秒重复解析
    let _diffCacheStr = null;
    let _diffCacheFrom = null;

    function diff(target) {
        let from;
        if (target === _diffCacheStr) {
            from = _diffCacheFrom;
        } else {
            from = new Date(target.replace(/-/g, '/'));
            _diffCacheStr = target;
            _diffCacheFrom = from;
        }
        const now = Date.now();
        let ms = Math.max(0, now - from.getTime());
        const days = Math.floor(ms / 86400000);
        ms -= days * 86400000;
        const hours = Math.floor(ms / 3600000);
        ms -= hours * 3600000;
        const mins = Math.floor(ms / 60000);
        const secs = Math.floor((ms - mins * 60000) / 1000);
        const yearsRaw = yearsBetween(from, new Date(now));
        const years = (Math.floor(yearsRaw * 100) / 100).toFixed(2);
        return { days, hours, mins, secs, years, yearsRaw };
    }

    const pad = (n) => String(n).padStart(2, '0');

    let _lastMilestone = null;
    function renderClock() {
        const d = diff(START_DATE);
        els.days.textContent = `${d.days} 天 · ${d.years} 年`;
        els.clock.textContent = `${pad(d.hours)}:${pad(d.mins)}:${pad(d.secs)}`;
        const milestone = d.yearsRaw >= 10;
        if (milestone !== _lastMilestone) {
            _lastMilestone = milestone;
            els.days.classList.toggle('milestone', milestone);
        }
    }

    // 天数快照：仅设置一次，不随时间实时刷新
    function renderDaySnapshot() {
        const days = diff(START_DATE).days;
        if (els.brandDays) els.brandDays.textContent = days + 'T';
        if (els.titleDays) els.titleDays.textContent = days;
    }

    // 诗句逐字浮现
    function setPhrase(text) {
        els.phrase.textContent = '';
        const frag = document.createDocumentFragment();
        Array.from(text).forEach((ch, i) => {
            const s = document.createElement('span');
            s.className = 'ch';
            s.textContent = ch;
            s.style.animationDelay = Math.min(i * 55, 1200) + 'ms';
            frag.appendChild(s);
        });
        els.phrase.appendChild(frag);
    }

    // 年份导航
    function buildNav() {
        els.nav.innerHTML = '';
        TIMELINE.forEach(({ key, label }) => {
            const btn = document.createElement('button');
            btn.className = 'chip' + (key === currentKey ? ' active' : '');
            btn.textContent = label;
            btn.dataset.key = key;
            btn.addEventListener('click', () => selectYear(key, btn));
            els.nav.appendChild(btn);
        });
    }

    function selectYear(key, btn) {
        currentKey = key;
        const mem = MEMORY[key];
        if (!mem) return;

        els.nav.querySelectorAll('.chip').forEach((c) => {
            c.classList.toggle('active', c.dataset.key === key);
        });

        setPhrase(mem.phrase);
        els.title.textContent = mem.title;
        els.time.textContent = mem.time;
        paintBg(mem.opacity);

        const memBox = els.phrase.closest('.mem');
        memBox.classList.remove('fade');
        void memBox.offsetWidth;
        memBox.classList.add('fade');

        if (FX && btn) {
            const r = btn.getBoundingClientRect();
            FX.burst(r.left + r.width / 2, r.top + r.height / 2, 10);
        }
    }

    function openModal() {
        const mem = MEMORY[currentKey];
        els.modalTitle.textContent = `${mem.title}　${mem.time}`;
        els.modalBody.innerHTML = mem.own || '';
        els.modal.classList.add('show');
        if (FX) FX.bloom(window.innerWidth / 2, window.innerHeight * 0.42);
    }

    function closeModal() {
        els.modal.classList.remove('show');
    }

    // 打字机（逐行打字；同时展示 TYPE_LINES 行，下方新增、上方消失）
    const TYPE_SPEED = 90;

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    function typeLine(line) {
        const el = document.createElement('span');
        el.className = 'typed-line typing';
        els.typed.appendChild(el);

        if (els.typed.children.length > TYPE_LINES) {
            const top = els.typed.firstElementChild;
            if (top && top !== el) {
                const lh = top.offsetHeight || 0;
                els.typed.style.transition = 'none';
                els.typed.style.transform = `translateY(${lh}px)`;
                void els.typed.offsetHeight;
                els.typed.style.transition = '';
                els.typed.style.transform = 'translateY(0)';
                setTimeout(() => {
                    if (!els.typed.contains(top)) return;
                    els.typed.style.transition = 'none';
                    top.remove();
                    els.typed.style.transform = 'translateY(0)';
                    void els.typed.offsetHeight;
                    els.typed.style.transition = '';
                }, 580);
            }
        }

        const parts = line.split(/(\^\d+)/g).filter(Boolean);
        return (async () => {
            let html = '';
            for (const part of parts) {
                const pause = part.match(/^\^(\d+)$/);
                if (pause) {
                    await sleep(Number(pause[1]));
                    continue;
                }
                for (const ch of part) {
                    if (ch === '`') continue;
                    html += ch;
                    el.textContent = html;
                    await sleep(TYPE_SPEED);
                }
            }
            el.classList.remove('typing');
        })();
    }

    async function typeLoop() {
        while (document.body.contains(els.typed)) {
            for (const line of FANTASY) {
                if (!document.body.contains(els.typed)) return;
                await typeLine(line);
                await sleep(900);
            }
        }
    }

    // 解锁
    function enter(name) {
        if (els.butterfly) els.butterfly.classList.add('off');
        sessionStorage.setItem('yourName', name);
        els.nameTag.textContent = name + '，我如此爱你';
        if (els.brand) els.brand.classList.remove('hidden');
        els.entryBtn.classList.add('hidden');
        els.nameWrap.classList.remove('hidden');
        els.nameWrap.classList.add('masked');
        els.nameEye.setAttribute('aria-pressed', 'true');
        els.nameEye.setAttribute('aria-label', '显示名字');
        els.gate.classList.add('hidden');
        els.app.classList.remove('hidden');
        els.bg.classList.remove('off');
        buildNav();
        selectYear(currentKey);
        renderClock();
        setInterval(renderClock, 1000);
        typeLoop();
        if (FX) FX.bloom(window.innerWidth / 2, window.innerHeight * 0.4);
        if (FX && FX.petals) FX.petals(true);
    }

    // 名字摘要
    const SHA256_K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];

    function sha256Hex(bytes) {
        const rotr = (x, n) => (x >>> n) | (x << (32 - n));
        const len = bytes.length;
        const total = (((len + 8) >> 6) + 1) << 6;
        const m = new Uint8Array(total);
        m.set(bytes);
        m[len] = 0x80;
        const bitsHi = Math.floor((len * 8) / 4294967296);
        const bitsLo = (len * 8) >>> 0;
        m[total - 8] = (bitsHi >>> 24) & 0xff;
        m[total - 7] = (bitsHi >>> 16) & 0xff;
        m[total - 6] = (bitsHi >>> 8) & 0xff;
        m[total - 5] = bitsHi & 0xff;
        m[total - 4] = (bitsLo >>> 24) & 0xff;
        m[total - 3] = (bitsLo >>> 16) & 0xff;
        m[total - 2] = (bitsLo >>> 8) & 0xff;
        m[total - 1] = bitsLo & 0xff;

        const h = [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
            0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
        ];
        const w = new Array(64);

        for (let off = 0; off < total; off += 64) {
            for (let i = 0; i < 16; i++) {
                const p = off + i * 4;
                w[i] = (m[p] << 24) | (m[p + 1] << 16) | (m[p + 2] << 8) | m[p + 3];
            }
            for (let i = 16; i < 64; i++) {
                const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
            }
            let a = h[0], b = h[1], c = h[2], d = h[3],
                e = h[4], f = h[5], g = h[6], hh = h[7];
            for (let i = 0; i < 64; i++) {
                const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ (~e & g);
                const t1 = (hh + S1 + ch + SHA256_K[i] + w[i]) | 0;
                const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (S0 + maj) | 0;
                hh = g; g = f; f = e; e = (d + t1) | 0;
                d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0;
            h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
            h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0;
            h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
        }

        let out = '';
        for (let i = 0; i < 8; i++) out += (h[i] >>> 0).toString(16).padStart(8, '0');
        return out;
    }

    async function sha256(str) {
        let bytes;
        if (typeof TextEncoder === 'function') {
            bytes = new TextEncoder().encode(str);
        } else {
            const esc = unescape(encodeURIComponent(str));
            bytes = new Uint8Array(esc.length);
            for (let i = 0; i < esc.length; i++) bytes[i] = esc.charCodeAt(i);
        }
        if (window.crypto && crypto.subtle && crypto.subtle.digest) {
            try {
                const buf = await crypto.subtle.digest('SHA-256', bytes);
                return Array.from(new Uint8Array(buf), (b) =>
                    b.toString(16).padStart(2, '0')
                ).join('');
            } catch (e) {
            }
        }
        return sha256Hex(bytes);
    }

    // 口令正确：名字化作粒子 → 聚成蝴蝶 → 振翅飞远 → 进入完整页面
    function startUnlock(name) {
        if (unlocking) return;
        unlocking = true;
        els.gate.classList.add('leaving');
        const go = () => {
            els.gate.classList.remove('leaving');
            enter(name);
        };
        if (butterfly) butterfly.play(name, go);
        else setTimeout(go, 120);
    }

    async function tryEnter() {
        if (unlocking) return;
        const name = els.gateInput.value.trim();
        let ok = false;
        try {
            ok = (await sha256(name)) === SECRET_HASH;
        } catch (e) {
            ok = false;
        }
        if (!ok) {
            els.gateError.textContent = 'Not';
            els.gateInput.value = '';
            return;
        }
        els.gateError.textContent = '';
        startUnlock(name);
    }

    // 事件绑定
    els.entryBtn.addEventListener('click', () => {
        els.gatePanel.classList.toggle('hidden');
        if (!els.gatePanel.classList.contains('hidden')) els.gateInput.focus();
    });

    els.enterBtn.addEventListener('click', tryEnter);
    els.gateInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') tryEnter();
    });

    els.detailBtn.addEventListener('click', openModal);
    els.modalClose.addEventListener('click', closeModal);
    els.modal.addEventListener('click', (e) => {
        if (e.target === els.modal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    if (els.nameEye) {
        els.nameEye.addEventListener('click', () => {
            const masked = els.nameWrap.classList.toggle('masked');
            els.nameEye.setAttribute('aria-pressed', String(masked));
            els.nameEye.setAttribute('aria-label', masked ? '显示名字' : '隐藏名字');
        });
    }

    if (els.alert && els.alertEye) {
        const root = document.documentElement;
        const syncEye = () => {
            const hidden = root.classList.contains('alert-hidden');
            els.alertEye.setAttribute('aria-pressed', String(hidden));
            els.alertEye.setAttribute('aria-label', hidden ? '显示提醒' : '隐藏提醒');
        };
        syncEye();
        els.alertEye.addEventListener('click', () => {
            const hidden = root.classList.toggle('alert-hidden');
            sessionStorage.setItem('alertHidden', hidden ? '1' : '0');
            syncEye();
        });
    }

    // 启动
    if (FX) FX.init();
    renderDaySnapshot();
    const saved = sessionStorage.getItem('yourName');
    if (saved) {
        enter(saved);
    } else {
        els.bg.classList.add('off');
        els.app.classList.add('hidden');
        els.gate.classList.remove('hidden');
        if (window.ButterflyStage) butterfly = window.ButterflyStage(els.butterfly);
    }
})();
