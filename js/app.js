/* ============================================================
 * 主逻辑：入口校验 · 年份切换 · 计时 · 打字机 · 弹窗 · 特效编排
 * 特效引擎见 fx.js（星空 / 花瓣 / 心迹 / 绽放 / 流星）
 * ============================================================ */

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
        nameWrap: $('#name-wrap'),
        nameTag: $('#name-tag'),
        nameEye: $('#name-eye'),
        alert: $('#alert'),
        alertEye: $('#alert-eye'),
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

    /* ---------- 背景：随年份“渐渐遗忘”（越久远越黯淡、模糊） ----------
     * opacity 数字越小 → 背景越清晰（越亮、越锐）；越大 → 越模糊
     */
    function paintBg(opacity) {
        const o = opacity == null ? 0.7 : Number(opacity);
        const clarity = Math.max(0, Math.min(1, 1 - (o - 0.55) / 0.45)); // 小→1 清晰，大→0 模糊
        const veil = 0.97 - clarity * 0.62; // 夜色罩 0.97(最模糊) → 0.35(最清晰)
        const blur = (1 - clarity) * 22; // 模糊 22px → 0
        els.bg.style.setProperty('--veil', veil.toFixed(3));
        els.bg.style.setProperty('--blur', blur.toFixed(2) + 'px');
        els.bg.style.setProperty('--fade', (1 - clarity).toFixed(3));
    }

    /* ---------- 计时 ---------- */

    /* 精确年数：先算完整的日历周年数，再按当前这一年的实际占比取小数
     * （自动处理闰年，十周年当天恰好得到 10.0000）
     */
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

    function diff(target) {
        // 统一转成 2016/12/24 形式，确保各浏览器按本地时间解析
        const from = new Date(target.replace(/-/g, '/'));
        const now = Date.now();
        let ms = Math.max(0, now - from.getTime());
        const days = Math.floor(ms / 86400000);
        ms -= days * 86400000;
        const hours = Math.floor(ms / 3600000);
        ms -= hours * 3600000;
        const mins = Math.floor(ms / 60000);
        const secs = Math.floor((ms - mins * 60000) / 1000);
        const yearsRaw = yearsBetween(from, new Date(now));
        // 截断（而非四舍五入）到两位小数，确保十周年当天才显示 10.00，与里程碑颜色同步
        const years = (Math.floor(yearsRaw * 100) / 100).toFixed(2);
        return { days, hours, mins, secs, years, yearsRaw };
    }

    const pad = (n) => String(n).padStart(2, '0');

    function renderClock() {
        const d = diff(START_DATE);
        els.days.textContent = `${d.days} 天 · ${d.years} 年`;
        els.clock.textContent = `${pad(d.hours)}:${pad(d.mins)}:${pad(d.secs)}`;
        // 年数满 10 年，换一次炫丽颜色（用未取整的精确值，正好十周年当天点亮）
        els.days.classList.toggle('milestone', d.yearsRaw >= 10);
    }

    /* 天数快照：仅设置一次，不随时间实时刷新 */
    function renderDaySnapshot() {
        const days = diff(START_DATE).days;
        if (els.brandDays) els.brandDays.textContent = days + 'T';
        if (els.titleDays) els.titleDays.textContent = days;
    }

    /* ---------- 诗句逐字浮现 ---------- */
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

    /* ---------- 年份导航 ---------- */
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

    /* ---------- 打字机（逐行打字；同时展示 TYPE_LINES 行，下方新增、上方消失） ----------
     * 文案解析：^数字 = 停顿毫秒，` = 装饰破折号占位
     */
    const TYPE_SPEED = 90;

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    function typeLine(line) {
        const el = document.createElement('span');
        el.className = 'typed-line typing';
        els.typed.appendChild(el);

        // 超出显示行数时，最上面一行淡出消失
        if (els.typed.children.length > TYPE_LINES) {
            const top = els.typed.firstElementChild;
            if (top && top !== el) {
                top.classList.remove('typing');
                top.classList.add('typed-out');
                setTimeout(() => top.remove(), 600);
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

    /* ---------- 解锁 ---------- */
    function enter(name) {
        sessionStorage.setItem('yourName', name);
        els.nameTag.textContent = name + '，我如此爱你';
        els.entryBtn.classList.add('hidden');
        els.nameWrap.classList.remove('hidden');
        // 默认隐藏名字（整段文字），点击眼睛图标才显示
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
    }

    /* 名字摘要：源码只保存 SHA-256 摘要，运行时就地比对，不出现明文
     * 依赖 Web Crypto（需安全上下文：https 或 localhost）
     */
    async function sha256(str) {
        const data = new TextEncoder().encode(str);
        const buf = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(buf), (b) =>
            b.toString(16).padStart(2, '0')
        ).join('');
    }

    async function tryEnter() {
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
        enter(name);
    }

    /* ---------- 事件绑定 ---------- */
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

    /* ---------- 名字标签：眼睛图标 显示 / 隐藏 ---------- */
    if (els.nameEye) {
        els.nameEye.addEventListener('click', () => {
            const masked = els.nameWrap.classList.toggle('masked');
            els.nameEye.setAttribute('aria-pressed', String(masked));
            els.nameEye.setAttribute('aria-label', masked ? '显示名字' : '隐藏名字');
        });
    }

    /* ---------- 红字警醒提示：眼睛图标 显示 / 隐藏（跨页记忆） ---------- */
    if (els.alert && els.alertEye) {
        if (sessionStorage.getItem('alertHidden') === '1') {
            els.alert.classList.add('closed');
            els.alertEye.setAttribute('aria-pressed', 'true');
            els.alertEye.setAttribute('aria-label', '显示提醒');
        }
        els.alertEye.addEventListener('click', () => {
            const closed = els.alert.classList.toggle('closed');
            sessionStorage.setItem('alertHidden', closed ? '1' : '0');
            els.alertEye.setAttribute('aria-pressed', String(closed));
            els.alertEye.setAttribute('aria-label', closed ? '显示提醒' : '隐藏提醒');
        });
    }

    /* ---------- 启动 ---------- */
    if (FX) FX.init();
    renderDaySnapshot();
    const saved = sessionStorage.getItem('yourName');
    if (saved) {
        enter(saved);
    } else {
        els.bg.classList.add('off');
        els.app.classList.add('hidden');
        els.gate.classList.remove('hidden');
    }
})();
