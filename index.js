// 书摘 · SillyTavern / TauriTavern 前端扩展
// 聊天里选中一句话 / 点消息上的「摘录」→ 记下角色、日期、聊天 → 存进书摘本（IndexedDB）
// 书摘本：筛选 / 搜索 / 排序 / 收藏 / 多选删除 / 备份；AI 生成海棠 / 晋江 / 推特风读者评论；多款模板生成摘抄卡片 PNG。
const MODULE = 'shuzhai';
const VERSION = '1.0.4';
const NAME = '书摘';
const CHANGELOG = [
    '摘录弹窗里直接「生成评论」「生成图片」，自动保存，不用再进书摘本',
    '长按改回系统选字：长按后拖动蓝色把手选出想要的那一小段，再点选区下方的「摘录」',
    '想长按直接收整条消息，可在设置里打开',
    '修复：安卓上长按消息、选中文字没有反应（兼容自定义美化主题）',
    '新增：长按聊天消息直接摘录（可在设置里关闭）',
    '全新扩展「书摘」上线',
    '聊天里选中文字点「摘录」，或点消息工具栏的书签按钮，一键存进书摘本',
    '自动记下角色、头像、聊天、说这句话的日期时间，可改文字、写批注、加标签',
    '书摘本：按角色筛选、搜索、按时间排序、收藏、多选删除，支持导出 / 导入备份',
    'AI 生成读者评论：海棠评论区 / 晋江评论 / 推特回复，三种口吻随模板切换，可重新生成',
    '内置 5 款卡片模板：海棠评论区、晋江文学城、推特 / X、iPhone 备忘录、纸质书页，一键导出 PNG',
];
const DB_NAME = 'st_shuzhai';
const STORE = 'excerpts';
const CARD_W = 360;

/* ---------------- 基础 ---------------- */
function ctx() { return SillyTavern.getContext(); }
function S() {
    const all = ctx().extensionSettings;
    if (!all[MODULE] || typeof all[MODULE] !== 'object') all[MODULE] = {};
    const s = all[MODULE];
    const d = { count: 8, intensity: 'normal', authorReply: true, followFont: true, showNote: true, tpl: 'haitang', sort: 'new', selBtn: true, lpWhole: false, retry429: true };
    for (const k in d) if (s[k] === undefined) s[k] = d[k];
    return s;
}
function save() { try { ctx().saveSettingsDebounced(); } catch (e) { /* ignore */ } }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
function uid() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function toast(msg, kind = 'info') {
    try { if (window.toastr && kind !== 'mini') { window.toastr[kind](msg, NAME); return; } } catch (e) { /* ignore */ }
    let t = document.getElementById('sz-mini-toast');
    if (!t) { t = el('<div id="sz-mini-toast"></div>'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(String(seed)); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pad = n => String(n).padStart(2, '0');
function fmt(ms, style) {
    const d = new Date(ms); const Y = d.getFullYear(), M = d.getMonth() + 1, D = d.getDate(), h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
    switch (style) {
        case 'cn': return `${Y}年${M}月${D}日`;
        case 'cnt': return `${Y}年${M}月${D}日 ${pad(h)}:${pad(m)}`;
        case 'md': return `${pad(M)}-${pad(D)} ${pad(h)}:${pad(m)}`;
        case 'full': return `${Y}-${pad(M)}-${pad(D)} ${pad(h)}:${pad(m)}:${pad(s)}`;
        case 'x': { const ap = h < 12 ? '上午' : '下午'; const hh = h % 12 === 0 ? 12 : h % 12; return `${ap}${hh}:${pad(m)} · ${Y}年${M}月${D}日`; }
        case 'dot': return `${Y}.${pad(M)}.${pad(D)}`;
        default: return `${Y}-${pad(M)}-${pad(D)} ${pad(h)}:${pad(m)}`;
    }
}
function kNum(n) { n = Math.round(n); if (n >= 10000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '万'; return String(n); }
function relTime(mins) { if (mins < 60) return Math.max(1, Math.round(mins)) + '分钟'; if (mins < 1440) return Math.round(mins / 60) + '小时'; return Math.round(mins / 1440) + '天'; }

const ICON = {
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 7.5h7M9 11h5"/></svg>',
    quote: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 7H6.5A2.5 2.5 0 0 0 4 9.5V13a2 2 0 0 0 2 2h2.2c-.2 1.6-1.1 2.6-2.7 3.1l.6 1.6C9 18.9 10 16.6 10 13.5zM20 7h-3.5A2.5 2.5 0 0 0 14 9.5V13a2 2 0 0 0 2 2h2.2c-.2 1.6-1.1 2.6-2.7 3.1l.6 1.6c2.9-.8 3.9-3.1 3.9-6.2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    starF: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5M4 20h16"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>',
    select: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/></svg>',
};

/* ---------------- IndexedDB ---------------- */
let dbP = null;
function db() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
        const r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'id' }); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => { dbP = null; rej(r.error); };
    });
    return dbP;
}
async function idb(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
        const tx = d.transaction(STORE, mode); const st = tx.objectStore(STORE);
        let out; const r = fn(st);
        if (r) r.onsuccess = () => { out = r.result; };
        tx.oncomplete = () => res(out);
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error || new Error('事务中止'));
    });
}
const DB = {
    all: () => idb('readonly', st => st.getAll()).then(r => r || []),
    put: x => idb('readwrite', st => st.put(x)),
    del: ids => idb('readwrite', st => { ids.forEach(id => st.delete(id)); }),
    putMany: arr => idb('readwrite', st => { arr.forEach(x => st.put(x)); }),
};
let CACHE = null;
async function loadAll() { CACHE = await DB.all(); return CACHE; }
async function saveEx(x) { await DB.put(x); if (CACHE) { const i = CACHE.findIndex(y => y.id === x.id); if (i >= 0) CACHE[i] = x; else CACHE.push(x); } renderPanel(); }

/* ---------------- 模板 / 评论口吻 ---------------- */
const VOICES = { haitang: '海棠', jj: '晋江', x: '推特' };
const TPLS = [
    { id: 'haitang', name: '海棠评论区', short: '海棠', voice: 'haitang', sw: ['#fbf4f6', '#d7a3b4'] },
    { id: 'jjwxc', name: '晋江文学城', short: '晋江', voice: 'jj', sw: ['#f3f9ef', '#5aa83c'] },
    { id: 'x', name: '推特 / X', short: '推特', voice: 'x', sw: ['#ffffff', '#1d9bf0'] },
    { id: 'notes', name: 'iPhone 备忘录', short: '备忘录', voice: null, sw: ['#ffffff', '#e3aa00'] },
    { id: 'book', name: '纸质书页', short: '书页', voice: null, sw: ['#fbf8f1', '#9a8f7c'] },
];
const tplOf = id => TPLS.find(t => t.id === id) || TPLS[0];

/* ---------------- 读消息信息 ---------------- */
function charNameFallback() { const c = ctx(); try { return c.name2 || c.characters?.[c.characterId]?.name || '角色'; } catch (e) { return '角色'; } }
function userName() { try { return ctx().name1 || '我'; } catch (e) { return '我'; } }
function chatTitle() {
    const c = ctx(); let id = '';
    try { id = (typeof c.getCurrentChatId === 'function' ? c.getCurrentChatId() : c.chatId) || ''; } catch (e) { /* */ }
    try { if (c.groupId && Array.isArray(c.groups)) { const g = c.groups.find(x => x.id === c.groupId); if (g?.name) return { id: String(id), name: g.name }; } } catch (e) { /* */ }
    return { id: String(id || ''), name: String(id || '') };
}
// 默认聊天名形如「沈砚 - 2026-12-12@00h30m15s」，展示时取前面的名字
function bookTitle(ex) {
    const n = String(ex.chatName || '').trim();
    if (!n) return ex.charName || '无题';
    const m = n.match(/^(.*?)\s*-\s*\d{4}-\d{1,2}-\d{1,2}\s*@/);
    return (m ? m[1] : n) || ex.charName;
}
function parseSendDate(m) {
    if (!m) return null;
    const c = ctx();
    for (const v of [m.send_date, m.gen_finished, m.gen_started]) {
        if (v == null || v === '') continue;
        if (typeof v === 'number' && v > 1e11) return v;
        try { if (typeof c.timestampToMoment === 'function') { const mo = c.timestampToMoment(v); const t = mo?.valueOf?.(); if (Number.isFinite(t) && t > 0) return t; } } catch (e) { /* */ }
        let t = Date.parse(v); if (Number.isFinite(t)) return t;
        // ST 旧格式 "December 12, 2026 12:30am"
        const mm = String(v).match(/^(.+?\d{4})\s+(\d{1,2}):(\d{2})\s*(am|pm)$/i);
        if (mm) { t = Date.parse(mm[1]); if (Number.isFinite(t)) { let h = Number(mm[2]) % 12; if (/pm/i.test(mm[4])) h += 12; return t + h * 3600e3 + Number(mm[3]) * 60e3; } }
    }
    return null;
}
async function toDataUrl(src, size = 160) {
    if (!src) return '';
    if (src.startsWith('data:') && src.length < 120000) return src;
    try {
        const img = new Image(); img.crossOrigin = 'anonymous';
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
        const w = img.naturalWidth, h = img.naturalHeight; const s = Math.min(w, h);
        const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
        cv.getContext('2d').drawImage(img, (w - s) / 2, Math.max(0, (h - s) / 2 - (h > w ? (h - s) * 0.3 : 0)), s, s, 0, 0, size, size);
        return cv.toDataURL('image/jpeg', 0.88);
    } catch (e) {
        try { const b = await (await fetch(src)).blob(); return await blobToDataUrl(b); } catch (x) { return ''; }
    }
}
function blobToDataUrl(b) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); }); }
function mesInfo(mesEl) {
    const c = ctx();
    const mesId = Number(mesEl.getAttribute('mesid'));
    const m = Array.isArray(c.chat) && Number.isFinite(mesId) ? c.chat[mesId] : null;
    const isUser = m ? !!m.is_user : mesEl.getAttribute('is_user') === 'true';
    const name = m?.name || mesEl.getAttribute('ch_name') || mesEl.querySelector('.name_text')?.textContent?.trim() || (isUser ? userName() : charNameFallback());
    const av = mesEl.querySelector('.avatar img, .mesAvatarWrapper img')?.getAttribute('src') || '';
    const ct = chatTitle();
    return { mesId: Number.isFinite(mesId) ? mesId : null, isUser, charName: name, avatarSrc: av, chatId: ct.id, chatName: ct.name, saidAt: parseSendDate(m) || Date.now() };
}
function mesPlainText(mesEl) {
    const t = mesEl.querySelector('.mes_text') || mesEl; if (!t) return '';
    return (t.innerText || t.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

/* ---------------- 采集：消息按钮 + 选中文字浮动按钮 ---------------- */
function addMesButtons(root = document) {
    root.querySelectorAll('.mes, [mesid]').forEach(m => {
        const box = m.querySelector('.extraMesButtons') || m.querySelector('.mes_buttons');
        if (!box || box.querySelector('.sz-mes-btn')) return;
        const b = el('<div title="摘录到书摘本" class="mes_button sz-mes-btn fa-solid fa-bookmark interactable" tabindex="0"></div>');
        box.prepend(b);
    });
}
let lastSel = null; // { text, mesEl }
let selBtn = null;
function selInfo() {
    const sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const text = sel.toString().replace(/\s+\n/g, '\n').trim(); if (!text) return null;
    const range = sel.getRangeAt(0);
    const node = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    let mesEl = node?.closest?.('.mes, [mesid]');
    if (!mesEl) { const a = sel.anchorNode?.parentElement?.closest?.('.mes, [mesid]'); if (a && a.contains(sel.focusNode)) mesEl = a; }
    if (!mesEl) return null;
    if (node.closest('textarea, input, .mes_edit')) return null;
    return { text, mesEl, range };
}
function ensureSelBtn() {
    if (selBtn) return selBtn;
    selBtn = el(`<button id="sz-selbtn" type="button" aria-label="摘录">${ICON.quote}<span>摘录</span></button>`);
    document.body.appendChild(selBtn);
    let snap = null, snapAt = 0;
    // pointerdown 时先记住选区（安卓点按钮可能会清掉选区），click 时再打开，避免“幽灵点击”点到弹窗遮罩
    selBtn.addEventListener('pointerdown', e => { e.preventDefault(); snap = lastSel || snap; snapAt = Date.now(); });
    selBtn.addEventListener('mousedown', e => e.preventDefault());
    selBtn.addEventListener('click', e => {
        e.preventDefault(); e.stopPropagation();
        const info = (Date.now() - snapAt < 3000 && snap) || lastSel; snap = null;
        hideSelBtn();
        if (info) openCapture(info.mesEl, info.text);
    });
    return selBtn;
}
function hideSelBtn() { if (selBtn) selBtn.classList.remove('show'); }
let selTimer = 0, hideTimer = 0;
function onSelChange() {
    if (!S().selBtn) return;
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
        const info = selInfo();
        if (!info) { clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (!selInfo()) { hideSelBtn(); lastSel = null; } }, 350); return; }
        clearTimeout(hideTimer);
        lastSel = info; placeSelBtn(info.range);
    }, 180);
}
function placeSelBtn(range) {
    const b = ensureSelBtn();
    const rects = Array.from(range.getClientRects()).filter(r => r.width || r.height);
    const r = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
    const vw = window.innerWidth, vh = (window.visualViewport?.height || window.innerHeight);
    b.classList.add('show');
    const bw = b.offsetWidth || 76, bh = b.offsetHeight || 34;
    // 安卓系统的选择菜单在选区上方，按钮放在选区下方（放不下才放上方）
    let top = r.bottom + 42; if (top + bh > vh - 8) top = Math.max(8, (rects[0] || r).top - bh - 12);
    let left = clamp(r.left + r.width / 2 - bw / 2, 8, vw - bw - 8);
    b.style.top = top + 'px'; b.style.left = left + 'px';
}

/* ---------------- 长按摘录 ---------------- */
let lpT = 0, lpX = 0, lpY = 0, lpMes = null, lpFired = 0;
function lpCancel() { clearTimeout(lpT); lpT = 0; lpMes?.classList.remove('sz-lp'); lpMes = null; }
function lpStart(e) {
    if (!S().lpWhole) return;
    const t = e.touches ? e.touches[0] : e;
    if (e.touches && e.touches.length > 1) { lpCancel(); return; }
    if (!e.touches && e.button !== 0) return;
    if (e.target.closest?.('textarea, input, button, a, .mes_edit_buttons, .mes_buttons, .extraMesButtons, .avatar, .sz-root')) return;
    const mes = e.target.closest?.('.mes, [mesid]'); if (!mes || mes.querySelector('.mes_edit_buttons:not([style*="none"]) textarea')) return;
    lpCancel(); lpX = t.clientX; lpY = t.clientY; lpMes = mes;
    mes.classList.add('sz-lp');
    lpT = setTimeout(() => {
        const m = lpMes; lpCancel(); if (!m) return;
        lpFired = Date.now();
        try { navigator.vibrate?.(15); } catch (er) { /* */ }
        const sel = selInfo && selInfo();
        const pre = sel && m.contains(sel.range.commonAncestorContainer) && sel.text && sel.text.length > 6 ? sel.text : null;
        hideSelBtn();
        openCapture(m, pre);
    }, 520);
}
function lpMove(e) {
    if (!lpT) return; const t = e.touches ? e.touches[0] : e;
    if (Math.abs(t.clientX - lpX) > 10 || Math.abs(t.clientY - lpY) > 10) lpCancel();
}
function bindLongPress() {
    document.addEventListener('touchstart', lpStart, { passive: true });
    document.addEventListener('touchmove', lpMove, { passive: true });
    document.addEventListener('touchend', lpCancel, { passive: true });
    document.addEventListener('mousedown', e => { if (!('ontouchstart' in window)) lpStart(e); });
    document.addEventListener('mousemove', lpMove);
    document.addEventListener('mouseup', lpCancel);
    document.addEventListener('scroll', lpCancel, true);
    // 安卓长按会触发 contextmenu（同时开始系统选字），以它为主触发
    document.addEventListener('contextmenu', e => {
        if (!S().lpWhole) return;
        const m = e.target.closest?.('.mes, [mesid]'); if (!m || e.target.closest('textarea, input, .sz-root')) return;
        if (Date.now() - lpFired < 1500) { e.preventDefault(); return; }
        lpCancel(); lpFired = Date.now(); e.preventDefault();
        setTimeout(() => { const sel = selInfo(); const pre = sel && m.contains(sel.range.commonAncestorContainer) && sel.text.length > 6 ? sel.text : null; hideSelBtn(); openCapture(m, pre); }, 60);
    }, true);
}

/* ---------------- 采集弹窗 ---------------- */
async function openCapture(mesEl, presetText) {
    const info = mesInfo(mesEl);
    const text = (presetText || mesPlainText(mesEl)).trim();
    if (!text) { toast('这条消息没有文字', 'warning'); return; }
    try { window.getSelection()?.removeAllRanges(); } catch (e) { /* */ }
    const avP = toDataUrl(info.avatarSrc);
    const box = el(`
<div class="sz-root sz-modal-ov">
  <div class="sz-modal" role="dialog" aria-label="摘录">
    <div class="sz-modal-head"><b>摘录</b><button class="sz-icon-btn sm" data-x="close" aria-label="关闭">${ICON.close}</button></div>
    <div class="sz-cap-meta">
      <span class="sz-av sz-av-34">${avatarInner(null, info.charName)}</span>
      <div><b>${esc(info.charName)}</b><small>${esc(fmt(info.saidAt, 'cnt'))} · ${esc(bookTitle(info) || '当前聊天')}</small></div>
    </div>
    <label class="sz-lbl">摘录内容 <em>可修改</em></label>
    <textarea class="sz-ta sz-cap-text" rows="5"></textarea>
    <label class="sz-lbl">我的批注 <em>可选</em></label>
    <textarea class="sz-ta sz-cap-note" rows="2" placeholder="写点想法……"></textarea>
    <label class="sz-lbl">标签 <em>空格分隔，可选</em></label>
    <input class="sz-input sz-cap-tags" type="text" placeholder="如：名场面 告白">
    <div class="sz-cap-quick">
      <button class="sz-btn" data-x="gen">${ICON.spark}<span>生成评论</span></button>
      <button class="sz-btn" data-x="img">${ICON.img}<span>生成图片</span></button>
    </div>
    <div class="sz-modal-foot">
      <button class="sz-btn" data-x="close">取消</button>
      <button class="sz-btn sz-btn-primary" data-x="save">存入书摘本</button>
    </div>
  </div>
</div>`);
    box.querySelector('.sz-cap-text').value = text;
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('open'));
    avP.then(u => { info.avatar = u; if (u) box.querySelector('.sz-av').innerHTML = `<img src="${u}" alt="">`; });
    const close = () => { box.classList.remove('open'); setTimeout(() => box.remove(), 220); };
    const openedAt = Date.now();
    box.addEventListener('click', async e => {
        if (e.target === box) { if (Date.now() - openedAt > 450) close(); return; }
        const b = e.target.closest('[data-x]'); if (!b) return;
        if (b.dataset.x === 'close') close();
        if (['save', 'gen', 'img'].includes(b.dataset.x)) {
            const t = box.querySelector('.sz-cap-text').value.trim();
            if (!t) { toast('摘录内容不能为空', 'warning'); return; }
            box.querySelectorAll('[data-x]').forEach(x => x.disabled = true);
            const avatar = info.avatar !== undefined ? info.avatar : await avP;
            const ex = {
                id: uid(), text: t, note: box.querySelector('.sz-cap-note').value.trim(),
                tags: box.querySelector('.sz-cap-tags').value.split(/[\s,，#]+/).map(x => x.trim()).filter(Boolean).slice(0, 12),
                fav: false, charName: info.charName, charAvatar: avatar || '', isUser: info.isUser,
                chatId: info.chatId, chatName: info.chatName, mesId: info.mesId, saidAt: info.saidAt, savedAt: Date.now(), comments: {},
            };
            try {
                if (!CACHE) await loadAll(); await saveEx(ex); close();
                if (b.dataset.x === 'save') { toast('已存入书摘本', 'success'); if (sheet) renderList(); return; }
                await openDirect(ex.id, b.dataset.x);
            }
            catch (err) { box.querySelectorAll('[data-x]').forEach(x => x.disabled = false); toast('保存失败：' + (err.message || err), 'error'); }
        }
    });
}
function avatarInner(src, name) {
    if (src) return `<img src="${esc(src)}" alt="">`;
    const ch = Array.from(String(name || '?').trim())[0] || '?';
    return `<i style="${avColor(name)}">${esc(ch)}</i>`;
}
const AV_COL = [['#e9eef8', '#5b6f96'], ['#f4eaf0', '#94607a'], ['#e8f3ec', '#4f7f63'], ['#f5efe3', '#8a7347'], ['#ecebf6', '#67629a'], ['#e7f2f5', '#4d7d89'], ['#f3ece8', '#8a6655'], ['#eef0f2', '#66707c']];
function avColor(name) { const c = AV_COL[hash(String(name || '')) % AV_COL.length]; return `background:${c[0]};color:${c[1]}`; }

/* ---------------- AI 生成 ---------------- */
function errText(e) {
    if (e == null) return '未知错误';
    if (typeof e === 'string') return e;
    if (e instanceof Error) return e.message || String(e);
    try { const m = e.error?.message || e.message || (typeof e.error === 'string' ? e.error : ''); const j = JSON.stringify(e); return (m && !j.includes(m) ? m + ' ' : '') + j.slice(0, 400); } catch (x) { return String(e); }
}
const is429 = e => /(^|\D)429(\D|$)|too many requests|resource[ _-]?exhausted|rate[ _-]?limit/i.test(errText(e));
function unwrapCall(t) {
    t = t.replace(/<ctrl\d+>|<\/?(start|end)_function_(call|response)>|<\/?tool_(call|code)>/gi, '');
    let m = t.match(/^\s*(?:```\w*\s*)?(?:print\()?\s*(?:call\s*:\s*)?(?:default_api|functions?|tools?)\s*[:.]\s*[\w-]+\s*([({])\s*/i);
    if (!m) m = t.match(/^\s*call\s*:\s*[\w.:-]+\s*([({])\s*/i);
    if (!m) return t;
    let b = t.slice(m[0].length);
    const close = m[1] === '(' ? ')' : '}';
    b = b.replace(new RegExp('\\s*\\' + close + '\\s*\\)?\\s*(?:```)?\\s*$'), '');
    b = b.replace(/^["']?(?:response|text|content|output|reply|message|story)["']?\s*[:=]\s*/i, '');
    b = b.replace(/^["“'](.*)["”']$/s, '$1').replace(/\\n/g, '\n').replace(/\\"/g, '"');
    return b.trim();
}
function clean(t) { return unwrapCall(String(t || '').replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, '').replace(/^[\s\S]*?<\/(think|thinking|reasoning)>/i, '').replace(/<\/?(think|thinking|reasoning)>/gi, '').trim()).trim(); }
async function quietly(fn) {
    const t = window.toastr; let saved = null;
    if (t) { saved = { error: t.error, warning: t.warning }; t.error = function () { return null; }; t.warning = function () { return null; }; }
    try { return await fn(); } finally { if (t && saved) { t.error = saved.error; t.warning = saved.warning; } }
}
function structErr(m) { const e = new Error(m); e.struct = true; return e; }
const PROXY_SRC = ['claude', 'openai', 'mistralai', 'makersuite', 'vertexai', 'deepseek', 'xai', 'zai', 'moonshot'];
function ccPayload(system, user, maxTokens) {
    const c = ctx(); const o = c.chatCompletionSettings;
    if (!o || typeof o !== 'object' || !o.chat_completion_source) throw structErr('no chatCompletionSettings');
    if (c.mainApi && c.mainApi !== 'openai') throw structErr('mainApi ' + c.mainApi);
    const src = o.chat_completion_source;
    let model = '';
    try { if (typeof c.getChatCompletionModel === 'function') model = c.getChatCompletionModel(); } catch (e) { /* */ }
    if (!model) model = src === 'custom' ? o.custom_model : (o.openai_model || o.custom_model || '');
    const sub = t => { t = t || ''; try { return typeof c.substituteParams === 'function' ? c.substituteParams(t) : t; } catch (e) { return t; } };
    const t = Number(o.temp_openai);
    const d = {
        stream: true, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], model, chat_completion_source: src,
        max_tokens: maxTokens, temperature: Number.isFinite(t) ? Math.max(t, 0.8) : 1, custom_prompt_post_processing: o.custom_prompt_post_processing,
        char_name: charNameFallback(), user_name: userName(), include_reasoning: false,
    };
    if (src === 'custom') { d.custom_url = o.custom_url; d.custom_include_body = sub(o.custom_include_body); d.custom_exclude_body = sub(o.custom_exclude_body); d.custom_include_headers = sub(o.custom_include_headers); }
    if (o.reverse_proxy && PROXY_SRC.includes(src)) { d.reverse_proxy = o.reverse_proxy; d.proxy_password = o.proxy_password; }
    for (const k in d) if (d[k] === undefined) delete d[k];
    return d;
}
async function viaCCS(system, user, maxTokens, signal) {
    const c = ctx(); const CCS = c.ChatCompletionService;
    if (!CCS || typeof CCS.processRequest !== 'function') throw structErr('no ChatCompletionService');
    const data = ccPayload(system, user, maxTokens);
    const r = await CCS.processRequest(data, {}, true, signal);
    let text = '';
    if (typeof r === 'function') { for await (const ch of r()) { if (ch && typeof ch.text === 'string') text = ch.text; } }
    else text = r?.content ?? r?.text ?? (typeof r === 'string' ? r : '');
    return text;
}
async function viaRaw(system, user, maxTokens) {
    const c = ctx();
    if (typeof c.generateRaw === 'function') {
        return c.generateRaw.length === 0
            ? await c.generateRaw({ prompt: user, systemPrompt: system, responseLength: maxTokens })
            : await c.generateRaw(user, null, false, false, system, maxTokens);
    }
    if (typeof c.generateQuietPrompt === 'function') {
        const q = system + '\n\n' + user;
        return c.generateQuietPrompt.length === 0
            ? await c.generateQuietPrompt({ quietPrompt: q, responseLength: maxTokens, removeReasoning: true })
            : await c.generateQuietPrompt(q, false, false);
    }
    throw new Error('当前酒馆版本不支持后台生成');
}
const LAST = { method: '' };
async function llmOnce(system, user, maxTokens = 2200, signal) {
    let out = '';
    try { LAST.method = 'ChatCompletionService'; out = await quietly(() => viaCCS(system, user, maxTokens, signal)); }
    catch (e) {
        const structural = e?.struct || (e instanceof TypeError && /is not a function|undefined|null/i.test(e.message || ''));
        if (!structural) throw e;
        LAST.method = 'generateRaw'; out = await quietly(() => viaRaw(system, user, maxTokens));
    }
    if (out && typeof out === 'object') out = out.text || out.content || '';
    out = clean(out);
    if (!out) throw new Error('API 没有返回内容（请确认酒馆已连接 API）');
    return out;
}
async function llm(system, user, onStatus) {
    const waits = [5000, 12000, 25000];
    for (let n = 0; ; n++) {
        try { return await llmOnce(system, user); }
        catch (e) {
            if (is429(e) && S().retry429 && n < waits.length) {
                for (let s = waits[n] / 1000; s > 0; s--) { onStatus?.(`接口忙（429），${s} 秒后自动重试（第 ${n + 1}/${waits.length} 次）`); await sleep(1000); }
                continue;
            }
            throw e;
        }
    }
}
// 读者评论的口吻
const VOICE_PROMPT = {
    haitang: `平台：海棠文学城（海棠线上文学城）读者评论区。
风格：读者多是小姐妹，称作者“太太”，语气激动直白：啊啊啊啊、尖叫、磕到了、kswl、好香、太太我爱你、呜呜呜、哭死、这谁顶得住、xp被精准狙击、跪求加更、打卡、mua、按头；有人只写一两句短评，必须有 1 条带分析的“长评”（80-150字）；有些评论下有楼中楼（其他读者接话：“姐妹你也……”“+1”“握手”）。
昵称要像海棠读者，各不相同，如：今天也在等更新、夜猫子读者、嗑cp使我快乐、棠下吃瓜、小鱼干不够吃。`,
    jj: `平台：晋江文学城读者评论。
风格：常见“撒花”“按爪”“打卡”“留评”“作者大大加油”“灌溉营养液了”“投了霸王票”“二更呢”“码字辛苦了”“这章好甜”“沙发”“前排”；部分是分评（针对这一句话的评论，tag 写“分评”），其余是整章评论（tag 写“第{CH}章”）；必须有 1 条较认真的长评（100-180字，分析人物）；有些评论下有其他读者回复。
昵称像晋江网友：如 一只鸽子、专业催更二十年、今天也要好好吃饭、咸鱼不想翻身、玉米须，或数字ID如“读者_38817221”。`,
    x: `平台：推特（X）中文圈，这句话被当成角色本人发的帖子，下面是网友回复。
风格：回复短、口语化，大量 emoji（😭🫠🥹💀🙏✨），可夹英文和网络梗：“this is so him😭”“破防了”“我直接截图”“谁懂啊”“这句我要刻在墓碑上”“救命”“the way he said that…”；有人引用原句，有人@朋友“@xxx 快来看”；每个回复者有昵称 nick 和英文/拼音 handle（不带@，如 moonlit_qq、xiaomao_77）；少数回复下有楼中楼。
另外给出角色本人像真账号的 handle（charHandle，英文或拼音小写，可带下划线/数字）。`,
};
const INTENSITY = { calm: '整体比较克制温和，少用感叹号和尖叫，偏真诚细腻。', normal: '激动和平静的评论混合，像真实评论区。', wild: '整体非常上头：大量尖叫、刷屏式感叹、发疯文学、表情密集，但仍要有一条认真长评。' };
function chapterNo(ex) { return Number.isFinite(ex.mesId) ? Math.floor(ex.mesId / 2) + 1 : 1; }
function buildPrompt(ex, voice) {
    const s = S(); const n = clamp(Number(s.count) || 8, 3, 15);
    const authorLine = voice === 'x' ? '回复里可以有 1 条是帖主（角色本人）回复，author=true。' : (s.authorReply ? '可以有 0-1 条“作者回复”（作者本人，语气温柔调皮，如“谢谢宝贝～”“下章更甜（不是）”），放在某条评论的 replies 里，author=true。' : '不要出现作者回复。');
    const system = '你是中文网文/社交平台评论区模拟器。你只输出 JSON，不输出任何解释、前言或代码块标记。所有评论用简体中文（推特可夹英文）。';
    const user = `下面是故事里角色「${ex.charName}」说的一句话（出自《${bookTitle(ex)}》第${chapterNo(ex)}章）：
「${ex.text.slice(0, 1200)}」
${ex.note ? `摘录者的批注：${ex.note.slice(0, 200)}\n` : ''}
请模拟读者看到这句话后的评论区。
${VOICE_PROMPT[voice].replace(/\{CH\}/g, chapterNo(ex))}
强度：${INTENSITY[s.intensity] || INTENSITY.normal}
要求：共 ${n} 条顶层评论，内容要紧扣这句话和角色「${ex.charName}」，不要重复；其中 2-3 条带 1-3 条 replies（楼中楼）。${authorLine}
likes 为整数，热评高、普通评论低，差距自然。
只输出 JSON，格式：
{${voice === 'x' ? '"charHandle":"角色handle",' : ''}"comments":[{"nick":"昵称",${voice === 'x' ? '"handle":"英文handle",' : ''}"text":"评论内容",${voice === 'jj' ? '"tag":"分评 或 第' + chapterNo(ex) + '章",' : ''}"likes":12,"author":false,"replies":[{"nick":"昵称",${voice === 'x' ? '"handle":"handle",' : ''}"text":"回复内容","author":false}]}]}`;
    return { system, user };
}
function looseJson(t) {
    t = String(t).replace(/```(?:json)?/gi, '').trim();
    const i = t.search(/[[{]/); if (i < 0) return null;
    let s = t.slice(i);
    const tryP = x => { try { return JSON.parse(x); } catch (e) { return undefined; } };
    let j = tryP(s); if (j !== undefined) return j;
    const last = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
    s = s.slice(0, last + 1).replace(/,\s*([}\]])/g, '$1').replace(/[“”]/g, m => m === '“' ? '\\u201c' : '\\u201d');
    j = tryP(s); if (j !== undefined) return j;
    // 截断：补全括号
    let st = [], inS = false, esc2 = false; for (const ch of s) { if (inS) { if (esc2) esc2 = false; else if (ch === '\\') esc2 = true; else if (ch === '"') inS = false; continue; } if (ch === '"') inS = true; else if (ch === '{' || ch === '[') st.push(ch); else if (ch === '}' || ch === ']') st.pop(); }
    const cut = s.replace(/,\s*\{[^{}]*$/, '');
    return tryP(cut + st.reverse().map(c => c === '{' ? '}' : ']').join('')) ?? null;
}
function normComment(c, i) {
    if (!c || typeof c !== 'object') return null;
    const text = String(c.text ?? c.content ?? c.comment ?? '').trim(); if (!text) return null;
    return {
        nick: String(c.nick ?? c.name ?? c.nickname ?? ('读者' + (i + 1))).trim().slice(0, 24), handle: String(c.handle ?? '').replace(/^@/, '').trim().slice(0, 24),
        text: text.slice(0, 600), likes: Math.max(0, Math.round(Number(c.likes ?? c.like ?? 0) || 0)), author: !!(c.author || c.isAuthor),
        tag: String(c.tag ?? '').trim().slice(0, 12),
        replies: (Array.isArray(c.replies) ? c.replies : []).map((r, k) => normComment({ ...r, replies: [] }, k)).filter(Boolean).slice(0, 5),
    };
}
function parseComments(raw) {
    const j = looseJson(raw);
    let arr = null, handle = '';
    if (Array.isArray(j)) arr = j; else if (j && typeof j === 'object') { arr = j.comments || j.data || j.list; handle = j.charHandle || j.handle || ''; }
    let list = Array.isArray(arr) ? arr.map(normComment).filter(Boolean) : [];
    if (!list.length) {
        // 兜底：一行一条「昵称：内容」
        list = String(raw).split('\n').map(l => l.replace(/^\s*[-*\d.、]+\s*/, '').match(/^(.{1,16}?)[：:]\s*(.{2,})$/)).filter(Boolean).map((m, i) => normComment({ nick: m[1], text: m[2] }, i)).filter(Boolean);
    }
    return { list, charHandle: String(handle).replace(/^@/, '').trim() };
}
const BUSY = new Map(); // ex.id+voice -> status text
async function generateComments(ex, voice, onStatus) {
    const key = ex.id + ':' + voice; if (BUSY.has(key)) return;
    BUSY.set(key, '正在生成评论…'); onStatus?.();
    try {
        const { system, user } = buildPrompt(ex, voice);
        const raw = await llm(system, user, t => { BUSY.set(key, t); onStatus?.(); });
        const { list, charHandle } = parseComments(raw);
        if (!list.length) throw new Error('没解析出评论，点「重新生成」再试一次');
        const fresh = CACHE.find(x => x.id === ex.id) || ex;
        fresh.comments = fresh.comments || {};
        fresh.comments[voice] = { list, at: Date.now(), charHandle };
        await saveEx(fresh);
        toast(`已生成 ${list.length} 条${VOICES[voice]}评论`, 'success');
    } catch (e) {
        console.warn('[书摘] 生成失败', e);
        toast((is429(e) ? '接口太忙（429），稍后再试' : '生成失败：' + errText(e).slice(0, 80)), 'error');
    } finally { BUSY.delete(key); onStatus?.(); }
}

/* ---------------- 卡片渲染（预览与导出同一份 HTML + CSS） ---------------- */
function paras(t) { return String(t).split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join(''); }
function cAv(name, src, cls) { return `<span class="${cls}">${src ? `<img src="${esc(src)}" alt="">` : `<i style="${avColor(name)}">${esc(Array.from(String(name || '?'))[0] || '?')}</i>`}</span>`; }
function commentsOf(ex, voice) { return (voice && ex.comments?.[voice]?.list) || []; }
function asciiHandle(name, seed) {
    const a = String(name || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    return a.length >= 3 ? a.slice(0, 15) : 'u' + (hash(seed + name) % 900000 + 100000);
}
const SVG = {
    xReply: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M1.75 10c0-4.42 3.58-8 8-8h4.37c4.48 0 8.13 3.64 8.13 8.13 0 2.96-1.6 5.68-4.2 7.1L10 21.73v-3.73H9.75c-4.42 0-8-3.58-8-8zm8-6c-3.32 0-6 2.69-6 6s2.68 6 6 6H12v2.36l4.95-2.88c1.96-1.07 3.3-3.13 3.3-5.35 0-3.38-2.75-6.13-6.13-6.13z"/></svg>',
    xRt: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4.5 3.88l4.43 4.14-1.36 1.46L5.5 7.55V16c0 1.1.9 2 2 2H13v2H7.5c-2.21 0-4-1.79-4-4V7.55L1.43 9.48.07 8.02 4.5 3.88zM16.5 6H11V4h5.5c2.21 0 4 1.79 4 4v8.45l2.07-1.93 1.36 1.46-4.43 4.14-4.43-4.14 1.36-1.46 2.07 1.93V8c0-1.1-.9-2-2-2z"/></svg>',
    xLike: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.7 5.5c-1.11-.03-2.39.49-3.88 2.16L12 8.6l-.82-.94C9.69 5.99 8.41 5.47 7.3 5.5c-1.13.03-2.12.6-2.8 1.39-1.36 1.6-1.41 4.27.74 6.62 1.7 1.87 4.29 4.11 6.76 5.73 2.47-1.62 5.06-3.86 6.76-5.73 2.15-2.35 2.1-5.02.74-6.62-.68-.79-1.67-1.36-2.8-1.39zm4.25 8.44c-1.86 2.04-4.68 4.47-7.4 6.21l-.55.35-.55-.35c-2.72-1.74-5.54-4.17-7.4-6.21-2.68-2.93-2.81-6.65-.79-9.02C5.2 3.84 6.6 3.04 8.24 3c1.42-.04 2.76.52 3.76 1.42C13 3.52 14.34 2.96 15.76 3c1.64.04 3.04.84 3.98 1.92 2.02 2.37 1.89 6.09-.79 9.02z"/></svg>',
    xView: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z"/></svg>',
    xMark: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4.5C4 3.12 5.12 2 6.5 2h11C18.88 2 20 3.12 20 4.5v18.44l-8-5.71-8 5.71V4.5zM6.5 4c-.28 0-.5.22-.5.5v14.56l6-4.29 6 4.29V4.5c0-.28-.22-.5-.5-.5h-11z"/></svg>',
    xShare: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.59l5.7 5.7-1.41 1.42L13 6.41V16h-2V6.41l-3.3 3.3-1.41-1.42L12 2.59zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z"/></svg>',
    xVer: '<svg viewBox="0 0 22 22"><path fill="#1d9bf0" d="M20.4 11c0-1.4-.8-2.6-1.9-3.2.4-1.2.1-2.6-.8-3.5-.9-.9-2.3-1.2-3.5-.8C13.6 2.4 12.4 1.6 11 1.6S8.4 2.4 7.8 3.5c-1.2-.4-2.6-.1-3.5.8-.9.9-1.2 2.3-.8 3.5C2.4 8.4 1.6 9.6 1.6 11s.8 2.6 1.9 3.2c-.4 1.2-.1 2.6.8 3.5.9.9 2.3 1.2 3.5.8.6 1.1 1.8 1.9 3.2 1.9s2.6-.8 3.2-1.9c1.2.4 2.6.1 3.5-.8.9-.9 1.2-2.3.8-3.5 1.1-.6 1.9-1.8 1.9-3.2z"/><path fill="#fff" d="M9.6 14.9l-3.4-3.4 1.3-1.3 2.1 2.1 4.9-5.2 1.3 1.2z"/></svg>',
    nBack: '<svg viewBox="0 0 12 20"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M10 2L2 10l8 8"/></svg>',
    nShare: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>',
    nMore: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="7.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="16.5" cy="12" r="1.4" fill="currentColor"/></svg>',
    nList: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="6.5" r="2"/><circle cx="5" cy="12.5" r="2"/><circle cx="5" cy="18.5" r="2"/><path d="M10 6.5h10M10 12.5h10M10 18.5h10"/></g></svg>',
    nCam: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H7l1.5-2.5h7L17 7h2.5A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><circle cx="12" cy="13.2" r="3.6"/></g></svg>',
    nPen: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8.5 15.5l1-3 5-5 2 2-5 5z"/></g></svg>',
    nNew: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 13v6.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 19.5v-13A1.5 1.5 0 0 1 4.5 5H11"/><path d="M10 14l1-3.5L19.5 2 22 4.5l-8.5 8.5z"/></g></svg>',
    heart: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>',
};
function renderCard(ex, tplId, opt = {}) {
    const s = S(); const t = tplOf(tplId); const r = rng(ex.id + t.id);
    const note = s.showNote && ex.note ? ex.note : '';
    const book = bookTitle(ex); const ch = chapterNo(ex);
    const cms = commentsOf(ex, t.voice);
    const empty = opt.preview && !cms.length && t.voice ? `<div class="szc-empty">还没有评论 · 点上方「生成评论」</div>` : '';
    let body = '';
    if (t.id === 'haitang') {
        let mins = 3;
        const cm = cms.map((c, i) => {
            mins += 2 + r() * 50;
            const rep = c.replies.length ? `<div class="ht-rs">${c.replies.map(x => `<div class="ht-r${x.author ? ' au' : ''}"><b>${esc(x.nick)}</b>${x.author ? '<em>作者</em>' : ''}：${esc(x.text)}</div>`).join('')}</div>` : '';
            return `<div class="ht-c">${cAv(c.nick, '', 'ht-av')}<div class="ht-cb"><div class="ht-cn"><b>${esc(c.nick)}</b>${c.author ? '<em>作者</em>' : ''}${i < 2 && c.likes > 0 ? '<span class="ht-hot">热评</span>' : ''}<span class="ht-fl">${i + 1}楼</span></div><div class="ht-ct">${esc(c.text)}</div>${rep}<div class="ht-cf"><span>${fmt(ex.saidAt + mins * 60e3, 'md')}</span><span class="ht-like">${SVG.heart}${c.likes}</span><span>回复</span></div></div></div>`;
        }).join('');
        body = `<div class="szc szc-ht">
<div class="ht-top"><span class="ht-logo">海棠</span><span class="ht-crumb">${esc(book)} · 第${ch}章</span></div>
<div class="ht-page">
<div class="ht-chap">第${ch}章</div>
<div class="ht-who">${cAv(ex.charName, ex.charAvatar, 'ht-av ht-av-s')}<span>${esc(ex.charName)}</span><small>${fmt(ex.saidAt, 'cnt')}</small></div>
<div class="ht-text">${paras(ex.text)}</div>
${note ? `<div class="ht-note"><b>批注</b>${esc(note)}</div>` : ''}
<div class="ht-src">—— 摘自《${esc(book)}》</div>
</div>
<div class="ht-cmh"><b>评论区</b><span>${cms.length ? cms.length + cms.reduce((a, c) => a + c.replies.length, 0) : 0} 条</span><span class="ht-tab"><i class="on">最热</i><i>最新</i></span></div>
<div class="ht-cms">${cm}${empty}</div>
<div class="ht-foot">海棠书摘 · ${fmt(ex.savedAt, 'dot')}</div>
</div>`;
    } else if (t.id === 'jjwxc') {
        let secs = 60;
        const cm = cms.map((c, i) => {
            secs += 40 + r() * 1800;
            const tag = c.tag || (r() < .3 ? '分评' : `第${ch}章`);
            const rep = c.replies.map(x => x.author
                ? `<div class="jj-au"><b>[作者回复]</b> ${esc(x.text)}</div>`
                : `<div class="jj-rp"><b>${esc(x.nick)}</b> 回复：${esc(x.text)}</div>`).join('');
            return `<div class="jj-c"><div class="jj-cm"><span class="jj-no">№${i + 1}</span> 网友：<b>${esc(c.nick)}</b><span class="jj-sc">打分：2</span></div>
<div class="jj-ct">${tag === '分评' ? `<span class="jj-tg fen">分评</span>` : ''}${esc(c.text)}</div>${rep}
<div class="jj-cf"><span>发表时间：${fmt(ex.saidAt + secs * 1000, 'full')}</span><span>所评章节：${tag === '分评' ? ch : (String(tag).match(/\d+/)?.[0] || ch)}</span></div></div>`;
        }).join('');
        body = `<div class="szc szc-jj">
<div class="jj-top"><span class="jj-logo">晋江文学城</span><span class="jj-url">www.jjwxc.net</span></div>
<div class="jj-nav">首页 &gt; ${esc(book)} &gt; 第${ch}章</div>
<div class="jj-page">
<div class="jj-book">《${esc(book)}》</div>
<div class="jj-chap">第${ch}章</div>
<div class="jj-info">作者：${esc(ex.charName)}　　发表时间：${fmt(ex.saidAt, 'full')}</div>
<div class="jj-text">${paras(ex.text)}</div>
<div class="jj-say"><div class="jj-say-h">作者有话要说：</div>${note ? esc(note) : '感谢在期间为我投出霸王票或灌溉营养液的小天使哦~<br>感谢投出地雷的小天使：一只鸽子 1个；'}</div>
<div class="jj-btns"><span>&lt; 上一章</span><span>目录</span><span>下一章 &gt;</span></div>
</div>
<div class="jj-cmh"><b>读者评论</b><span>（本章共 ${cms.length} 条）</span><span class="jj-pin">[霸王票] [营养液]</span></div>
<div class="jj-cms">${cm}${empty}</div>
<div class="jj-foot">晋江文学城 · 书摘 ${fmt(ex.savedAt, 'dot')}</div>
</div>`;
    } else if (t.id === 'x') {
        const ch2 = ex.comments?.x?.charHandle || asciiHandle(ex.charName, ex.id);
        const sumL = cms.reduce((a, c) => a + c.likes, 0);
        const likes = Math.max(sumL * (3 + r() * 4), 800 + r() * 4000), rts = likes * (.12 + r() * .15), quotes = rts * (.08 + r() * .1), marks = likes * (.05 + r() * .08), views = likes * (18 + r() * 20);
        let mins = 2;
        const rep = (c, isTop) => {
            mins += 1 + r() * 40;
            const h = c.handle || asciiHandle(c.nick, ex.id + c.nick);
            const isChar = c.author;
            const nm = isChar ? ex.charName : c.nick; const hh = isChar ? ch2 : h;
            const lk = c.likes || Math.round(r() * 40);
            return `<div class="x-rp${isTop ? '' : ' sub'}">${cAv(nm, isChar ? ex.charAvatar : '', 'x-av x-av-r')}<div class="x-rb"><div class="x-rh"><b>${esc(nm)}</b>${isChar ? SVG.xVer : ''}<span>@${esc(hh)} · ${relTime(mins)}</span></div><div class="x-to">回复 <span>@${esc(isTop ? ch2 : (c._to || ch2))}</span></div><div class="x-rt">${esc(c.text)}</div>
<div class="x-ra"><span>${SVG.xReply}${isTop && c.replies?.length ? c.replies.length : ''}</span><span>${SVG.xRt}${lk > 30 ? kNum(lk / 8) : ''}</span><span>${SVG.xLike}${lk ? kNum(lk) : ''}</span><span>${SVG.xView}${kNum(lk * 23 + 40)}</span></div></div></div>`;
        };
        const cm = cms.map(c => {
            const h = c.handle || asciiHandle(c.nick, ex.id + c.nick);
            return `<div class="x-th">${rep(c, true)}${(c.replies || []).map(x => rep({ ...x, _to: h }, false)).join('')}</div>`;
        }).join('');
        body = `<div class="szc szc-x">
<div class="x-top"><span class="x-back">${SVG.nBack}</span><b>帖子</b></div>
<div class="x-post">
<div class="x-head">${cAv(ex.charName, ex.charAvatar, 'x-av')}<div class="x-id"><div><b>${esc(ex.charName)}</b>${SVG.xVer}</div><span>@${esc(ch2)}</span></div><span class="x-more">···</span></div>
<div class="x-text">${paras(ex.text)}</div>
<div class="x-time">${fmt(ex.saidAt, 'x')} · <b>${kNum(views)}</b> 查看</div>
<div class="x-stats"><span><b>${kNum(rts)}</b> 转帖</span><span><b>${kNum(quotes)}</b> 引用</span><span><b>${kNum(likes)}</b> 喜欢</span><span><b>${kNum(marks)}</b> 书签</span></div>
<div class="x-acts">${SVG.xReply}${SVG.xRt}${SVG.xLike}${SVG.xMark}${SVG.xShare}</div>
</div>
${note ? `<div class="x-note"><b>批注</b>${esc(note)}</div>` : ''}
<div class="x-cms">${cm}${empty}</div>
</div>`;
    } else if (t.id === 'notes') {
        const tags = (ex.tags || []).map(x => `<span>#${esc(x)}</span>`).join(' ');
        body = `<div class="szc szc-nt">
<div class="nt-bar"><span class="nt-back">${SVG.nBack}<span>备忘录</span></span><span class="nt-ic">${SVG.nShare}${SVG.nMore}</span></div>
<div class="nt-date">${fmt(ex.saidAt, 'cnt')}</div>
<div class="nt-page">
<div class="nt-title">${esc(ex.charName)}说</div>
<div class="nt-body">${paras(ex.text)}</div>
${note ? `<div class="nt-body nt-mine"><p>${esc(note)}</p></div>` : ''}
${tags ? `<div class="nt-tags">${tags}</div>` : ''}
<div class="nt-src">—— 《${esc(book)}》</div>
</div>
<div class="nt-tool">${SVG.nList}${SVG.nCam}${SVG.nPen}${SVG.nNew}</div>
</div>`;
    } else {
        const pg = 12 + (hash(ex.id) % 280);
        body = `<div class="szc szc-bk">
<div class="bk-run"><span>${esc(book)}</span></div>
<div class="bk-text">${paras(ex.text)}</div>
${note ? `<div class="bk-note">${esc(note)}</div>` : ''}
<div class="bk-src">—— ${esc(ex.charName)}　${fmt(ex.saidAt, 'cn')}</div>
<div class="bk-pg">${pg}</div>
</div>`;
    }
    return body;
}

/* 卡片样式：预览注入到页面，导出时原样嵌进 SVG */
const CARD_CSS = `
.szc{width:${CARD_W}px;box-sizing:border-box;position:relative;overflow:hidden;font-size:15px;line-height:1.6;color:#1f2329;text-align:left;
 font-family:var(--szf,-apple-system,"SF Pro Text","PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif),"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji";
 -webkit-font-smoothing:antialiased;word-break:break-word;overflow-wrap:anywhere;letter-spacing:0;text-transform:none;text-shadow:none;}
.szc *{box-sizing:border-box;margin:0;padding:0;border:0;font:inherit;color:inherit;line-height:inherit;text-shadow:none;letter-spacing:inherit;}
.szc svg{display:inline-block;flex:none;}
.szc p{margin:0;}
.szc img{display:block;width:100%;height:100%;object-fit:cover;max-width:none;}
.szc .szc-empty{padding:18px 0 22px;text-align:center;font-size:12.5px;color:#a2a7b0;}
/* 海棠 */
.szc-ht{background:#fff;}
.szc-ht .ht-top{display:flex;align-items:center;gap:8px;padding:12px 18px;background:linear-gradient(180deg,#fdf7f8,#f8f1f3);border-bottom:1px solid #f0e3e7;}
.szc-ht .ht-logo{font-size:13px;font-weight:700;color:#fff;background:#d59aad;border-radius:5px;padding:1px 7px;letter-spacing:1px;}
.szc-ht .ht-crumb{font-size:12px;color:#9a8a90;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-ht .ht-page{padding:20px 22px 18px;background:#fff;}
.szc-ht .ht-chap{font-size:19px;font-weight:700;text-align:center;color:#2a2326;letter-spacing:2px;}
.szc-ht .ht-who{display:flex;align-items:center;justify-content:center;gap:6px;margin:8px 0 16px;font-size:12px;color:#a0959a;}
.szc-ht .ht-who span{color:#7d6a72;font-weight:600;}
.szc-ht .ht-av{width:36px;height:36px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-ht .ht-av i{display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-style:normal;font-size:15px;font-weight:600;}
.szc-ht .ht-av-s{width:20px;height:20px;}
.szc-ht .ht-av-s i{font-size:10px;}
.szc-ht .ht-text{font-size:16px;line-height:1.95;color:#2c2629;}
.szc-ht .ht-text p{text-indent:2em;margin-bottom:6px;}
.szc-ht .ht-note{margin-top:12px;padding:9px 12px;border-radius:8px;background:#fbf5f7;font-size:13px;color:#7b6870;line-height:1.6;}
.szc-ht .ht-note b{color:#c58399;margin-right:6px;font-weight:700;}
.szc-ht .ht-src{margin-top:12px;text-align:right;font-size:12.5px;color:#a7999f;}
.szc-ht .ht-cmh{display:flex;align-items:center;gap:6px;padding:12px 18px;border-top:8px solid #f6f3f4;border-bottom:1px solid #f2eced;}
.szc-ht .ht-cmh b{font-size:15px;font-weight:700;}
.szc-ht .ht-cmh>span{font-size:12px;color:#a2989c;}
.szc-ht .ht-tab{margin-left:auto;display:flex;gap:10px;font-size:12px;}
.szc-ht .ht-tab i{font-style:normal;color:#b0a6aa;}
.szc-ht .ht-tab i.on{color:#c27c93;font-weight:700;}
.szc-ht .ht-cms{padding:0 18px;}
.szc-ht .ht-c{display:flex;gap:10px;padding:13px 0;border-bottom:1px solid #f3eef0;}
.szc-ht .ht-c:last-child{border-bottom:0;}
.szc-ht .ht-cb{flex:1;min-width:0;}
.szc-ht .ht-cn{display:flex;align-items:center;gap:5px;font-size:13px;line-height:1.4;}
.szc-ht .ht-cn b{color:#8a7480;font-weight:600;}
.szc-ht em{font-style:normal;font-size:10px;line-height:1;padding:2px 4px;border-radius:3px;background:#f6e3ea;color:#c27c93;font-weight:600;margin-left:2px;}
.szc-ht .ht-hot{font-size:10px;line-height:1;padding:2px 4px;border-radius:3px;border:1px solid #efc6d3;color:#cf8aa1;}
.szc-ht .ht-fl{margin-left:auto;font-size:11px;color:#b9b0b4;}
.szc-ht .ht-ct{font-size:14.5px;line-height:1.65;margin-top:4px;color:#2a2528;}
.szc-ht .ht-rs{margin-top:8px;background:#f8f6f7;border-radius:6px;padding:7px 10px;}
.szc-ht .ht-r{font-size:13px;line-height:1.6;color:#4d4549;padding:2px 0;}
.szc-ht .ht-r b{color:#8a7480;font-weight:600;}
.szc-ht .ht-r.au b{color:#c27c93;}
.szc-ht .ht-cf{display:flex;gap:16px;margin-top:7px;font-size:11.5px;color:#b3aaae;align-items:center;}
.szc-ht .ht-like{display:flex;align-items:center;gap:3px;margin-left:auto;}
.szc-ht .ht-like svg{width:13px;height:13px;}
.szc-ht .ht-foot{text-align:center;font-size:11px;color:#c3b8bc;padding:12px 0 16px;letter-spacing:1px;background:#faf8f9;border-top:1px solid #f2eced;}
/* 晋江 */
.szc-jj{background:#fff;font-family:var(--szf,"PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-jj .jj-top{display:flex;align-items:baseline;gap:8px;padding:11px 16px;background:linear-gradient(180deg,#f4faef,#e9f4e1);border-bottom:2px solid #8cc46b;}
.szc-jj .jj-logo{font-size:17px;font-weight:700;color:#3d8b2a;letter-spacing:1px;}
.szc-jj .jj-url{font-size:11px;color:#8aa97a;}
.szc-jj .jj-nav{font-size:11.5px;color:#7a8a72;padding:7px 16px;background:#fafcf8;border-bottom:1px dashed #dde9d4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-jj .jj-page{padding:16px 18px 14px;}
.szc-jj .jj-book{text-align:center;font-size:13px;color:#7c8b74;}
.szc-jj .jj-chap{text-align:center;font-size:20px;font-weight:700;color:#2d3a28;margin-top:4px;}
.szc-jj .jj-info{text-align:center;font-size:11px;color:#9aa593;margin:6px 0 14px;padding-bottom:10px;border-bottom:1px solid #edf3e8;}
.szc-jj .jj-text{font-size:16px;line-height:2;color:#2a2f27;}
.szc-jj .jj-text p{text-indent:2em;margin-bottom:4px;}
.szc-jj .jj-say{margin-top:16px;padding:10px 12px;border:1px dashed #9ccc84;background:#f6fbf2;border-radius:4px;font-size:13px;color:#3f8a2d;line-height:1.7;}
.szc-jj .jj-say-h{font-weight:700;margin-bottom:3px;}
.szc-jj .jj-btns{display:flex;justify-content:space-between;margin-top:14px;font-size:12.5px;color:#4b8f38;}
.szc-jj .jj-btns span{padding:4px 12px;border:1px solid #cfe5c3;border-radius:3px;background:#fbfdf9;}
.szc-jj .jj-cmh{display:flex;align-items:baseline;gap:4px;padding:10px 16px;background:#eef6e8;border-top:1px solid #d6e9ca;border-bottom:1px solid #d6e9ca;}
.szc-jj .jj-cmh b{font-size:14.5px;color:#336f24;font-weight:700;}
.szc-jj .jj-cmh>span{font-size:11.5px;color:#7c9670;}
.szc-jj .jj-pin{margin-left:auto;color:#5b9a45 !important;}
.szc-jj .jj-cms{padding:0 16px;}
.szc-jj .jj-c{padding:11px 0;border-bottom:1px dashed #dfe9d8;}
.szc-jj .jj-c:last-child{border-bottom:0;}
.szc-jj .jj-cm{font-size:12px;color:#7d8777;display:flex;align-items:baseline;gap:2px;flex-wrap:wrap;}
.szc-jj .jj-no{color:#5c9c47;font-weight:700;margin-right:4px;}
.szc-jj .jj-cm b{color:#2f6fae;font-weight:600;}
.szc-jj .jj-sc{margin-left:auto;color:#a1aa9b;}
.szc-jj .jj-ct{font-size:14.5px;line-height:1.7;color:#262b24;margin-top:5px;}
.szc-jj .jj-tg{display:inline-block;font-size:10.5px;line-height:1;padding:3px 5px;border-radius:3px;margin-right:6px;vertical-align:2px;}
.szc-jj .jj-tg.fen{background:#e6f3dd;color:#4a8f34;border:1px solid #c7e2b6;}
.szc-jj .jj-au{margin-top:7px;padding:7px 10px;background:#f4faef;border-left:3px solid #8cc46b;font-size:13px;line-height:1.6;color:#3a7a2a;}
.szc-jj .jj-au b{font-weight:700;}
.szc-jj .jj-rp{margin-top:6px;padding:6px 10px;background:#f7f8f6;font-size:13px;line-height:1.6;color:#4d5349;}
.szc-jj .jj-rp b{color:#2f6fae;font-weight:600;}
.szc-jj .jj-cf{display:flex;justify-content:space-between;gap:8px;margin-top:6px;font-size:10.5px;color:#a5ad9f;}
.szc-jj .jj-foot{text-align:center;font-size:11px;color:#9db58f;padding:11px 0 14px;background:#f7fbf4;border-top:1px solid #e2eedb;}
/* X */
.szc-x{background:#fff;color:#0f1419;font-family:var(--szf,-apple-system,"SF Pro Text","Segoe UI",Roboto,"PingFang SC","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-x .x-top{display:flex;align-items:center;gap:26px;padding:10px 16px;font-size:17px;}
.szc-x .x-top b{font-weight:700;}
.szc-x .x-back{width:20px;height:20px;display:flex;align-items:center;justify-content:center;}
.szc-x .x-back svg{width:10px;height:17px;}
.szc-x .x-post{padding:4px 16px 0;border-bottom:1px solid #eff3f4;}
.szc-x .x-head{display:flex;align-items:center;gap:10px;}
.szc-x .x-av{width:42px;height:42px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-x .x-av i{display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-style:normal;font-size:17px;font-weight:600;}
.szc-x .x-av-r{width:36px;height:36px;}
.szc-x .x-av-r i{font-size:14px;}
.szc-x .x-id{flex:1;min-width:0;line-height:1.3;}
.szc-x .x-id div{display:flex;align-items:center;gap:3px;font-size:15px;}
.szc-x .x-id b{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-x svg{width:16px;height:16px;}
.szc-x .x-id span{font-size:14px;color:#536471;}
.szc-x .x-more{color:#536471;font-weight:700;letter-spacing:1px;align-self:flex-start;}
.szc-x .x-text{font-size:17px;line-height:1.5;margin-top:12px;}
.szc-x .x-text p+p{margin-top:8px;}
.szc-x .x-time{font-size:14px;color:#536471;margin:14px 0 12px;}
.szc-x .x-time b{color:#0f1419;font-weight:700;}
.szc-x .x-stats{display:flex;flex-wrap:wrap;gap:4px 16px;padding:11px 0;border-top:1px solid #eff3f4;font-size:14px;color:#536471;}
.szc-x .x-stats b{color:#0f1419;font-weight:700;}
.szc-x .x-acts{display:flex;justify-content:space-between;padding:10px 6px;border-top:1px solid #eff3f4;color:#536471;}
.szc-x .x-acts svg{width:21px;height:21px;}
.szc-x .x-note{margin:10px 16px 0;padding:9px 12px;border-radius:12px;border:1px solid #e3e9ec;background:#f7f9f9;font-size:13.5px;color:#3c4a54;}
.szc-x .x-note b{color:#1d9bf0;margin-right:6px;font-weight:700;}
.szc-x .x-th{border-bottom:1px solid #eff3f4;padding:2px 0;}
.szc-x .x-th:last-child{border-bottom:0;}
.szc-x .x-rp{display:flex;gap:10px;padding:10px 16px;}
.szc-x .x-rp.sub{position:relative;}
.szc-x .x-rp.sub::before{content:"";position:absolute;left:33px;top:-6px;height:14px;width:2px;background:#cfd9de;}
.szc-x .x-rb{flex:1;min-width:0;}
.szc-x .x-rh{display:flex;align-items:center;gap:3px;font-size:14.5px;line-height:1.3;}
.szc-x .x-rh b{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;}
.szc-x .x-rh span{color:#536471;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;margin-left:2px;}
.szc-x .x-to{font-size:13.5px;color:#536471;margin-top:1px;}
.szc-x .x-to span{color:#1d9bf0;}
.szc-x .x-rt{font-size:15px;line-height:1.45;margin-top:2px;}
.szc-x .x-ra{display:flex;justify-content:space-between;margin-top:8px;padding-right:18px;color:#536471;font-size:12.5px;}
.szc-x .x-ra span{display:flex;align-items:center;gap:4px;min-width:40px;}
.szc-x .x-ra svg{width:16px;height:16px;}
.szc-x .x-cms{padding-bottom:6px;}
/* iPhone 备忘录 */
.szc-nt{background:#fff;color:#1c1c1e;font-family:var(--szf,-apple-system,"SF Pro Text","SF Pro Display","PingFang SC","Helvetica Neue","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-nt .nt-bar{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 6px 8px;color:#e1a500;}
.szc-nt .nt-back{display:flex;align-items:center;gap:5px;font-size:17px;}
.szc-nt .nt-back svg{width:12px;height:20px;}
.szc-nt .nt-ic{display:flex;gap:18px;}
.szc-nt .nt-ic svg{width:23px;height:23px;}
.szc-nt .nt-date{text-align:center;font-size:12.5px;color:#8e8e93;padding:4px 0 6px;}
.szc-nt .nt-page{padding:4px 20px 26px;min-height:300px;}
.szc-nt .nt-title{font-size:26px;font-weight:700;line-height:1.25;margin-bottom:10px;letter-spacing:.2px;}
.szc-nt .nt-body{font-size:17px;line-height:1.5;}
.szc-nt .nt-body p{margin-bottom:9px;}
.szc-nt .nt-mine{margin-top:16px;color:#3a3a3c;}
.szc-nt .nt-tags{margin-top:10px;font-size:16px;color:#e1a500;display:flex;flex-wrap:wrap;gap:4px 10px;}
.szc-nt .nt-src{margin-top:18px;font-size:15px;color:#8e8e93;}
.szc-nt .nt-tool{display:flex;justify-content:space-between;padding:12px 26px 16px;color:#e1a500;border-top:.5px solid #e5e5ea;background:#fbfbfb;}
.szc-nt .nt-tool svg{width:24px;height:24px;}
/* 纸质书页 */
.szc-bk{background:#fbf8f1;color:#2e2a24;padding:30px 30px 22px;font-family:var(--szf,"Songti SC","STSong","Noto Serif SC","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif),"Apple Color Emoji","Noto Color Emoji";
 background-image:linear-gradient(90deg,rgba(0,0,0,.035),rgba(0,0,0,0) 14px);}
.szc-bk .bk-run{text-align:center;font-size:11px;color:#a39a8a;letter-spacing:3px;margin-bottom:28px;position:relative;}
.szc-bk .bk-run span{background:#fbf8f1;padding:0 10px;position:relative;}
.szc-bk .bk-run::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:1px solid #e3dccd;}
.szc-bk .bk-text{font-size:17px;line-height:2.05;text-align:justify;}
.szc-bk .bk-text p{text-indent:2em;}
.szc-bk .bk-note{margin-top:18px;padding-left:12px;border-left:2px solid #d9cfbb;font-size:13px;line-height:1.8;color:#7d7363;}
.szc-bk .bk-src{margin-top:22px;text-align:right;font-size:13.5px;color:#7d7363;letter-spacing:1px;}
.szc-bk .bk-pg{margin-top:30px;text-align:center;font-size:12px;color:#a39a8a;letter-spacing:2px;}
`;
function injectCardCss() {
    if (document.getElementById('sz-card-css')) return;
    const st = document.createElement('style'); st.id = 'sz-card-css'; st.textContent = CARD_CSS; document.head.appendChild(st);
}
function globalFont() {
    try { return getComputedStyle(document.documentElement).getPropertyValue('--gf-family').trim(); } catch (e) { return ''; }
}
function cardFontStyle() { const f = S().followFont ? globalFont() : ''; return f ? `--szf:${f};` : ''; }

/* ---------------- PNG 导出（SVG foreignObject → canvas，无外部库） ---------------- */
function famNames(stack) { return String(stack).split(',').map(x => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean); }
async function fontFaceCss(stack) {
    const want = new Set(famNames(stack).map(x => x.toLowerCase())); if (!want.size) return '';
    const rules = [];
    const walk = list => { for (const r of list) { try { if (r.type === 5 /* FONT_FACE */) { const f = r.style.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, '').toLowerCase(); if (want.has(f)) rules.push(r.cssText); } else if (r.cssRules) walk(r.cssRules); } catch (e) { /* */ } } };
    for (const sh of Array.from(document.styleSheets)) {
        let list = null; try { list = sh.cssRules; } catch (e) { list = null; }
        if (list) walk(list);
        else if (sh.href && /font/i.test(sh.href) && !/awesome|icon/i.test(sh.href)) { // 跨域字体样式表（如 Google Fonts），直接拉文本
            try { const txt = await (await fetch(sh.href)).text(); (txt.match(/@font-face\s*{[^}]*}/g) || []).forEach(b => { const m = b.match(/font-family:\s*['"]?([^;'"]+)/); if (m && want.has(m[1].trim().toLowerCase())) rules.push(b.replace(/url\((['"]?)(?!data:|https?:|blob:)([^'")]+)\1\)/g, (a, q, u) => `url("${new URL(u, sh.href).href}")`)); }); } catch (e) { /* */ }
        }
    }
    let total = 0; const out = [];
    for (let css of rules.slice(0, 60)) {
        const urls = [...css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(m => m[2]).filter(u => !u.startsWith('data:'));
        for (const u of urls) {
            try {
                const b = await (await fetch(u)).blob(); total += b.size; if (total > 30e6) throw new Error('big');
                css = css.split(u).join(await blobToDataUrl(b));
            } catch (e) { if (e.message === 'big') { toast('字体文件太大，图片中改用系统字体', 'warning'); return ''; } }
        }
        out.push(css);
    }
    return out.join('\n');
}
async function inlineImages(node) {
    for (const img of node.querySelectorAll('img')) {
        const s = img.getAttribute('src') || '';
        if (s && !s.startsWith('data:')) { const d = await toDataUrl(s, 200); if (d) img.setAttribute('src', d); else img.removeAttribute('src'); }
    }
}
async function cardToPng(ex, tplId) {
    injectCardCss();
    const host = el(`<div style="position:fixed;left:-99999px;top:0;width:${CARD_W}px;pointer-events:none;opacity:1"></div>`);
    host.innerHTML = renderCard(ex, tplId);
    const card = host.firstElementChild; card.setAttribute('style', cardFontStyle());
    document.body.appendChild(host);
    try {
        await inlineImages(card);
        await Promise.all(Array.from(card.querySelectorAll('img')).map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
        try { await document.fonts.ready; } catch (e) { /* */ }
        const h = Math.ceil(card.getBoundingClientRect().height);
        const stack = getComputedStyle(card.querySelector('.ht-text,.jj-text,.x-text,.nt-body,.bk-text') || card).fontFamily;
        const fonts = await fontFaceCss(stack);
        const xhtml = new XMLSerializer().serializeToString(card);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${h}"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${CARD_W}px"><style>${fonts}\n${CARD_CSS}</style>${xhtml}</div></foreignObject></svg>`;
        const img = new Image();
        img.decoding = 'sync';
        // 必须用 data: URL（blob: 的 SVG 在 Chromium 里会污染 canvas，导致无法导出）
        const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        {
            await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('卡片渲染失败')); img.src = url; });
            await sleep(fonts ? 350 : 60); // 让 SVG 里的字体有时间就绪
            const scale = Math.min(3, Math.sqrt(16e6 / (CARD_W * h)));
            const cv = document.createElement('canvas'); cv.width = Math.round(CARD_W * scale); cv.height = Math.round(h * scale);
            const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
            g.drawImage(img, 0, 0, cv.width, cv.height);
            const blob = await new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(new Error('导出失败')), 'image/png'); } catch (e) { rej(e); } });
            return blob;
        }
    } finally { host.remove(); }
}
function safeName(s) { return String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 24); }
function downloadBlob(blob, name) {
    const u = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = u; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function shareBlob(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: NAME }); return true; }
    return false;
}
async function exportImage(ex, tplId) {
    const ov = el(`<div class="sz-root sz-img-ov"><div class="sz-img-box"><div class="sz-img-wait"><i class="sz-spin"></i>正在生成图片…</div></div></div>`);
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    const close = () => { ov.classList.remove('open'); setTimeout(() => ov.remove(), 220); };
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    let blob;
    try { blob = await cardToPng(ex, tplId); }
    catch (e) { console.warn('[书摘] 导出失败', e); close(); toast('导出失败：' + errText(e).slice(0, 80), 'error'); return; }
    const name = `书摘_${safeName(ex.charName)}_${tplOf(tplId).name.replace(/[\s/]+/g, '')}_${fmt(Date.now(), 'dot').replace(/\./g, '')}.png`;
    const url = URL.createObjectURL(blob);
    ov.querySelector('.sz-img-box').innerHTML = `
<div class="sz-img-scroll"><img class="sz-img" src="${url}" alt="书摘卡片"></div>
<div class="sz-img-tip">长按图片也可以保存 / 分享</div>
<div class="sz-img-acts">
  <button class="sz-btn" data-x="close">关闭</button>
  <button class="sz-btn" data-x="share">${ICON.share}分享</button>
  <button class="sz-btn sz-btn-primary" data-x="save">${ICON.down}保存图片</button>
</div>`;
    ov.addEventListener('click', async e => {
        const b = e.target.closest('[data-x]'); if (!b) return;
        if (b.dataset.x === 'close') { close(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
        if (b.dataset.x === 'save') { downloadBlob(blob, name); toast('已保存：' + name, 'mini'); }
        if (b.dataset.x === 'share') { try { if (!await shareBlob(blob, name)) { downloadBlob(blob, name); toast('当前环境不支持分享，已改为保存', 'mini'); } } catch (err) { if (err?.name !== 'AbortError') toast('分享失败，可长按图片保存', 'mini'); } }
    });
    window.__szLastPng = blob; // 测试用
}

/* ---------------- 书摘本 ---------------- */
let sheet = null;
const V = { q: '', who: '*', fav: false, select: false, sel: new Set(), cur: null, page: 'list', voice: 'haitang' };
function openBook() {
    injectCardCss();
    if (sheet) { sheet.classList.add('open'); loadAll().then(renderList); return; }
    sheet = el(`
<div id="sz-overlay" class="sz-root">
  <div class="sz-sheet" role="dialog" aria-label="书摘本">
    <div class="sz-grab"></div>
    <div class="sz-pages">
      <section class="sz-page sz-p-list">
        <header class="sz-head">
          <div class="sz-title"><span class="sz-logo">${ICON.book}</span><div><b>书摘本</b><small class="sz-sum"></small></div></div>
          <div class="sz-head-acts">
            <button class="sz-icon-btn" data-act="settings" aria-label="设置">${ICON.gear}</button>
            <button class="sz-icon-btn" data-act="close" aria-label="关闭">${ICON.close}</button>
          </div>
        </header>
        <div class="sz-tools">
          <div class="sz-search"><span>${ICON.search}</span><input class="sz-input sz-q" type="search" placeholder="搜索摘录、批注、标签"></div>
          <button class="sz-icon-btn sz-sort" data-act="sort" aria-label="排序">${ICON.sort}</button>
          <button class="sz-icon-btn sz-selmode" data-act="selmode" aria-label="多选">${ICON.select}</button>
        </div>
        <div class="sz-chips"></div>
        <div class="sz-body sz-list"></div>
        <footer class="sz-foot sz-foot-sel">
          <span class="sz-selcount">已选 0</span>
          <button class="sz-btn" data-act="selall">全选</button>
          <button class="sz-btn sz-btn-danger" data-act="seldel">${ICON.trash}删除</button>
        </footer>
      </section>
      <section class="sz-page sz-p-detail"></section>
      <section class="sz-page sz-p-settings"></section>
    </div>
  </div>
</div>`);
    document.body.appendChild(sheet);
    bindBook();
    loadAll().then(renderList).catch(e => toast('读取书摘失败：' + errText(e), 'error'));
    requestAnimationFrame(() => sheet.classList.add('open'));
}
function closeBook() { sheet?.classList.remove('open'); V.direct = false; }
async function openDirect(id, what) {
    openBook(); await loadAll(); renderList();
    V.direct = true; openDetail(id);
    const p = sheet.querySelector('.sz-p-detail');
    if (what === 'gen') { onDetailAct('gen', p.querySelector('.sz-gen')); }
    else if (what === 'img') {
        const tp = p.querySelector('.sz-tpls'); setTimeout(() => tp?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350);
        setTimeout(() => exportImage(curEx(), S().tpl), 450);
    }
}
function go(page) {
    V.page = page;
    sheet.querySelectorAll('.sz-page').forEach(p => p.classList.toggle('on', p.classList.contains('sz-p-' + page)));
    sheet.querySelector('.sz-pages').dataset.page = page;
}
function filtered() {
    let a = (CACHE || []).slice();
    if (V.who !== '*') a = a.filter(x => x.charName === V.who);
    if (V.fav) a = a.filter(x => x.fav);
    if (V.q) { const q = V.q.toLowerCase(); a = a.filter(x => [x.text, x.note, x.charName, bookTitle(x), ...(x.tags || [])].join('\n').toLowerCase().includes(q)); }
    const k = x => x.saidAt || x.savedAt;
    a.sort((p, q) => S().sort === 'old' ? k(p) - k(q) : k(q) - k(p));
    return a;
}
function renderChips() {
    const box = sheet.querySelector('.sz-chips');
    const cnt = new Map(); const av = new Map();
    (CACHE || []).forEach(x => { cnt.set(x.charName, (cnt.get(x.charName) || 0) + 1); if (x.charAvatar && !av.has(x.charName)) av.set(x.charName, x.charAvatar); });
    if (V.who !== '*' && !cnt.has(V.who)) V.who = '*';
    const favN = (CACHE || []).filter(x => x.fav).length;
    box.innerHTML = `<button class="sz-chip${V.who === '*' && !V.fav ? ' on' : ''}" data-who="*">全部 <em>${(CACHE || []).length}</em></button>`
        + `<button class="sz-chip${V.fav ? ' on' : ''}" data-fav="1">${ICON.starF}收藏 <em>${favN}</em></button>`
        + Array.from(cnt.entries()).sort((a, b) => b[1] - a[1]).map(([n, c]) => `<button class="sz-chip${V.who === n ? ' on' : ''}" data-who="${esc(n)}"><span class="sz-av sz-av-18">${avatarInner(av.get(n), n)}</span>${esc(n)} <em>${c}</em></button>`).join('');
}
function renderList() {
    if (!sheet) { renderPanel(); return; }
    renderChips(); renderPanel();
    const all = CACHE || [];
    const chars = new Set(all.map(x => x.charName)).size;
    sheet.querySelector('.sz-sum').textContent = all.length ? `${all.length} 条摘录 · ${chars} 个角色` : '选中聊天里的句子，点「摘录」';
    sheet.querySelector('.sz-sort').classList.toggle('flip', S().sort === 'old');
    sheet.querySelector('.sz-sort').title = S().sort === 'old' ? '最早在前' : '最新在前';
    sheet.querySelector('.sz-selmode').classList.toggle('on', V.select);
    sheet.querySelector('.sz-p-list').classList.toggle('selecting', V.select);
    sheet.querySelector('.sz-selcount').textContent = `已选 ${V.sel.size}`;
    const list = filtered(); const box = sheet.querySelector('.sz-list');
    if (!all.length) {
        box.innerHTML = `<div class="sz-empty"><div class="sz-empty-ic">${ICON.quote}</div><b>书摘本还是空的</b><p>在聊天里长按选中一句话，点浮出的「摘录」；<br>或点消息工具栏里的 <i class="fa-solid fa-bookmark"></i> 摘下整条。</p></div>`;
        return;
    }
    if (!list.length) { box.innerHTML = `<div class="sz-empty"><b>没有符合条件的摘录</b></div>`; return; }
    box.innerHTML = list.map(x => {
        const nC = Object.values(x.comments || {}).reduce((a, v) => a + (v?.list?.length || 0), 0);
        return `<article class="sz-item${V.sel.has(x.id) ? ' picked' : ''}" data-id="${x.id}">
  <span class="sz-check">${ICON.check}</span>
  <div class="sz-item-main">
    <div class="sz-item-text">${esc(String(x.text).replace(/\n{2,}/g, '\n'))}</div>
    ${x.note ? `<div class="sz-item-note">${esc(x.note)}</div>` : ''}
    <div class="sz-item-meta">
      <span class="sz-av sz-av-20">${avatarInner(x.charAvatar, x.charName)}</span>
      <b>${esc(x.charName)}</b><span class="sz-dot">·</span><span>${fmt(x.saidAt, 'md')}</span>
      ${(x.tags || []).slice(0, 2).map(t => `<span class="sz-tag">${esc(t)}</span>`).join('')}
      <span class="sz-grow"></span>
      ${nC ? `<span class="sz-ccount">${ICON.chat}${nC}</span>` : ''}
      <button class="sz-fav${x.fav ? ' on' : ''}" data-act="fav" aria-label="收藏">${x.fav ? ICON.starF : ICON.star}</button>
    </div>
  </div>
</article>`;
    }).join('');
}
async function askConfirm(msg, okText = '删除') {
    return new Promise(res => {
        const b = el(`<div class="sz-root sz-modal-ov"><div class="sz-modal sz-confirm"><p>${esc(msg)}</p><div class="sz-modal-foot"><button class="sz-btn" data-x="0">取消</button><button class="sz-btn sz-btn-danger-solid" data-x="1">${esc(okText)}</button></div></div></div>`);
        document.body.appendChild(b); requestAnimationFrame(() => b.classList.add('open'));
        b.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x && e.target !== b) return; const v = x?.dataset.x === '1'; b.classList.remove('open'); setTimeout(() => b.remove(), 200); res(v); });
    });
}
function bindBook() {
    sheet.addEventListener('click', async e => {
        if (e.target === sheet) { closeBook(); return; }
        const chip = e.target.closest('.sz-chip');
        if (chip) { if (chip.dataset.fav) { V.fav = !V.fav; if (V.fav) V.who = '*'; } else { V.who = chip.dataset.who; V.fav = false; } renderList(); return; }
        const b = e.target.closest('[data-act]');
        const item = e.target.closest('.sz-item');
        if (b) {
            const act = b.dataset.act;
            if (act === 'close') closeBook();
            else if (act === 'settings') { renderSettings(); go('settings'); }
            else if (act === 'back') { if (V.direct && V.page === 'detail') { closeBook(); return; } go('list'); renderList(); }
            else if (act === 'sort') { S().sort = S().sort === 'old' ? 'new' : 'old'; save(); renderList(); toast(S().sort === 'old' ? '最早的在前' : '最新的在前', 'mini'); }
            else if (act === 'selmode') { V.select = !V.select; V.sel.clear(); renderList(); }
            else if (act === 'selall') { const l = filtered(); if (V.sel.size === l.length) V.sel.clear(); else l.forEach(x => V.sel.add(x.id)); renderList(); }
            else if (act === 'seldel') {
                if (!V.sel.size) { toast('先选几条', 'mini'); return; }
                if (!await askConfirm(`删除选中的 ${V.sel.size} 条摘录？删除后无法恢复（可先导出备份）。`)) return;
                const ids = [...V.sel]; await DB.del(ids); CACHE = CACHE.filter(x => !V.sel.has(x.id)); V.sel.clear(); V.select = false; renderList(); toast(`已删除 ${ids.length} 条`, 'mini');
            }
            else if (act === 'fav' && item) { const x = CACHE.find(y => y.id === item.dataset.id); x.fav = !x.fav; await saveEx(x); renderList(); }
            else if (act === 'export') exportBackup();
            else if (act === 'import') sheet.querySelector('.sz-import-file')?.click();
            else if (act === 'wipe') { if (!CACHE?.length) return; if (!await askConfirm(`清空全部 ${CACHE.length} 条摘录？无法恢复，建议先导出备份。`, '全部清空')) return; await DB.del(CACHE.map(x => x.id)); CACHE = []; renderSettings(); renderList(); toast('已清空', 'mini'); }
            else onDetailAct(act, b);
            return;
        }
        if (item) {
            if (V.select) { const id = item.dataset.id; V.sel.has(id) ? V.sel.delete(id) : V.sel.add(id); item.classList.toggle('picked'); sheet.querySelector('.sz-selcount').textContent = `已选 ${V.sel.size}`; return; }
            openDetail(item.dataset.id);
        }
    });
    sheet.querySelector('.sz-q').addEventListener('input', e => { V.q = e.target.value.trim(); renderList(); });
    // 长按进入多选
    let lp = 0;
    sheet.querySelector('.sz-list').addEventListener('pointerdown', e => { const it = e.target.closest('.sz-item'); if (!it || V.select) return; clearTimeout(lp); lp = setTimeout(() => { V.select = true; V.sel.clear(); V.sel.add(it.dataset.id); renderList(); try { navigator.vibrate?.(15); } catch (x) { /* */ } }, 600); });
    ['pointerup', 'pointercancel', 'pointermove'].forEach(t => sheet.querySelector('.sz-list').addEventListener(t, ev => { if (t !== 'pointermove' || Math.abs(ev.movementY) > 2) clearTimeout(lp); }));
}

/* ---------------- 详情 ---------------- */
function curEx() { return (CACHE || []).find(x => x.id === V.cur); }
function openDetail(id) {
    V.cur = id; const ex = curEx(); if (!ex) return;
    const t = tplOf(S().tpl); if (t.voice) V.voice = t.voice;
    const p = sheet.querySelector('.sz-p-detail');
    p.innerHTML = `
<header class="sz-head">
  <button class="sz-icon-btn" data-act="back" aria-label="返回">${ICON.back}</button>
  <div class="sz-title sz-title-c"><b>摘录详情</b></div>
  <div class="sz-head-acts">
    <button class="sz-icon-btn sz-dfav" data-act="dfav" aria-label="收藏"></button>
    <button class="sz-icon-btn danger" data-act="ddel" aria-label="删除">${ICON.trash}</button>
  </div>
</header>
<div class="sz-body">
  <section class="sz-card">
    <div class="sz-meta">
      <span class="sz-av sz-av-40">${avatarInner(ex.charAvatar, ex.charName)}</span>
      <div><b>${esc(ex.charName)}</b><small>${fmt(ex.saidAt, 'cnt')} 说 · 《${esc(bookTitle(ex))}》${Number.isFinite(ex.mesId) ? ` · #${ex.mesId}` : ''}</small></div>
    </div>
    <textarea class="sz-ta sz-d-text" rows="4"></textarea>
    <label class="sz-lbl">我的批注</label>
    <textarea class="sz-ta sz-d-note" rows="2" placeholder="写点想法……"></textarea>
    <label class="sz-lbl">标签</label>
    <input class="sz-input sz-d-tags" type="text" placeholder="空格分隔">
    <div class="sz-saved-at">收录于 ${fmt(ex.savedAt, 'cnt')}</div>
  </section>
  <section class="sz-card">
    <div class="sz-sec-head"><div class="sz-sec-title">读者评论</div><div class="sz-seg sz-voice">${Object.entries(VOICES).map(([k, v]) => `<button data-act="voice" data-v="${k}">${v}</button>`).join('')}</div></div>
    <div class="sz-cm-status"></div>
    <div class="sz-cm-list"></div>
    <button class="sz-btn sz-btn-primary sz-wide sz-gen" data-act="gen">${ICON.spark}<span>生成评论</span></button>
  </section>
  <section class="sz-card">
    <div class="sz-sec-title">卡片模板</div>
    <div class="sz-tpls">${TPLS.map(t => `<button class="sz-tpl" data-act="tpl" data-t="${t.id}"><i style="background:${t.sw[0]};border-color:${t.sw[1]}"><s style="background:${t.sw[1]}"></s></i><span>${t.short}</span></button>`).join('')}</div>
    <div class="sz-tpl-name"></div>
    <div class="sz-preview"><div class="sz-preview-in"></div></div>
  </section>
  <div class="sz-foot-space"></div>
</div>
<footer class="sz-foot">
  <button class="sz-btn sz-btn-primary sz-wide" data-act="png">${ICON.img}导出图片</button>
</footer>`;
    p.querySelector('.sz-d-text').value = ex.text;
    p.querySelector('.sz-d-note').value = ex.note || '';
    p.querySelector('.sz-d-tags').value = (ex.tags || []).join(' ');
    const autosave = async () => {
        const x = curEx(); if (!x) return;
        const t = p.querySelector('.sz-d-text').value.trim(); if (!t) { toast('摘录内容不能为空', 'mini'); p.querySelector('.sz-d-text').value = x.text; return; }
        x.text = t; x.note = p.querySelector('.sz-d-note').value.trim();
        x.tags = p.querySelector('.sz-d-tags').value.split(/[\s,，#]+/).filter(Boolean).slice(0, 12);
        await saveEx(x); renderPreview();
    };
    ['.sz-d-text', '.sz-d-note', '.sz-d-tags'].forEach(s => p.querySelector(s).addEventListener('change', autosave));
    go('detail'); p.querySelector('.sz-body').scrollTop = 0;
    renderDetailBits();
}
function renderDetailBits() {
    const p = sheet.querySelector('.sz-p-detail'); const ex = curEx(); if (!ex) return;
    p.querySelector('.sz-dfav').innerHTML = ex.fav ? ICON.starF : ICON.star;
    p.querySelector('.sz-dfav').classList.toggle('fav', !!ex.fav);
    p.querySelectorAll('.sz-voice button').forEach(b => b.classList.toggle('on', b.dataset.v === V.voice));
    p.querySelectorAll('.sz-tpl').forEach(b => b.classList.toggle('on', b.dataset.t === S().tpl));
    p.querySelector('.sz-tpl-name').textContent = tplOf(S().tpl).name + (tplOf(S().tpl).voice ? ` · ${VOICES[tplOf(S().tpl).voice]}评论` : ' · 不含评论');
    renderComments(); renderPreview();
}
function renderComments() {
    const p = sheet?.querySelector('.sz-p-detail'); const ex = curEx(); if (!p || !ex || V.page !== 'detail') return;
    const key = ex.id + ':' + V.voice; const busy = BUSY.get(key);
    const data = ex.comments?.[V.voice]; const list = data?.list || [];
    p.querySelector('.sz-cm-status').innerHTML = busy ? `<i class="sz-spin"></i>${esc(busy)}` : (list.length ? `${list.length} 条 · ${fmt(data.at, 'md')} 生成` : `还没有${VOICES[V.voice]}评论`);
    p.querySelector('.sz-cm-status').classList.toggle('busy', !!busy);
    p.querySelector('.sz-cm-list').innerHTML = list.map(c => `<div class="sz-cm"><div class="sz-cm-h"><b>${esc(c.nick)}</b>${c.author ? '<em>作者</em>' : ''}${c.tag && V.voice === 'jj' ? `<span class="sz-cm-tag">${esc(c.tag)}</span>` : ''}<span class="sz-grow"></span><small>♡ ${c.likes}</small></div><div class="sz-cm-t">${esc(c.text)}</div>${c.replies.map(r => `<div class="sz-cm-r"><b>${esc(r.nick)}</b>${r.author ? '<em>作者</em>' : ''}：${esc(r.text)}</div>`).join('')}</div>`).join('');
    const g = p.querySelector('.sz-gen'); g.disabled = !!busy;
    g.querySelector('span').textContent = busy ? '生成中…' : (list.length ? `重新生成${VOICES[V.voice]}评论` : `生成${VOICES[V.voice]}评论`);
    g.classList.toggle('sz-btn-primary', !list.length);
}
let prevTimer = 0;
function renderPreview() {
    const p = sheet?.querySelector('.sz-p-detail'); const ex = curEx(); if (!p || !ex) return;
    const wrap = p.querySelector('.sz-preview'), inner = p.querySelector('.sz-preview-in');
    inner.innerHTML = renderCard(ex, S().tpl, { preview: true });
    const card = inner.firstElementChild; card.setAttribute('style', cardFontStyle());
    const fit = () => {
        const w = wrap.clientWidth || 320; const sc = Math.min(1, w / CARD_W);
        inner.style.transform = `scale(${sc})`; inner.style.width = CARD_W + 'px';
        wrap.style.height = Math.ceil(card.offsetHeight * sc) + 'px';
    };
    fit(); card.querySelectorAll('img').forEach(i => i.addEventListener('load', fit));
    clearTimeout(prevTimer); prevTimer = setTimeout(fit, 300);
}
async function onDetailAct(act, b) {
    const ex = curEx(); if (!ex) return;
    if (act === 'dfav') { ex.fav = !ex.fav; await saveEx(ex); renderDetailBits(); }
    else if (act === 'ddel') { if (!await askConfirm('删除这条摘录？')) return; await DB.del([ex.id]); CACHE = CACHE.filter(x => x.id !== ex.id); go('list'); renderList(); toast('已删除', 'mini'); }
    else if (act === 'voice') { V.voice = b.dataset.v; renderDetailBits(); }
    else if (act === 'tpl') {
        S().tpl = b.dataset.t; save(); const t = tplOf(b.dataset.t); if (t.voice) V.voice = t.voice; renderDetailBits();
    }
    else if (act === 'gen') {
        const voice = V.voice;
        const t = tplOf(S().tpl); if (t.voice && t.voice !== voice) { S().tpl = TPLS.find(x => x.voice === voice).id; save(); }
        renderDetailBits();
        generateComments(ex, voice, () => { renderComments(); if (!BUSY.has(ex.id + ':' + voice)) renderPreview(); });
    }
    else if (act === 'png') exportImage(ex, S().tpl);
}

/* ---------------- 设置 / 备份 ---------------- */
function renderSettings() {
    const s = S(); const p = sheet.querySelector('.sz-p-settings');
    p.innerHTML = `
<header class="sz-head">
  <button class="sz-icon-btn" data-act="back" aria-label="返回">${ICON.back}</button>
  <div class="sz-title sz-title-c"><b>设置</b></div><span class="sz-head-pad"></span>
</header>
<div class="sz-body">
  <section class="sz-card">
    <div class="sz-sec-title">评论生成</div>
    <div class="sz-row"><span class="sz-row-l">评论条数</span><div class="sz-stepper"><button data-st="-1">−</button><b class="sz-count-v">${s.count}</b><button data-st="1">+</button></div></div>
    <div class="sz-row sz-row-col"><span class="sz-row-l">风格强度</span><div class="sz-seg sz-int">${[['calm', '克制'], ['normal', '正常'], ['wild', '上头']].map(([k, v]) => `<button data-int="${k}" class="${s.intensity === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
    <label class="sz-row"><span class="sz-row-l">海棠 / 晋江 带作者回复</span><span class="sz-switch"><input type="checkbox" data-k="authorReply" ${s.authorReply ? 'checked' : ''}><i></i></span></label>
    <label class="sz-row"><span class="sz-row-l">接口忙（429）自动重试</span><span class="sz-switch"><input type="checkbox" data-k="retry429" ${s.retry429 ? 'checked' : ''}><i></i></span></label>
    <p class="sz-hint">使用酒馆当前连接的 API 生成，不会写进聊天记录。</p>
  </section>
  <section class="sz-card">
    <div class="sz-sec-title">卡片与摘录</div>
    <label class="sz-row"><span class="sz-row-l">卡片跟随「全局字体」</span><span class="sz-switch"><input type="checkbox" data-k="followFont" ${s.followFont ? 'checked' : ''}><i></i></span></label>
    <label class="sz-row"><span class="sz-row-l">卡片显示我的批注</span><span class="sz-switch"><input type="checkbox" data-k="showNote" ${s.showNote ? 'checked' : ''}><i></i></span></label>
    <label class="sz-row"><span class="sz-row-l">长按直接摘录整条消息</span><span class="sz-switch"><input type="checkbox" data-k="lpWhole" ${s.lpWhole ? 'checked' : ''}><i></i></span></label>
    <label class="sz-row"><span class="sz-row-l">选中文字时显示「摘录」按钮</span><span class="sz-switch"><input type="checkbox" data-k="selBtn" ${s.selBtn ? 'checked' : ''}><i></i></span></label>
  </section>
  <section class="sz-card">
    <div class="sz-sec-title">备份</div>
    <div class="sz-btn-row">
      <button class="sz-btn" data-act="export">${ICON.down}导出备份</button>
      <button class="sz-btn" data-act="import">${ICON.up}导入备份</button>
    </div>
    <input type="file" class="sz-import-file" accept=".json,application/json" hidden>
    <p class="sz-hint">备份是 JSON 文件，包含全部摘录、头像和评论。导入时同一条摘录会被覆盖，其余合并。</p>
    <button class="sz-btn sz-btn-danger sz-wide" data-act="wipe">${ICON.trash}清空书摘本</button>
  </section>
  <p class="sz-ver">书摘 v${VERSION}</p>
</div>`;
    p.querySelectorAll('[data-k]').forEach(i => i.addEventListener('change', () => { S()[i.dataset.k] = i.checked; save(); if (i.dataset.k === 'selBtn' && !i.checked) hideSelBtn(); }));
    p.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { s.count = clamp(s.count + Number(b.dataset.st), 3, 15); save(); p.querySelector('.sz-count-v').textContent = s.count; }));
    p.querySelectorAll('[data-int]').forEach(b => b.addEventListener('click', () => { s.intensity = b.dataset.int; save(); p.querySelectorAll('[data-int]').forEach(x => x.classList.toggle('on', x === b)); }));
    const f = p.querySelector('.sz-import-file');
    f.addEventListener('change', async () => { const file = f.files?.[0]; f.value = ''; if (file) await importBackup(file); });
}
async function exportBackup() {
    const all = await loadAll();
    if (!all.length) { toast('书摘本是空的', 'mini'); return; }
    const blob = new Blob([JSON.stringify({ app: 'shuzhai', version: VERSION, exportedAt: Date.now(), excerpts: all }, null, 1)], { type: 'application/json' });
    const name = `书摘备份_${fmt(Date.now(), 'dot').replace(/\./g, '')}_${all.length}条.json`;
    downloadBlob(blob, name); toast(`已导出 ${all.length} 条：${name}`, 'mini');
}
async function importBackup(file) {
    try {
        const j = JSON.parse(await file.text());
        const arr = Array.isArray(j) ? j : j.excerpts;
        if (!Array.isArray(arr)) throw new Error('不是书摘备份文件');
        const ok = arr.filter(x => x && typeof x.text === 'string' && x.text.trim()).map(x => ({ comments: {}, tags: [], fav: false, note: '', charAvatar: '', ...x, id: x.id || uid(), charName: x.charName || '角色', saidAt: Number(x.saidAt) || Number(x.savedAt) || Date.now(), savedAt: Number(x.savedAt) || Date.now() }));
        await DB.putMany(ok); await loadAll(); renderList(); renderSettings();
        toast(`已导入 ${ok.length} 条摘录`, 'success');
    } catch (e) { toast('导入失败：' + errText(e), 'error'); }
}

/* ---------------- 设置抽屉面板 + 魔杖菜单 ---------------- */
function renderPanel() {
    const p = document.getElementById('sz-panel-state'); if (!p) return;
    p.textContent = CACHE ? `已收 ${CACHE.length} 条摘录 · ${new Set(CACHE.map(x => x.charName)).size} 个角色` : '读取中…';
}
function addSettingsPanel() {
    if (document.getElementById('sz-settings')) return;
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings'); if (!host) return;
    const html = el(`
<div id="sz-settings" class="sz-settings">
  <div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header"><b>书摘</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
    <div class="inline-drawer-content">
      <div class="sz-panel">
        <div id="sz-panel-state" class="sz-panel-state"></div>
        <button class="sz-btn sz-btn-primary sz-open-btn" type="button">打开书摘本</button>
        <small class="sz-panel-tip">聊天里选中文字点「摘录」，或点消息工具栏的书签。</small>
      </div>
    </div>
  </div>
</div>`);
    host.appendChild(html);
    html.querySelector('.sz-open-btn').addEventListener('click', openBook);
    renderPanel();
}
function addWandItem() {
    if (document.getElementById('sz-wand')) return;
    const menu = document.getElementById('extensionsMenu'); if (!menu) return;
    const it = el(`<div id="sz-wand" class="list-group-item flex-container flexGap5 interactable" tabindex="0" title="书摘本"><div class="fa-solid fa-book-bookmark extensionsMenuExtensionButton"></div><span>书摘本</span></div>`);
    it.addEventListener('click', () => { openBook(); try { document.getElementById('extensionsMenu').style.display = 'none'; } catch (e) { /* ignore */ } });
    menu.appendChild(it);
}

/* ---------------- 更新弹窗 ---------------- */
function showChangelog() {
    const s = S(); if (s.lastSeenVersion === VERSION) return;
    const box = el(`
<div class="sz-root sz-modal-ov sz-cl-ov">
  <div class="sz-modal sz-cl">
    <div class="sz-cl-badge">v${VERSION}</div>
    <h3>书摘 · 更新内容</h3>
    <ul>${CHANGELOG.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <button class="sz-btn sz-btn-primary sz-wide" type="button">知道了</button>
  </div>
</div>`);
    const close = () => { box.classList.remove('open'); setTimeout(() => box.remove(), 220); s.lastSeenVersion = VERSION; save(); };
    box.querySelector('button').addEventListener('click', close);
    box.addEventListener('click', e => { if (e.target === box) close(); });
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('open'));
}

/* ---------------- 启动 ---------------- */
function init() {
    S();
    injectCardCss();
    loadAll().then(renderPanel).catch(e => console.warn('[书摘] IndexedDB 不可用', e));
    const ui = () => { addSettingsPanel(); addWandItem(); addMesButtons(); };
    ui();
    // 消息按钮：事件委托 + 监听新消息
    document.addEventListener('click', e => {
        const b = e.target.closest?.('.sz-mes-btn'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        const mes = b.closest('.mes'); if (!mes) return;
        const si = selInfo();
        openCapture(mes, si && si.mesEl === mes ? si.text : '');
    }, true);
    const chat = () => document.getElementById('chat');
    let mo = null;
    const watch = () => { const c = chat(); if (!c || mo) return; mo = new MutationObserver(() => { clearTimeout(watch._t); watch._t = setTimeout(() => addMesButtons(), 60); }); mo.observe(c, { childList: true, subtree: true }); };
    watch();
    try {
        const { eventSource, eventTypes: E } = ctx();
        if (eventSource && E) {
            [E.APP_READY, E.CHAT_CHANGED, E.MESSAGE_RENDERED, E.CHARACTER_MESSAGE_RENDERED, E.USER_MESSAGE_RENDERED, E.MORE_MESSAGES_LOADED].filter(Boolean)
                .forEach(t => eventSource.on(t, () => { ui(); watch(); }));
        }
    } catch (e) { /* ignore */ }
    document.addEventListener('selectionchange', onSelChange);
    bindLongPress();
    document.addEventListener('scroll', () => { if (selBtn?.classList.contains('show')) { const i = selInfo(); if (i) placeSelBtn(i.range); else hideSelBtn(); } }, true);
    let tries = 0;
    const t = setInterval(() => { ui(); watch(); if ((document.getElementById('sz-settings') && document.getElementById('sz-wand') && mo) || ++tries > 30) clearInterval(t); }, 1000);
    setTimeout(showChangelog, 1400);
    window.ShuZhai = { open: openBook, capture: openCapture, exportPng: cardToPng, version: VERSION, _parse: parseComments, _render: renderCard };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
