// 书摘 · SillyTavern / TauriTavern 前端扩展
// 聊天里选中一句话 / 点消息上的「摘录」→ 记下角色、日期、聊天 → 存进书摘本（IndexedDB）
// 书摘本：筛选 / 搜索 / 排序 / 收藏 / 多选删除 / 备份；AI 生成各平台风格评论；多款模板生成摘抄卡片 PNG；评论与导出图片都存进书摘。
const MODULE = 'shuzhai';
const VERSION = '1.1.0';
function szFixX() { document.querySelectorAll('#sz-overlay, .sz-sheet, .sz-pages, .sz-page, .sz-body').forEach(e => { if (e.scrollLeft) e.scrollLeft = 0; }); }
document.addEventListener('scroll', e => { const t = e.target; if (t && t.scrollLeft && t.matches?.('#sz-overlay, .sz-sheet, .sz-pages, .sz-page, .sz-body')) t.scrollLeft = 0; }, true);
const NAME = '书摘';
const CHANGELOG = [
    '章节可以自定义了：每条摘录都能改章节名或不显示，设置里还能改默认格式（如「第{n}话」）或整体关闭',
    '网易云模板改成「评论区」：这句话变成角色的一条热评（头像、昵称、点赞、时间），下面是网友回复',
    '选中文字浮出的「摘录」按钮去掉了前面的引号图标',
    '生成的评论、导出的图片都会自动存进这条书摘：详情页「已生成图片」可再看、再保存、删除',
    '导出图片前先选模板，默认用你上次选的；生成评论不会再偷偷把模板换成海棠',
    '「自定义」模板升级：背景图、字号、字色、对齐、引号、角色名 / 头像 / 日期 / 章节 / 出处 / 评论显示都能调',
    '豆包模板重做：顶部是角色头像和名字，气泡和字号像豆包 App；小红书改成角色发的笔记（头像、关注、正文、点赞收藏评论）',
    '备忘录改成正常字号，标题默认不显示（可选用首行或自己写）',
    '修复字幕模板背景重复、长文溢出；修复信纸横线和文字错位、白底块和多余竖线',
];
const DB_NAME = 'st_shuzhai';
const STORE = 'excerpts';
const IMG_STORE = 'images'; // 导出的图片：{ id, exId, tpl, at, blob, w, h, size, sig }
const KV_STORE = 'kv';      // 杂项大数据（如自定义模板背景图）
const MAX_IMGS = 12;        // 每条摘录最多保留的图片张数，超出自动删最旧的
const CARD_W = 360;

/* ---------------- 基础 ---------------- */
function ctx() { return SillyTavern.getContext(); }
function S() {
    const all = ctx().extensionSettings;
    if (!all[MODULE] || typeof all[MODULE] !== 'object') all[MODULE] = {};
    const s = all[MODULE];
    const d = { count: 8, intensity: 'normal', authorReply: true, followFont: true, showNote: true, tpl: 'custom', sort: 'new', selBtn: true, lpWhole: false, retry429: true, chapShow: true, chapFmt: '第{n}章', ntTitle: 'none', ntTitleText: '', lastVoice: '', keepImgs: true };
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
    palette: '<svg viewBox="0 0 24 24" width="15" height="15"><g fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.4-.5-.8-.5-1.3 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5C21 6.3 17 3 12 3z"/></g><circle cx="7.5" cy="11" r="1.3" fill="currentColor"/><circle cx="10.5" cy="7" r="1.3" fill="currentColor"/><circle cx="15.5" cy="7.5" r="1.3" fill="currentColor"/></svg>',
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
        const r = indexedDB.open(DB_NAME, 2);
        r.onupgradeneeded = () => {
            const d = r.result;
            if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
            if (!d.objectStoreNames.contains(IMG_STORE)) d.createObjectStore(IMG_STORE, { keyPath: 'id' }).createIndex('exId', 'exId');
            if (!d.objectStoreNames.contains(KV_STORE)) d.createObjectStore(KV_STORE);
        };
        r.onblocked = () => console.warn('[书摘] 数据库升级被旧页面占用，关掉其它酒馆标签页后刷新');
        r.onsuccess = () => res(r.result);
        r.onerror = () => { dbP = null; rej(r.error); };
    });
    return dbP;
}
async function idb(mode, fn, store = STORE) {
    const d = await db();
    return new Promise((res, rej) => {
        const tx = d.transaction(store, mode); const st = tx.objectStore(store);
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
const IMG = {
    get: id => idb('readonly', st => st.get(id), IMG_STORE),
    put: x => idb('readwrite', st => st.put(x), IMG_STORE),
    del: ids => idb('readwrite', st => { ids.forEach(id => st.delete(id)); }, IMG_STORE),
    meta: () => idb('readonly', st => st.getAll(), IMG_STORE).then(r => (r || []).map(x => ({ id: x.id, exId: x.exId, size: x.size || x.blob?.size || 0 }))),
    clear: () => idb('readwrite', st => { st.clear(); }, IMG_STORE),
};
const KV = {
    get: k => idb('readonly', st => st.get(k), KV_STORE),
    set: (k, v) => idb('readwrite', st => v == null ? st.delete(k) : st.put(v, k), KV_STORE),
};
let CACHE = null;
async function loadAll() { CACHE = await DB.all(); return CACHE; }
async function saveEx(x) { await DB.put(x); if (CACHE) { const i = CACHE.findIndex(y => y.id === x.id); if (i >= 0) CACHE[i] = x; else CACHE.push(x); } renderPanel(); }

/* ---------------- 模板 / 评论口吻 ---------------- */
const VOICES = { haitang: '海棠', jj: '晋江', x: '推特', wyy: '网易云', pyq: '朋友圈', xhs: '小红书', wxds: '微信读书', dm: '弹幕', doubao: '豆包' };
const TPLS = [
    { id: 'haitang', name: '海棠评论区', short: '海棠', voice: 'haitang', sw: ['#fbf4f6', '#d7a3b4'] },
    { id: 'jjwxc', name: '晋江文学城', short: '晋江', voice: 'jj', sw: ['#f3f9ef', '#5aa83c'] },
    { id: 'x', name: '推特 / X', short: '推特', voice: 'x', sw: ['#ffffff', '#1d9bf0'] },
    { id: 'notes', name: 'iPhone 备忘录', short: '备忘录', voice: null, sw: ['#ffffff', '#e3aa00'] },
    { id: 'book', name: '纸质书页', short: '书页', voice: null, sw: ['#fbf8f1', '#9a8f7c'] },
    { id: 'wyy', name: '网易云音乐评论区', short: '网易云', voice: 'wyy', sw: ['#ffffff', '#ec4141'] },
    { id: 'pyq', name: '微信朋友圈', short: '朋友圈', voice: 'pyq', sw: ['#ffffff', '#576b95'] },
    { id: 'xhs', name: '小红书笔记', short: '小红书', voice: 'xhs', sw: ['#ffffff', '#ff2442'] },
    { id: 'wxds', name: '微信读书划线', short: '微信读书', voice: 'wxds', sw: ['#ffffff', '#1b88ee'] },
    { id: 'movie', name: '电影字幕截图', short: '字幕', voice: 'dm', sw: ['#0b0b0d', '#e8b25a'] },
    { id: 'letter', name: '手写信纸', short: '信纸', voice: null, sw: ['#fdfaf2', '#9fb4d3'] },
    { id: 'doubao', name: '豆包 AI 对话', short: '豆包', voice: 'doubao', sw: ['#f4f5f9', '#4e7cf6'] },
    { id: 'custom', name: '自定义', short: '自定义', voice: undefined, sw: ['#ffffff', '#7c8db5'] },
];
const tplOf = id => {
    const t = TPLS.find(x => x.id === id) || TPLS[0];
    if (t.id !== 'custom') return t;
    const v = custOpt().voice; if (v === 'none') return { ...t, voice: null };
    return { ...t, voice: VOICES[v] ? v : (VOICES[S().lastVoice] ? S().lastVoice : 'haitang') };
};

/* ---------------- 卡片配色 ---------------- */
const CFIELDS = { bg: '背景', paper: '纸张', text: '正文', accent: '主题色', sub: '辅助字', cm: '评论区', link: '昵称' };
const TPL_COLORS = {
    haitang: { bg: '#f8f1f3', paper: '#ffffff', text: '#2c2629', accent: '#d59aad', sub: '#a0959a', cm: '#ffffff' },
    jjwxc: { bg: '#e9f4e1', paper: '#ffffff', text: '#2a2f27', accent: '#5aa83c', sub: '#929e8b', cm: '#ffffff', link: '#2f6fae' },
    x: { bg: '#ffffff', paper: '#ffffff', text: '#0f1419', accent: '#1d9bf0', sub: '#536471', cm: '#ffffff' },
    notes: { bg: '#fbfbfb', paper: '#ffffff', text: '#1c1c1e', accent: '#e1a500', sub: '#8e8e93' },
    book: { paper: '#fbf8f1', text: '#2e2a24', accent: '#cdbfa5', sub: '#a39a8a' },
    wyy: { bg: '#f6f6f8', paper: '#ffffff', text: '#333333', accent: '#ec4141', sub: '#999999', cm: '#ffffff', link: '#507daf' },
    pyq: { bg: '#ededed', paper: '#ffffff', text: '#191919', accent: '#576b95', sub: '#b2b2b2', cm: '#f7f7f7' },
    xhs: { bg: '#f7f2ec', paper: '#ffffff', text: '#333333', accent: '#ff2442', sub: '#999999', cm: '#ffffff', link: '#13386c' },
    wxds: { bg: '#f5f6f7', paper: '#ffffff', text: '#26282c', accent: '#1b88ee', sub: '#9aa0a6', cm: '#ffffff' },
    movie: { bg: '#1c2b3a', paper: '#0b0b0d', text: '#ffffff', accent: '#e8b25a', sub: '#8a8a8a' },
    letter: { bg: '#e8e2d6', paper: '#fdfaf2', text: '#2b3a55', accent: '#c7d3e6', sub: '#8a8478' },
    doubao: { bg: '#f3f5f8', paper: '#ffffff', text: '#1f2329', accent: '#3d7bfd', sub: '#8f959e' },
    custom: { bg: '#eef0f4', paper: '#ffffff', text: '#22252b', accent: '#7c8db5', sub: '#959aa4', cm: '#f7f8fa' },
};
const PALETTES = [
    { n: '奶白', c: { bg: '#f4eee4', paper: '#fffdf8', text: '#3a342c', accent: '#c49a5c', sub: '#a39886', cm: '#fbf7f0' } },
    { n: '银灰', c: { bg: '#eceef2', paper: '#ffffff', text: '#23272e', accent: '#7f8899', sub: '#9aa1ac', cm: '#f6f7f9' } },
    { n: '樱粉', c: { bg: '#fbecf0', paper: '#fffafb', text: '#3b2a30', accent: '#e2849f', sub: '#b39ca4', cm: '#fdf4f6' } },
    { n: '薄荷', c: { bg: '#e6f5ee', paper: '#fbfffd', text: '#22392f', accent: '#45ad84', sub: '#8aa79b', cm: '#f2faf6' } },
    { n: '雾蓝', c: { bg: '#e8eef7', paper: '#fbfcfe', text: '#233040', accent: '#6a8fc2', sub: '#8e9bb0', cm: '#f2f5fa' } },
    { n: '奶茶', c: { bg: '#efe4d8', paper: '#fffaf4', text: '#3e3128', accent: '#ad8462', sub: '#a8968a', cm: '#f8f0e8' } },
    { n: '薰衣草', c: { bg: '#efecf8', paper: '#fdfcff', text: '#2f2a3e', accent: '#9584cc', sub: '#a39cb5', cm: '#f6f4fb' } },
    { n: '杏橘', c: { bg: '#fcefe4', paper: '#fffbf7', text: '#3d2c22', accent: '#ec8e52', sub: '#b49c8c', cm: '#fdf5ee' } },
    { n: '墨黑', c: { bg: '#151619', paper: '#212226', text: '#ecebe7', accent: '#d4b483', sub: '#8d8c88', cm: '#1b1c1f' } },
];
const CUST_D = { fs: 16, radius: 16, avatar: true, name: true, date: true, chapter: false, src: true, comments: true, quote: true, align: 'left', bgImg: true, bgDim: 15, paperOp: 100, voice: 'auto' };
let CUST_BG = ''; // 自定义模板背景图（dataURL，存在 IndexedDB 的 kv 里）
function custOpt() {
    const s = S(); if (!s.custom || typeof s.custom !== 'object') s.custom = {};
    const o = { ...CUST_D, ...s.custom };
    if (typeof o.fs === 'string') o.fs = ({ s: 14.5, m: 16, l: 18 })[o.fs] || 16;
    o.fs = clamp(+o.fs || 16, 12, 26);
    return o;
}
function hex6(v) {
    let h = String(v || '').trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{3}$/.test(h)) h = h.split('').map(c => c + c).join('');
    return /^[0-9a-f]{6}$/.test(h) ? '#' + h : null;
}
function rgbOf(h) { h = hex6(h) || '#000000'; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
function mix(a, b, t) { const x = rgbOf(a), y = rgbOf(b); return '#' + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); } // t = a 的占比
function lum(h) { const [r, g, b] = rgbOf(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }
function tplColors(id) {
    const d = TPL_COLORS[id] || TPL_COLORS.haitang; const o = (S().colors || {})[id] || {};
    const c = {}; for (const k of Object.keys(d)) c[k] = hex6(o[k]) || d[k];
    return c;
}
function isCustomized(id) { const o = (S().colors || {})[id]; return !!o && Object.keys(o).some(k => hex6(o[k]) && hex6(o[k]) !== (TPL_COLORS[id] || {})[k]); }
function colorVars(id) {
    const c = tplColors(id); const pa = c.paper, tx = c.text, ac = c.accent;
    const bg = c.bg || pa, cm = c.cm || pa, sub = c.sub;
    const dark = lum(pa) < .25;
    const acT = dark ? mix(ac, '#ffffff', .85) : mix(ac, tx, .72); // 用在文字上的主题色（加深一点保证可读）
    const v = {
        bg, pa, tx, ac, sub, cm, acT,
        tx2: mix(tx, sub, .55), onac: lum(ac) > .55 ? mix(tx, '#000000', .9) : '#ffffff',
        ac06: mix(ac, pa, .07), ac12: mix(ac, pa, .14), ac25: mix(ac, pa, .3), ac45: mix(ac, pa, .5), ac70: mix(ac, pa, .72),
        line: mix(tx, pa, .08), line2: mix(tx, pa, .14),
        cline: mix(tx, cm, .08), csoft: mix(tx, cm, .04), cac06: mix(ac, cm, .08),
        bgl: mix(bg, pa, .45), bgxl: mix(bg, pa, .3), bgline: mix(tx, bg, .1), bgac: mix(ac, bg, .3), bgT: mix(acT, bg, .9),
        link: c.link || acT, stroke: lum(tx) > .4 ? '#000000' : '#ffffff',
        ub: dark ? mix(ac, pa, .35) : mix(ac, pa, .16), ubT: dark ? '#ffffff' : tx, ubL: ac,
    };
    return Object.entries(v).map(([k, x]) => `--c-${k}:${x};`).join('');
}
function cardStyle(id) {
    let st = cardFontStyle() + colorVars(id);
    if (id === 'custom') {
        const o = custOpt(); const c = tplColors('custom');
        st += `--c-r:${Math.max(0, Math.min(28, +o.radius || 0))}px;--c-fs:${o.fs}px;`;
        const op = clamp(+o.paperOp, 0, 100) / 100; if (op < 1) st += `--cu-pa:rgba(${rgbOf(c.paper).join(',')},${op});`;
        if (CUST_BG && o.bgImg !== false) { const dm = clamp(+o.bgDim || 0, 0, 80) / 100; st += `background-image:linear-gradient(rgba(0,0,0,${dm}),rgba(0,0,0,${dm})),url("${CUST_BG}");`; }
    }
    return st;
}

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
// 不裁切的中等尺寸图（做字幕背景 / 小红书封面），最长边 max
async function toPhotoDataUrl(src, max = 720) {
    if (!src) return '';
    try {
        const img = new Image(); img.crossOrigin = 'anonymous';
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
        const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) return '';
        const k = Math.min(1, max / Math.max(w, h));
        const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        return cv.toDataURL('image/jpeg', 0.85);
    } catch (e) { return ''; }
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
    selBtn = el(`<button id="sz-selbtn" type="button" aria-label="摘录"><span>摘录</span></button>`);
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
    const photoP = toPhotoDataUrl(fullAvatarUrl(info));
    const defCh = defaultChap(info);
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
    <div class="sz-cap-2">
      <div><label class="sz-lbl">标签 <em>空格分隔</em></label><input class="sz-input sz-cap-tags" type="text" placeholder="如：名场面 告白"></div>
      <div><label class="sz-lbl">章节 <em>可改</em></label><input class="sz-input sz-cap-chap" type="text" maxlength="40" placeholder="${esc(defCh || '不显示')}"></div>
    </div>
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
    let busy = false;
    box.addEventListener('click', async e => {
        if (e.target === box) { if (Date.now() - openedAt > 450 && !busy) close(); return; }
        const b = e.target.closest('[data-x]'); if (!b || busy) return;
        if (b.dataset.x === 'close') close();
        if (['save', 'gen', 'img'].includes(b.dataset.x)) {
            const t = box.querySelector('.sz-cap-text').value.trim();
            if (!t) { toast('摘录内容不能为空', 'warning'); return; }
            busy = true; box.querySelectorAll('[data-x]').forEach(x => x.disabled = true);
            const avatar = info.avatar !== undefined ? info.avatar : await avP;
            const chap = box.querySelector('.sz-cap-chap').value.trim();
            const ex = {
                id: uid(), text: t, note: box.querySelector('.sz-cap-note').value.trim(),
                tags: box.querySelector('.sz-cap-tags').value.split(/[\s,，#]+/).map(x => x.trim()).filter(Boolean).slice(0, 12),
                fav: false, charName: info.charName, charAvatar: avatar || '', avatarSrc: info.avatarSrc || '', charPhoto: await photoP, isUser: info.isUser,
                chatId: info.chatId, chatName: info.chatName, mesId: info.mesId, saidAt: info.saidAt, savedAt: Date.now(), comments: {}, images: [],
                chapter: chap,
            };
            const unlock = () => { busy = false; box.querySelectorAll('[data-x]').forEach(x => x.disabled = false); };
            // 先让用户选：评论口吻 / 图片模板（不再自动套用默认的海棠）
            let pick = null;
            if (b.dataset.x === 'gen') { pick = await pickVoice(ex); if (!pick) { unlock(); return; } }
            if (b.dataset.x === 'img') { pick = await pickTemplate(ex); if (!pick) { unlock(); return; } }
            try {
                if (!CACHE) await loadAll(); await saveEx(ex); close();
                if (b.dataset.x === 'save') { toast('已存入书摘本', 'success'); if (sheet) renderList(); return; }
                await openDirect(ex.id, b.dataset.x, pick);
            }
            catch (err) { unlock(); toast('保存失败：' + (err.message || err), 'error'); }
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
风格：常见“撒花”“按爪”“打卡”“留评”“作者大大加油”“灌溉营养液了”“投了霸王票”“二更呢”“码字辛苦了”“这章好甜”“沙发”“前排”；部分是分评（针对这一句话的评论，tag 写“分评”），其余是整章评论（tag 写“{CH}”）；必须有 1 条较认真的长评（100-180字，分析人物）；有些评论下有其他读者回复。
昵称像晋江网友：如 一只鸽子、专业催更二十年、今天也要好好吃饭、咸鱼不想翻身、玉米须，或数字ID如“读者_38817221”。`,
    x: `平台：推特（X）中文圈，这句话被当成角色本人发的帖子，下面是网友回复。
风格：回复短、口语化，大量 emoji（😭🫠🥹💀🙏✨），可夹英文和网络梗：“this is so him😭”“破防了”“我直接截图”“谁懂啊”“这句我要刻在墓碑上”“救命”“the way he said that…”；有人引用原句，有人@朋友“@xxx 快来看”；每个回复者有昵称 nick 和英文/拼音 handle（不带@，如 moonlit_qq、xiaomao_77）；少数回复下有楼中楼。
另外给出角色本人像真账号的 handle（charHandle，英文或拼音小写，可带下划线/数字）。`,
    wyy: `平台：网易云音乐歌曲评论区。这句话是「{CHAR}」在一首歌下面发的一条评论，它成了这首歌的热门评论（上万赞），下面是其他听众对这条热评的回复，以及同一首歌下的其它评论。
风格：网易云评论区腔——深夜感、故事感、扎心文艺：“这条评论看哭了”“后来我才知道……”“愿你……”“被这条热评狠狠共鸣”“三年前单曲循环，现在终于懂了”“抱抱楼主”；有人回复这条热评、有人讲自己的故事（必须有 1 条 80-150 字的走心长评），有人一句金句；“网抑云”“到点了”这类梗可以少量出现；楼中楼是别的听众互相接话或抱抱。点赞数可以上千上万。
昵称像网易云用户：如 晚风知我意、听歌的小孩、凌晨三点的猫、一颗柠檬绿、_Lethe、不吃香菜的鲸鱼。
`,
    pyq: `平台：微信朋友圈。这句话是角色「{CHAR}」本人发的一条朋友圈，下面是TA微信好友的评论。
风格：熟人之间的评论，短、口语化、像真实微信好友：同学、同事、亲戚、朋友；会调侃、八卦、关心：“？？？谁”“发生甚么事了”“懂了，有情况”“哈哈哈哈哈”“[捂脸]”“[偷笑]”“[强]”“保重”“下雪了记得加衣服”；可以用微信表情代码如 [捂脸][偷笑][呲牙][强][玫瑰][666]；大多 2-20 字，可以有 1 条稍长的关心。replies 是「{CHAR}」本人回复某位好友（author=true），或好友之间互相回复。
昵称像微信好友备注：如 阿柚、小林同学、周周、妈妈、王老师、陈子豪、Momo、橘子汽水、老板。`,
    xhs: `平台：小红书。这句话被做成一篇小红书笔记（图文笔记，封面就是这句话），下面是笔记评论区。
风格：小红书评论：“救命这是什么神仙文案”“已截图当壁纸”“蹲一个出处”“姐妹求书名！！”“谁懂啊家人们”“马住”“哭了宝”“好喜欢这种感觉”“啊啊啊啊我也是”；常见 emoji 和小红书表情如 [哭惹R][害羞R][派对R][萌萌哒R]；有人问出处、有人分享自己的经历、有人@朋友；楼中楼有其他人回答或作者（笔记作者，author=true）回复。
另外给笔记起一个小红书风格的标题 title（16 字以内，可带 1-2 个 emoji，如“被这句话狠狠击中了😭”“救命！这是什么神仙台词”），以及 3-5 个话题 topics（不带#，如 文案、宝藏小说、氛围感、温柔的句子）。
昵称像小红书用户：如 一只奶糖🍬、是小鹿呀、今天也要早睡、momo的书架、橘子味的夏天、碎碎念小姐。`,
    wxds: `平台：微信读书。读者在这句话下面划线，并在“想法”区写下了自己的想法。
风格：微信读书的想法：读书人、偏理性和细腻，像读书笔记：“这一句写尽了……”“作者对人物的克制处理……”“想起了自己……”“好句，划了”“第二遍读还是会停在这里”；有人引经据典、有人写感悟；必须有 1 条 100-180 字的认真书评式想法；少量轻松的“打卡”“同划”；楼中楼是别的书友回复讨论。点赞适中（几十到几千）。
昵称像微信读书书友：如 林间读书人、深夜书房、慢慢读、北岛的雪、阿镜、读书的鱼。`,
    dm: `平台：视频弹幕（这句话是电影 / 剧里角色「{CHAR}」说的一句台词，屏幕下方是字幕，上面飘过观众弹幕）。
风格：弹幕：极短（2-16 字），刷屏感，B站 / 视频网站弹幕腔：“啊啊啊啊啊”“名场面”“前方高能”“这句台词封神”“泪目”“救命”“他好爱她”“二刷来了”“我哭死”“截图了”“awsl”“好家伙”“经典永流传”“为这句来的”“谁懂”，有些带 emoji；不要楼中楼（replies 为空数组），nick 随便写成弹幕用户名。likes 都给 0-50 的小数字。`,
    doubao: `平台：豆包（字节跳动的 AI 助手 App）里的角色智能体对话。用户在豆包里和智能体「{CHAR}」聊天，上面这句话是「{CHAR}」在对话里回复用户的一条消息。
请补全这段对话：comments 第 1 条是用户在这句话之前发给「{CHAR}」的那条消息（nick 写“用户”，text 是 6-40 字、口语化、和这句话自然衔接，likes 0，replies 空数组）；之后 3 条是豆包在回复下方给出的“猜你想问”追问建议，以用户口吻写（nick 写“追问”，text 是 6-18 字，如“然后呢？”“你为什么这么说”“抱抱你”，replies 空数组）。总共只要 4 条，忽略下面关于条数和楼中楼的要求。`
};
const INTENSITY = { calm: '整体比较克制温和，少用感叹号和尖叫，偏真诚细腻。', normal: '激动和平静的评论混合，像真实评论区。', wild: '整体非常上头：大量尖叫、刷屏式感叹、发疯文学、表情密集，但仍要有一条认真长评。' };
function chapterNo(ex) { return Number.isFinite(ex.mesId) ? Math.floor(ex.mesId / 2) + 1 : 1; }
// 章节文字：单条自定义 > 不显示 > 设置里的默认格式（{n}=按楼层自动编号，{floor}=消息楼层号）；返回 '' 表示不显示
function defaultChap(ex) {
    const s = S(); if (!s.chapShow) return '';
    return String(s.chapFmt ?? '第{n}章').replace(/\{n\}/g, chapterNo(ex)).replace(/\{floor\}/g, Number.isFinite(ex.mesId) ? ex.mesId : 0).trim();
}
function chapLabel(ex) {
    if (ex.chapterHide) return '';
    const c = String(ex.chapter ?? '').trim(); if (c) return c.slice(0, 40);
    return defaultChap(ex);
}
function buildPrompt(ex, voice) {
    const s = S(); const n = clamp(Number(s.count) || 8, 3, 15);
    const authorLine = voice === 'x' ? '回复里可以有 1 条是帖主（角色本人）回复，author=true。'
        : voice === 'pyq' ? `replies 里可以有 1-2 条是「${ex.charName}」本人回复好友，author=true。`
        : voice === 'xhs' ? 'replies 里可以有 0-1 条是笔记作者回复，author=true。'
        : ['wyy', 'wxds', 'dm', 'doubao'].includes(voice) ? '不要出现作者回复（author 都是 false）。'
        : (s.authorReply ? '可以有 0-1 条“作者回复”（作者本人，语气温柔调皮，如“谢谢宝贝～”“下章更甜（不是）”），放在某条评论的 replies 里，author=true。' : '不要出现作者回复。');
    const system = '你是中文网文/社交平台评论区模拟器。你只输出 JSON，不输出任何解释、前言或代码块标记。所有评论用简体中文（推特可夹英文）。';
    const chL = chapLabel(ex) || '本章';
    const user = `下面是故事里角色「${ex.charName}」说的一句话（出自《${bookTitle(ex)}》${chapLabel(ex) ? chapLabel(ex) : ''}）：
「${ex.text.slice(0, 1200)}」
${ex.note ? `摘录者的批注：${ex.note.slice(0, 200)}\n` : ''}
请模拟读者看到这句话后的评论区。
${VOICE_PROMPT[voice].replace(/\{CH\}/g, chL).replace(/\{CHAR\}/g, ex.charName)}
强度：${INTENSITY[s.intensity] || INTENSITY.normal}
要求：共 ${voice === 'dm' ? Math.max(n, 10) : n} 条顶层评论，内容要紧扣这句话和角色「${ex.charName}」，不要重复；${voice === 'dm' ? '' : '其中 2-3 条带 1-3 条 replies（楼中楼）。'}${authorLine}
likes 为整数，热评高、普通评论低，差距自然。
只输出 JSON，格式：
{${voice === 'x' ? '"charHandle":"角色handle",' : ''}${voice === 'xhs' ? '"title":"笔记标题","topics":["话题1","话题2","话题3"],' : ''}"comments":[{"nick":"昵称",${voice === 'x' ? '"handle":"英文handle",' : ''}"text":"评论内容",${voice === 'jj' ? '"tag":"分评 或 ' + chL + '",' : ''}"likes":12,"author":false,"replies":[{"nick":"昵称",${voice === 'x' ? '"handle":"handle",' : ''}"text":"回复内容","author":false}]}]}`;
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
        text: text.slice(0, 900), likes: Math.max(0, Math.round(Number(c.likes ?? c.like ?? 0) || 0)), author: !!(c.author || c.isAuthor),
        tag: String(c.tag ?? '').trim().slice(0, 12),
        replies: (Array.isArray(c.replies) ? c.replies : []).map((r, k) => normComment({ ...r, replies: [] }, k)).filter(Boolean).slice(0, 5),
    };
}
function parseComments(raw) {
    const j = looseJson(raw);
    let arr = null, handle = '', title = '', topics = [];
    if (Array.isArray(j)) arr = j; else if (j && typeof j === 'object') { arr = j.comments || j.data || j.list; handle = j.charHandle || j.handle || ''; title = String(j.title || '').trim().slice(0, 30); topics = (Array.isArray(j.topics) ? j.topics : []).map(x => String(x).replace(/^#/, '').trim().slice(0, 14)).filter(Boolean).slice(0, 6); }
    let list = Array.isArray(arr) ? arr.map(normComment).filter(Boolean) : [];
    if (!list.length) {
        // 兜底：一行一条「昵称：内容」
        list = String(raw).split('\n').map(l => l.replace(/^\s*[-*\d.、]+\s*/, '').match(/^(.{1,16}?)[：:]\s*(.{2,})$/)).filter(Boolean).map((m, i) => normComment({ nick: m[1], text: m[2] }, i)).filter(Boolean);
    }
    return { list, charHandle: String(handle).replace(/^@/, '').trim(), title, topics };
}
const BUSY = new Map(); // ex.id+voice -> status text
async function generateComments(ex, voice, onStatus) {
    const key = ex.id + ':' + voice; if (BUSY.has(key)) return;
    BUSY.set(key, '正在生成评论…'); onStatus?.();
    try {
        const { system, user } = buildPrompt(ex, voice);
        const raw = await llm(system, user, t => { BUSY.set(key, t); onStatus?.(); });
        const { list, charHandle, title, topics } = parseComments(raw);
        if (!list.length) throw new Error('没解析出评论，点「重新生成」再试一次');
        const fresh = CACHE.find(x => x.id === ex.id) || ex;
        fresh.comments = fresh.comments || {};
        fresh.comments[voice] = { list, at: Date.now(), charHandle, title, topics };
        await saveEx(fresh);
        toast(`已生成 ${list.length} 条${VOICES[voice]}评论，已存进书摘`, 'success');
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
    xVer: '<svg viewBox="0 0 22 22"><path class="sz-ver-b" fill="#1d9bf0" d="M20.4 11c0-1.4-.8-2.6-1.9-3.2.4-1.2.1-2.6-.8-3.5-.9-.9-2.3-1.2-3.5-.8C13.6 2.4 12.4 1.6 11 1.6S8.4 2.4 7.8 3.5c-1.2-.4-2.6-.1-3.5.8-.9.9-1.2 2.3-.8 3.5C2.4 8.4 1.6 9.6 1.6 11s.8 2.6 1.9 3.2c-.4 1.2-.1 2.6.8 3.5.9.9 2.3 1.2 3.5.8.6 1.1 1.8 1.9 3.2 1.9s2.6-.8 3.2-1.9c1.2.4 2.6.1 3.5-.8.9-.9 1.2-2.3.8-3.5 1.1-.6 1.9-1.8 1.9-3.2z"/><path class="sz-ver-c" fill="#fff" d="M9.6 14.9l-3.4-3.4 1.3-1.3 2.1 2.1 4.9-5.2 1.3 1.2z"/></svg>',
    nBack: '<svg viewBox="0 0 12 20"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M10 2L2 10l8 8"/></svg>',
    nShare: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>',
    nMore: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="7.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="16.5" cy="12" r="1.4" fill="currentColor"/></svg>',
    nList: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="6.5" r="2"/><circle cx="5" cy="12.5" r="2"/><circle cx="5" cy="18.5" r="2"/><path d="M10 6.5h10M10 12.5h10M10 18.5h10"/></g></svg>',
    nCam: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H7l1.5-2.5h7L17 7h2.5A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><circle cx="12" cy="13.2" r="3.6"/></g></svg>',
    nPen: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8.5 15.5l1-3 5-5 2 2-5 5z"/></g></svg>',
    nNew: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 13v6.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 19.5v-13A1.5 1.5 0 0 1 4.5 5H11"/><path d="M10 14l1-3.5L19.5 2 22 4.5l-8.5 8.5z"/></g></svg>',
    thumb: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M7 10v10H4V10zM7 10l4-7c1.6 0 2.6 1.2 2.2 2.8L12.6 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/></svg>',
    thumbD: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M7 14V4H4v10zM7 14l4 7c1.6 0 2.6-1.2 2.2-2.8L12.6 15H19a2 2 0 0 0 2-2.3l-1.2-7A2 2 0 0 0 17.8 4H7"/></svg>',
    play: '<svg viewBox="0 0 12 14"><path fill="currentColor" d="M1 1.2v11.6c0 .5.6.8 1 .5l9.2-5.8c.4-.3.4-.8 0-1.1L2 .7c-.4-.3-1 0-1 .5z"/></svg>',
    pqHeart: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    bubble: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 12a8 7 0 1 1 3.4 5.8L4 19.5l1-3.4A6.6 6.6 0 0 1 4 12z"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></g></svg>',
    redo: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6.5 3.5l3 .5 1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5.5 3c0 1-1 2-2 2C10.8 19.5 4.5 13.2 4.5 5.5c0-1 1-2 2-2z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v9M7.5 12h9"/></g></svg>',
    dbFace: '<svg viewBox="0 0 32 32"><defs><linearGradient id="szdbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fb2ff"/><stop offset="1" stop-color="#4e6ef6"/></linearGradient></defs><circle cx="16" cy="16" r="16" fill="url(#szdbg)"/><ellipse cx="16" cy="18" rx="10" ry="8.5" fill="#fff"/><circle cx="12.3" cy="17.3" r="1.6" fill="#1f2a44"/><circle cx="19.7" cy="17.3" r="1.6" fill="#1f2a44"/><path d="M13.6 21.2q2.4 1.8 4.8 0" fill="none" stroke="#1f2a44" stroke-width="1.3" stroke-linecap="round"/><path d="M9 9.5q2-4 4.5-1.6M23 9.5q-2-4-4.5-1.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></g></svg>',
    heart: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>',
};
function mdParas(t) { return String(t).split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`).join(''); }
function splitSubs(text, max = 17, maxLines = 9) {
    const t = String(text).replace(/[「」“”"『』]/g, '').replace(/\s+/g, ' ').trim();
    const parts = t.split(/(?<=[。！？!?…；;，,、—\n])/).map(x => x.trim()).filter(Boolean);
    const out = []; let cur = '';
    const push = x => { x = x.replace(/[，,。、；;]+$/, '').trim(); if (x) out.push(x); };
    for (let p of parts) {
        if (cur && Array.from(cur + p).length > max) { push(cur); cur = ''; }
        // 没有标点的超长句子硬切
        while (Array.from(cur + p).length > max * 1.5) { const a = Array.from(cur + p); push(a.slice(0, max).join('')); p = a.slice(max).join(''); cur = ''; }
        cur += p;
    }
    if (cur) push(cur);
    if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].replace(/[…。！？!?]+$/, '') + '……'; }
    return out.length ? out : [t];
}
// 角色大图（字幕 / 小红书封面）：摘录时存下的中图 > 原图地址 > 头像缩略图
function fullAvatarUrl(ex) {
    const src = String(ex.avatarSrc || '');
    const m = src.match(/[?&]type=(avatar|persona)&file=([^&#]+)/);
    if (m) return (m[1] === 'avatar' ? '/characters/' : '/User Avatars/') + m[2];
    if (src && !src.startsWith('data:') && !/thumbnail/i.test(src)) return src;
    if (ex.isUser) return '';
    try { const c = (ctx().characters || []).find(x => x?.name === ex.charName); if (c?.avatar && c.avatar !== 'none') return '/characters/' + encodeURIComponent(c.avatar); } catch (e) { /* */ }
    return '';
}
function bigAvatar(ex) { return ex.charPhoto || fullAvatarUrl(ex) || ex.charAvatar || ''; }
const REGIONS = ['江苏', '上海', '浙江', '广东', '北京', '四川', '湖北', '福建', '山东', '重庆'];
const FRIENDS = ['阿柚', 'Momo', '小林', '周周', '橘子汽水', 'Ray', '芒果布丁', '陈同学'];
function authorTag(voice) { return ['x', 'pyq', 'xhs'].includes(voice) ? '本人' : '作者'; }
function renderCard(ex, tplId, opt = {}) {
    const avS = ex.charAvatar || fullAvatarUrl(ex); // 旧摘录没存头像时用角色原图
    const s = S(); const t = tplOf(tplId); const r = rng(ex.id + t.id);
    const note = s.showNote && ex.note ? ex.note : '';
    const book = bookTitle(ex); const ch = chapLabel(ex); const chE = esc(ch);
    const cdata = t.voice ? (ex.comments?.[t.voice] || null) : null;
    const cms = commentsOf(ex, t.voice);
    const has = cms.length > 0; // 没有评论时不渲染任何评论区
    const nAll = cms.length + cms.reduce((a, c) => a + c.replies.length, 0);
    const d = new Date(ex.saidAt);
    let body = '';
    if (t.id === 'haitang') {
        let mins = 3;
        const cm = cms.map((c, i) => {
            mins += 2 + r() * 50;
            const rep = c.replies.length ? `<div class="ht-rs">${c.replies.map(x => `<div class="ht-r${x.author ? ' au' : ''}"><b>${esc(x.nick)}</b>${x.author ? '<em>作者</em>' : ''}：${esc(x.text)}</div>`).join('')}</div>` : '';
            return `<div class="ht-c">${cAv(c.nick, '', 'ht-av')}<div class="ht-cb"><div class="ht-cn"><b>${esc(c.nick)}</b>${c.author ? '<em>作者</em>' : ''}${i < 2 && c.likes > 0 ? '<span class="ht-hot">热评</span>' : ''}<span class="ht-fl">${i + 1}楼</span></div><div class="ht-ct">${esc(c.text)}</div>${rep}<div class="ht-cf"><span>${fmt(ex.saidAt + mins * 60e3, 'md')}</span><span class="ht-like">${SVG.heart}${c.likes}</span><span>回复</span></div></div></div>`;
        }).join('');
        body = `<div class="szc szc-ht">
<div class="ht-top"><span class="ht-logo">海棠</span><span class="ht-crumb">${esc(book)}${ch ? ` · ${chE}` : ''}</span></div>
<div class="ht-page">
${ch ? `<div class="ht-chap">${chE}</div>` : ''}
<div class="ht-who">${cAv(ex.charName, avS, 'ht-av ht-av-s')}<span>${esc(ex.charName)}</span><small>${fmt(ex.saidAt, 'cnt')}</small></div>
<div class="ht-text">${paras(ex.text)}</div>
${note ? `<div class="ht-note"><b>批注</b>${esc(note)}</div>` : ''}
<div class="ht-src">—— 摘自《${esc(book)}》</div>
</div>
${has ? `<div class="ht-cmh"><b>评论区</b><span>${nAll} 条</span><span class="ht-tab"><i class="on">最热</i><i>最新</i></span></div>
<div class="ht-cms">${cm}</div>` : ''}
<div class="ht-foot">海棠书摘 · ${fmt(ex.savedAt, 'dot')}</div>
</div>`;
    } else if (t.id === 'jjwxc') {
        let secs = 60;
        const cm = cms.map((c, i) => {
            secs += 40 + r() * 1800;
            const tag = c.tag || (r() < .3 ? '分评' : (ch || '本章'));
            const rep = c.replies.map(x => x.author
                ? `<div class="jj-au"><b>[作者回复]</b> ${esc(x.text)}</div>`
                : `<div class="jj-rp"><b>${esc(x.nick)}</b> 回复：${esc(x.text)}</div>`).join('');
            return `<div class="jj-c"><div class="jj-cm"><span class="jj-no">№${i + 1}</span> 网友：<b>${esc(c.nick)}</b><span class="jj-sc">打分：2</span></div>
<div class="jj-ct">${tag === '分评' ? `<span class="jj-tg fen">分评</span>` : ''}${esc(c.text)}</div>${rep}
<div class="jj-cf"><span>发表时间：${fmt(ex.saidAt + secs * 1000, 'full')}</span><span>所评章节：${esc(tag === '分评' ? (ch || '本章') : tag)}</span></div></div>`;
        }).join('');
        body = `<div class="szc szc-jj">
<div class="jj-top"><span class="jj-logo">晋江文学城</span><span class="jj-url">www.jjwxc.net</span></div>
<div class="jj-nav">首页 &gt; ${esc(book)}${ch ? ` &gt; ${chE}` : ''}</div>
<div class="jj-page">
<div class="jj-book">《${esc(book)}》</div>
${ch ? `<div class="jj-chap">${chE}</div>` : ''}
<div class="jj-info">作者：${esc(ex.charName)}　　发表时间：${fmt(ex.saidAt, 'full')}</div>
<div class="jj-text">${paras(ex.text)}</div>
<div class="jj-say"><div class="jj-say-h">作者有话要说：</div>${note ? esc(note) : '感谢在期间为我投出霸王票或灌溉营养液的小天使哦~<br>感谢投出地雷的小天使：一只鸽子 1个；'}</div>
<div class="jj-btns"><span>&lt; 上一章</span><span>目录</span><span>下一章 &gt;</span></div>
</div>
${has ? `<div class="jj-cmh"><b>读者评论</b><span>（本章共 ${cms.length} 条）</span><span class="jj-pin">[霸王票] [营养液]</span></div>
<div class="jj-cms">${cm}</div>` : ''}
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
            return `<div class="x-rp${isTop ? '' : ' sub'}">${cAv(nm, isChar ? avS : '', 'x-av x-av-r')}<div class="x-rb"><div class="x-rh"><b>${esc(nm)}</b>${isChar ? SVG.xVer : ''}<span>@${esc(hh)} · ${relTime(mins)}</span></div><div class="x-to">回复 <span>@${esc(isTop ? ch2 : (c._to || ch2))}</span></div><div class="x-rt">${esc(c.text)}</div>
<div class="x-ra"><span>${SVG.xReply}${isTop && c.replies?.length ? c.replies.length : ''}</span><span>${SVG.xRt}${lk > 30 ? kNum(lk / 8) : ''}</span><span>${SVG.xLike}${lk ? kNum(lk) : ''}</span><span>${SVG.xView}${kNum(lk * 23 + 40)}</span></div></div></div>`;
        };
        const cm = cms.map(c => {
            const h = c.handle || asciiHandle(c.nick, ex.id + c.nick);
            return `<div class="x-th">${rep(c, true)}${(c.replies || []).map(x => rep({ ...x, _to: h }, false)).join('')}</div>`;
        }).join('');
        body = `<div class="szc szc-x">
<div class="x-top"><span class="x-back">${SVG.nBack}</span><b>帖子</b></div>
<div class="x-post">
<div class="x-head">${cAv(ex.charName, avS, 'x-av')}<div class="x-id"><div><b>${esc(ex.charName)}</b>${SVG.xVer}</div><span>@${esc(ch2)}</span></div><span class="x-more">···</span></div>
<div class="x-text">${paras(ex.text)}</div>
<div class="x-time">${fmt(ex.saidAt, 'x')} · <b>${kNum(views)}</b> 查看</div>
<div class="x-stats"><span><b>${kNum(rts)}</b> 转帖</span><span><b>${kNum(quotes)}</b> 引用</span><span><b>${kNum(likes)}</b> 喜欢</span><span><b>${kNum(marks)}</b> 书签</span></div>
<div class="x-acts">${SVG.xReply}${SVG.xRt}${SVG.xLike}${SVG.xMark}${SVG.xShare}</div>
</div>
${note ? `<div class="x-note"><b>批注</b>${esc(note)}</div>` : ''}
${has ? `<div class="x-cms">${cm}</div>` : '<div class="x-end"></div>'}
</div>`;
    } else if (t.id === 'notes') {
        const tags = (ex.tags || []).map(x => `<span>#${esc(x)}</span>`).join(' ');
        const lines = String(ex.text).split(/\n+/).map(x => x.trim()).filter(Boolean);
        let title = '', rest = lines;
        if (s.ntTitle === 'first' && lines.length > 1) { title = lines[0]; rest = lines.slice(1); }
        else if (s.ntTitle === 'custom') title = String(s.ntTitleText || '').trim();
        body = `<div class="szc szc-nt">
<div class="nt-bar"><span class="nt-back">${SVG.nBack}<span>备忘录</span></span><span class="nt-ic">${SVG.nShare}${SVG.nMore}</span></div>
<div class="nt-date">${fmt(ex.saidAt, 'cnt')}</div>
<div class="nt-page">
${title ? `<div class="nt-title">${esc(title)}</div>` : ''}
<div class="nt-body">${rest.map(x => `<p>${esc(x)}</p>`).join('')}</div>
${note ? `<div class="nt-body nt-mine"><p>${esc(note)}</p></div>` : ''}
${tags ? `<div class="nt-tags">${tags}</div>` : ''}
<div class="nt-src">—— ${esc(ex.charName)}《${esc(book)}》${chE}</div>
</div>
<div class="nt-tool">${SVG.nList}${SVG.nCam}${SVG.nPen}${SVG.nNew}</div>
</div>`;
    } else if (t.id === 'book') {
        const pg = 12 + (hash(ex.id) % 280);
        body = `<div class="szc szc-bk">
<div class="bk-run"><span>${esc(book)}</span></div>
<div class="bk-text">${paras(ex.text)}</div>
${note ? `<div class="bk-note">${esc(note)}</div>` : ''}
<div class="bk-src">—— ${esc(ex.charName)}　${fmt(ex.saidAt, 'cn')}</div>
<div class="bk-pg">${pg}</div>
</div>`;
    } else if (t.id === 'wyy') {
        const region = REGIONS[hash(ex.id) % REGIONS.length];
        const hotLikes = Math.max(cms.reduce((a, c) => a + c.likes, 0) * (2 + r() * 3), 3000 + r() * 60000);
        const total = Math.round(hotLikes / (4 + r() * 6)) + nAll;
        let days = 0;
        const row = (nm, src, txt, likes, when, extra, cls) => `<div class="wy-c${cls ? ' ' + cls : ''}">${cAv(nm, src, 'wy-av')}<div class="wy-cb"><div class="wy-ch"><div class="wy-cn"><b>${esc(nm)}</b><small>${when}</small></div><span class="wy-like${cls === 'wy-hot' ? ' on' : ''}">${likes ? kNum(likes) : ''}${SVG.thumb}</span></div><div class="wy-ct">${txt}</div>${extra || ''}</div></div>`;
        const cm = cms.map(c => {
            days += r() * 6;
            const rp = c.replies.length ? `<div class="wy-rs">${c.replies.slice(0, 2).map(x => `<p><b>${esc(x.nick)}</b>：${esc(x.text)}</p>`).join('')}${c.replies.length > 2 ? `<span>共${c.replies.length}条回复 &gt;</span>` : ''}</div>` : '';
            return row(c.nick, '', esc(c.text), c.likes, `${fmt(Math.min(ex.saidAt + days * 864e5, Math.max(ex.saidAt, ex.savedAt || 0, Date.now())), 'cn')} · ${REGIONS[(hash(c.nick) >>> 3) % REGIONS.length]}`, rp, '');
        }).join('');
        const mine = note ? row(userName(), '', esc(note), 0, `${fmt(ex.savedAt, 'cn')}`, '', 'wy-mine') : '';
        body = `<div class="szc szc-wy">
<div class="wy-bar"><span class="wy-back">${SVG.nBack}</span><b>评论(${kNum(total)})</b><span class="wy-sh">${SVG.nShare}</span></div>
<div class="wy-song"><span class="wy-cover">${avS ? `<img src="${esc(avS)}" alt="">` : `<i>♪</i>`}</span><div class="wy-si"><b>${esc(book)}${ch ? ` · ${chE}` : ''}</b><small>${esc(ex.charName)}</small></div><span class="wy-play">${SVG.play}</span></div>
<div class="wy-tabs"><b>评论区</b><span><i class="on">推荐</i><i>最热</i><i>最新</i></span></div>
${row(ex.charName, avS, paras(ex.text), hotLikes, `${fmt(ex.saidAt, 'cn')} · ${region}`, has || note ? `<div class="wy-more">${nAll + (note ? 1 : 0)}条回复 &gt;</div>` : '', 'wy-hot')}
${has || note ? `<div class="wy-sec">回复 ${nAll + (note ? 1 : 0)}</div><div class="wy-cms">${mine}${cm}</div>` : ''}
<div class="wy-in"><span>${SVG.pen}<i>听说爱评论的人，运气都不错</i></span></div>
</div>`;
    } else if (t.id === 'pyq') {
        const nameOf = c => c.author ? ex.charName : c.nick;
        const likers = [...new Set([...cms.map(nameOf), ...FRIENDS.filter(() => r() < .45)])].slice(0, 12);
        const rows = [];
        if (note) rows.push(`<p><b>${esc(userName())}</b>：${esc(note)}</p>`);
        cms.forEach(c => { rows.push(`<p><b>${esc(nameOf(c))}</b>：${esc(c.text)}</p>`); c.replies.forEach(x => rows.push(`<p><b>${esc(nameOf(x))}</b> 回复 <b>${esc(nameOf(c))}</b>：${esc(x.text)}</p>`)); });
        body = `<div class="szc szc-pq">
<div class="pq-bar"><span class="pq-back">${SVG.nBack}</span><b>详情</b><span class="pq-more">···</span></div>
<div class="pq-post">
${cAv(ex.charName, avS, 'pq-av')}
<div class="pq-main">
<div class="pq-nick">${esc(ex.charName)}</div>
<div class="pq-text">${paras(ex.text)}</div>
<div class="pq-meta"><span>${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}</span><span class="pq-op"><i></i><i></i></span></div>
${has || note ? `<div class="pq-box">${has && likers.length ? `<div class="pq-likes">${SVG.pqHeart}<span>${likers.map(esc).join('，')}</span></div>` : ''}<div class="pq-cms">${rows.join('')}</div></div>` : ''}
</div>
</div>
</div>`;
    } else if (t.id === 'xhs') {
        const lines = String(ex.text).split(/\n+/).map(x => x.trim()).filter(Boolean);
        const title = (cdata?.title || '').trim() || (lines.length < 2 ? '' : Array.from(lines[0] || '').length > 20 ? Array.from(lines[0]).slice(0, 18).join('') + '…' : (lines[0] || ''));
        const topics = (cdata?.topics?.length ? cdata.topics : (ex.tags || [])).slice(0, 5);
        const region = REGIONS[hash(ex.id) % REGIONS.length];
        const sumL = cms.reduce((a, c) => a + c.likes, 0);
        const likes = Math.max(sumL * (6 + r() * 6), 300 + r() * 3000), favs = likes * (.3 + r() * .4);
        const photo = bigAvatar(ex);
        let mins = 2;
        const one = (c, sub) => {
            mins += 3 + r() * 300;
            const nm = c.author ? ex.charName : c.nick;
            return `<div class="xh-c${sub ? ' sub' : ''}">${cAv(nm, c.author ? avS : '', 'xh-cav')}<div class="xh-cb"><div class="xh-cn">${esc(nm)}${c.author ? '<em>作者</em>' : ''}</div><div class="xh-ct">${esc(c.text)}</div><div class="xh-cf">${fmt(ex.saidAt + mins * 60e3, 'md').slice(0, 5)} ${REGIONS[(hash(nm) >>> 3) % REGIONS.length]}<span>回复</span></div></div><span class="xh-cl">${SVG.heart}<small>${c.likes || ''}</small></span></div>`;
        };
        const qShort = Array.from(String(ex.text).replace(/\s+/g, ' ')).slice(0, 70).join('') + (Array.from(ex.text).length > 70 ? '…' : '');
        body = `<div class="szc szc-xh">
<div class="xh-bar"><span class="xh-back">${SVG.nBack}</span>${cAv(ex.charName, avS, 'xh-av')}<b>${esc(ex.charName)}</b><span class="xh-follow">关注</span><span class="xh-share">${SVG.nShare}</span></div>
${photo ? `<div class="xh-cover xh-photo"><img class="szc-photo" src="${esc(photo)}" alt=""></div>` : `<div class="xh-cover"><div class="xh-cq">${esc(qShort)}</div><div class="xh-cs">— ${esc(ex.charName)}</div></div>`}
<div class="xh-dots"><i class="on"></i><i></i><i></i></div>
<div class="xh-body">
${title ? `<div class="xh-title">${esc(title)}</div>` : ''}
<div class="xh-desc">${paras(ex.text)}${note ? `<p class="xh-note">${esc(note)}</p>` : ''}</div>
${topics.length ? `<div class="xh-tags">${topics.map(x => `<span>#${esc(String(x).replace(/^#/, ''))}</span>`).join('')}</div>` : ''}
<div class="xh-date">${ch ? `${chE} · ` : ''}编辑于 ${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${region}</div>
</div>
${has ? `<div class="xh-cmh">共 ${nAll} 条评论</div><div class="xh-cms">${cms.map(c => one(c, false) + c.replies.map(x => one(x, true)).join('')).join('')}</div>` : ''}
<div class="xh-foot"><span class="xh-in">${SVG.pen}说点什么...</span><span>${SVG.heart}${kNum(likes)}</span><span>${SVG.star}${kNum(favs)}</span><span>${SVG.bubble}${has ? nAll : '评论'}</span></div>
</div>`;
    } else if (t.id === 'wxds') {
        const marks = 80 + (hash(ex.id + 'm') % 4200);
        let days = 0;
        const cm = cms.map(c => {
            days += r() * 20;
            const rp = c.replies.length ? `<div class="wd-rs">${c.replies.map(x => `<p><b>${esc(x.nick)}</b>：${esc(x.text)}</p>`).join('')}</div>` : '';
            return `<div class="wd-c">${cAv(c.nick, '', 'wd-av')}<div class="wd-cb"><div class="wd-cn"><b>${esc(c.nick)}</b><small>${fmt(ex.saidAt + days * 864e5, 'cn')}</small></div><div class="wd-ct">${esc(c.text)}</div>${rp}<div class="wd-cf"><span>${SVG.thumb}${c.likes || '赞'}</span><span>${SVG.bubble}${c.replies.length || '回复'}</span></div></div></div>`;
        }).join('');
        body = `<div class="szc szc-wd">
<div class="wd-bar"><span>${esc(book)}</span><span>${chE}</span></div>
<div class="wd-page">
<div class="wd-text">${String(ex.text).split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p><span class="wd-ul">${esc(x)}</span></p>`).join('')}</div>
<div class="wd-cnt">${kNum(marks)} 人划线</div>
${note ? `<div class="wd-mine"><div class="wd-mh">${SVG.pen}我的想法</div>${esc(note)}</div>` : ''}
</div>
${has ? `<div class="wd-cms"><div class="wd-cmh"><b>热门想法</b><span>${nAll}</span></div>${cm}</div>` : ''}
<div class="wd-book"><span class="wd-cover"><b>${esc(Array.from(book).slice(0, 6).join(''))}</b></span><div class="wd-bi"><b>${esc(book)}</b><small>${esc(ex.charName)} 著</small></div><span class="wd-read">阅读</span></div>
</div>`;
    } else if (t.id === 'movie') {
        const subs = splitSubs(ex.text, 17, 9);
        const n = subs.length; const fs = n <= 2 ? 18 : n <= 4 ? 16.5 : n <= 6 ? 15.5 : 14.5;
        const photo = bigAvatar(ex);
        const dms = [];
        cms.forEach(c => { dms.push(c.text); c.replies.forEach(x => dms.push(x.text)); });
        // 弹幕：按行排，记录每行已占到的位置，避免互相重叠
        const lane = (list, rowsN, top) => { const cur = Array.from({ length: rowsN }, () => Math.round(r() * 90 - 10)); return list.map((x, i) => { const k = i % rowsN; const t = Array.from(x).slice(0, 16).join(''); const left = cur[k]; cur[k] += Array.from(t).length * 14 + 28 + Math.round(r() * 40); return `<span class="${r() < .18 ? 'hl' : ''}" style="top:${top + k * 23}px;left:${left}px">${esc(t)}</span>`; }).join(''); };
        const tc = hash(ex.id + 'tc'); const tcs = `${pad(Math.floor(tc % 2) + 0)}:${pad(tc % 60)}:${pad((tc >>> 6) % 60)}`;
        body = `<div class="szc szc-mv">
<div class="mv-frame">
<div class="mv-scene">${photo ? `<img class="mv-img szc-photo" src="${esc(photo)}" alt="">` : '<i class="mv-glow"></i>'}<i class="mv-vig"></i><i class="mv-shade"></i></div>
${has ? `<div class="mv-dm">${lane(dms.slice(0, 10), 4, 14)}</div>` : ''}
<div class="mv-subs" style="font-size:${fs}px">${subs.map(x => `<p>${esc(x)}</p>`).join('')}</div>
</div>
<div class="mv-cap"><span>《${esc(book)}》${chE}</span><span>${esc(ex.charName)}</span><span>${tcs}</span></div>
${note ? `<div class="mv-note">${esc(note)}</div>` : ''}
</div>`;
    } else if (t.id === 'letter') {
        body = `<div class="szc szc-lt"><div class="lt-paper"><div class="lt-lines">
<p class="lt-to">见字如面：</p>
${String(ex.text).split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p class="lt-p">${esc(x)}</p>`).join('')}
${note ? `<p class="lt-ps">附：${esc(note)}</p>` : ''}
<p class="lt-blank"></p>
<p class="lt-sign">${esc(ex.charName)}</p>
<p class="lt-sign lt-date">${fmt(ex.saidAt, 'cn')}</p>
</div></div></div>`;
    } else if (t.id === 'doubao') {
        const um = cms.find(c => /^(用户|我)$/.test(c.nick));
        const sugg = cms.filter(c => /追问/.test(c.nick)).slice(0, 3);
        const av = (cls) => cAv(ex.charName, avS, cls);
        const uB = txt => `<div class="db-u"><div class="db-ub">${txt}</div></div>`;
        const aB = (txt, acts) => `<div class="db-a">${av('db-aav')}<div class="db-am"><div class="db-ab">${txt}</div>${acts ? `<div class="db-acts">${SVG.copy}${SVG.redo}${SVG.thumb}${SVG.thumbD}${SVG.nShare}</div>` : ''}</div></div>`;
        const chat = ex.isUser
            ? uB(paras(ex.text)) + (note ? aB(`<p>${esc(note)}</p>`, true) : '')
            : (um ? uB(esc(um.text)) : '') + aB(paras(ex.text), true) + (note ? uB(esc(note)) : '');
        body = `<div class="szc szc-db">
<div class="db-bar"><span class="db-back">${SVG.nBack}</span>${av('db-av')}<div class="db-id"><b>${esc(ex.charName)}</b><small>内容由 AI 生成</small></div><span class="db-ic">${SVG.phone}${SVG.nMore}</span></div>
<div class="db-chat">
<div class="db-time">${fmt(ex.saidAt, 'md').slice(6)}</div>
${chat}
${sugg.length ? `<div class="db-sg">${sugg.map(x => `<span>${esc(x.text)}<i>→</i></span>`).join('')}</div>` : ''}
</div>
<div class="db-in"><span class="db-in-c">${SVG.nCam}</span><span class="db-in-t">发消息...</span><span class="db-in-v">${SVG.mic}</span><span class="db-in-p">${SVG.plus}</span></div>
</div>`;
    } else { // custom
        const o = custOpt(); const vc = t.voice; const showCm = has && o.comments;
        const head = o.avatar || o.name || o.date;
        const cm = cms.map(c => {
            const nm = c.author && ['x', 'pyq', 'xhs'].includes(vc) ? ex.charName : c.nick;
            return `<div class="cu-c">${o.avatar ? cAv(nm, c.author ? avS : '', 'cu-cav') : ''}<div class="cu-cb"><div class="cu-cn"><b>${esc(nm)}</b>${c.author ? `<em>${authorTag(vc)}</em>` : ''}${c.likes ? `<small>♡ ${kNum(c.likes)}</small>` : ''}</div><div class="cu-ct">${esc(c.text)}</div>${c.replies.length ? `<div class="cu-rs">${c.replies.map(x => `<p><b>${esc(x.author && ['x', 'pyq', 'xhs'].includes(vc) ? ex.charName : x.nick)}</b>${x.author ? `<em>${authorTag(vc)}</em>` : ''}：${esc(x.text)}</p>`).join('')}</div>` : ''}</div></div>`;
        }).join('');
        const srcBits = [o.src ? `《${esc(book)}》` : '', o.chapter ? chE : ''].filter(Boolean).join(' ');
        body = `<div class="szc szc-cu${o.align === 'center' ? ' cu-center' : ''}${CUST_BG && o.bgImg !== false ? ' cu-hasbg' : ''}">
<div class="cu-card">
${head ? `<div class="cu-head">${o.avatar ? cAv(ex.charName, avS, 'cu-av') : ''}<div class="cu-id">${o.name ? `<b>${esc(ex.charName)}</b>` : ''}${o.date ? `<small>${fmt(ex.saidAt, 'cnt')}</small>` : ''}</div></div>` : ''}
${o.quote ? '<div class="cu-q">“</div>' : ''}
<div class="cu-text">${paras(ex.text)}</div>
${note ? `<div class="cu-note">${esc(note)}</div>` : ''}
${srcBits ? `<div class="cu-src">—— ${srcBits}</div>` : ''}
</div>
${showCm ? `<div class="cu-cms"><div class="cu-cmh">评论 · ${nAll}</div>${cm}</div>` : ''}
</div>`;
    }
    return body;
}

/* 卡片样式：预览注入到页面，导出时原样嵌进 SVG */
const CARD_CSS = `
.szc{width:${CARD_W}px;box-sizing:border-box;position:relative;overflow:hidden;font-size:15px;line-height:1.6;color:var(--c-tx,#1f2329);background:var(--c-pa,#fff);text-align:left;
 font-family:var(--szf,-apple-system,"SF Pro Text","PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif),"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji";
 -webkit-font-smoothing:antialiased;word-break:break-word;overflow-wrap:anywhere;letter-spacing:0;text-transform:none;text-shadow:none;}
.szc *{box-sizing:border-box;margin:0;padding:0;border:0;font:inherit;color:inherit;line-height:inherit;text-shadow:none;letter-spacing:inherit;}
.szc svg{display:inline-block;flex:none;}
.szc p{margin:0;}
.szc b{font-weight:700;}
.szc img{display:block;width:100%;height:100%;object-fit:cover;max-width:none;}
.szc .szc-av-i,.szc [class$="av"] i,.szc [class*="av "] i,.szc [class*="-av"] i,.szc [class*="cav"] i{display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-style:normal;font-weight:600;}
/* 海棠 */
.szc-ht{background:var(--c-pa);}
.szc-ht .ht-top{display:flex;align-items:center;gap:8px;padding:12px 18px;background:linear-gradient(180deg,var(--c-bgl),var(--c-bg));border-bottom:1px solid var(--c-bgline);}
.szc-ht .ht-logo{font-size:13px;font-weight:700;color:var(--c-onac);background:var(--c-ac);border-radius:5px;padding:1px 7px;letter-spacing:1px;}
.szc-ht .ht-crumb{font-size:12px;color:var(--c-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-ht .ht-page{padding:20px 22px 18px;background:var(--c-pa);}
.szc-ht .ht-chap{font-size:19px;font-weight:700;text-align:center;color:var(--c-tx);letter-spacing:2px;}
.szc-ht .ht-who{display:flex;align-items:center;justify-content:center;gap:6px;margin:8px 0 16px;font-size:12px;color:var(--c-sub);}
.szc-ht .ht-who span{color:var(--c-tx2);font-weight:600;}
.szc-ht .ht-av{width:36px;height:36px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-ht .ht-av i{font-size:15px;}
.szc-ht .ht-av-s{width:20px;height:20px;}
.szc-ht .ht-av-s i{font-size:10px;}
.szc-ht .ht-text{font-size:16px;line-height:1.95;color:var(--c-tx);}
.szc-ht .ht-text p{text-indent:2em;margin-bottom:6px;}
.szc-ht .ht-note{margin-top:12px;padding:9px 12px;border-radius:8px;background:var(--c-ac06);font-size:13px;color:var(--c-tx2);line-height:1.6;}
.szc-ht .ht-note b{color:var(--c-acT);margin-right:6px;}
.szc-ht .ht-src{margin-top:12px;text-align:right;font-size:12.5px;color:var(--c-sub);}
.szc-ht .ht-cmh{display:flex;align-items:center;gap:6px;padding:12px 18px;border-top:8px solid var(--c-bg);border-bottom:1px solid var(--c-cline);background:var(--c-cm);}
.szc-ht .ht-cmh b{font-size:15px;}
.szc-ht .ht-cmh>span{font-size:12px;color:var(--c-sub);}
.szc-ht .ht-tab{margin-left:auto;display:flex;gap:10px;font-size:12px;}
.szc-ht .ht-tab i{font-style:normal;color:var(--c-sub);}
.szc-ht .ht-tab i.on{color:var(--c-acT);font-weight:700;}
.szc-ht .ht-cms{padding:0 18px;background:var(--c-cm);}
.szc-ht .ht-c{display:flex;gap:10px;padding:13px 0;border-bottom:1px solid var(--c-cline);}
.szc-ht .ht-c:last-child{border-bottom:0;}
.szc-ht .ht-cb{flex:1;min-width:0;}
.szc-ht .ht-cn{display:flex;align-items:center;gap:5px;font-size:13px;line-height:1.4;}
.szc-ht .ht-cn b{color:var(--c-tx2);font-weight:600;}
.szc-ht em{font-style:normal;font-size:10px;line-height:1;padding:2px 4px;border-radius:3px;background:var(--c-ac12);color:var(--c-acT);font-weight:600;margin-left:2px;}
.szc-ht .ht-hot{font-size:10px;line-height:1;padding:2px 4px;border-radius:3px;border:1px solid var(--c-ac45);color:var(--c-acT);}
.szc-ht .ht-fl{margin-left:auto;font-size:11px;color:var(--c-sub);}
.szc-ht .ht-ct{font-size:14.5px;line-height:1.65;margin-top:4px;color:var(--c-tx);}
.szc-ht .ht-rs{margin-top:8px;background:var(--c-csoft);border-radius:6px;padding:7px 10px;}
.szc-ht .ht-r{font-size:13px;line-height:1.6;color:var(--c-tx2);padding:2px 0;}
.szc-ht .ht-r b{color:var(--c-tx2);font-weight:600;}
.szc-ht .ht-r.au b{color:var(--c-acT);}
.szc-ht .ht-cf{display:flex;gap:16px;margin-top:7px;font-size:11.5px;color:var(--c-sub);align-items:center;}
.szc-ht .ht-like{display:flex;align-items:center;gap:3px;margin-left:auto;}
.szc-ht .ht-like svg{width:13px;height:13px;}
.szc-ht .ht-foot{text-align:center;font-size:11px;color:var(--c-sub);padding:12px 0 16px;letter-spacing:1px;background:var(--c-bgxl);border-top:1px solid var(--c-line);}
/* 晋江 */
.szc-jj{background:var(--c-pa);font-family:var(--szf,"PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-jj .jj-top{display:flex;align-items:baseline;gap:8px;padding:11px 16px;background:linear-gradient(180deg,var(--c-bgl),var(--c-bg));border-bottom:2px solid var(--c-ac70);}
.szc-jj .jj-logo{font-size:17px;font-weight:700;color:var(--c-bgT);letter-spacing:1px;}
.szc-jj .jj-url{font-size:11px;color:var(--c-sub);}
.szc-jj .jj-nav{font-size:11.5px;color:var(--c-sub);padding:7px 16px;background:var(--c-bgxl);border-bottom:1px dashed var(--c-bgline);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-jj .jj-page{padding:16px 18px 14px;}
.szc-jj .jj-book{text-align:center;font-size:13px;color:var(--c-sub);}
.szc-jj .jj-chap{text-align:center;font-size:20px;font-weight:700;color:var(--c-tx);margin-top:4px;}
.szc-jj .jj-info{text-align:center;font-size:11px;color:var(--c-sub);margin:6px 0 14px;padding-bottom:10px;border-bottom:1px solid var(--c-line);}
.szc-jj .jj-text{font-size:16px;line-height:2;color:var(--c-tx);}
.szc-jj .jj-text p{text-indent:2em;margin-bottom:4px;}
.szc-jj .jj-say{margin-top:16px;padding:10px 12px;border:1px dashed var(--c-ac70);background:var(--c-ac06);border-radius:4px;font-size:13px;color:var(--c-acT);line-height:1.7;}
.szc-jj .jj-say-h{font-weight:700;margin-bottom:3px;}
.szc-jj .jj-btns{display:flex;justify-content:space-between;margin-top:14px;font-size:12.5px;color:var(--c-acT);}
.szc-jj .jj-btns span{padding:4px 12px;border:1px solid var(--c-ac25);border-radius:3px;background:var(--c-pa);}
.szc-jj .jj-cmh{display:flex;align-items:baseline;gap:4px;padding:10px 16px;background:var(--c-bgl);border-top:1px solid var(--c-ac25);border-bottom:1px solid var(--c-ac25);}
.szc-jj .jj-cmh b{font-size:14.5px;color:var(--c-acT);}
.szc-jj .jj-cmh>span{font-size:11.5px;color:var(--c-sub);}
.szc-jj .jj-pin{margin-left:auto;color:var(--c-acT) !important;}
.szc-jj .jj-cms{padding:0 16px;background:var(--c-cm);}
.szc-jj .jj-c{padding:11px 0;border-bottom:1px dashed var(--c-cline);}
.szc-jj .jj-c:last-child{border-bottom:0;}
.szc-jj .jj-cm{font-size:12px;color:var(--c-sub);display:flex;align-items:baseline;gap:2px;flex-wrap:wrap;}
.szc-jj .jj-no{color:var(--c-acT);font-weight:700;margin-right:4px;}
.szc-jj .jj-cm b{color:var(--c-link);font-weight:600;}
.szc-jj .jj-sc{margin-left:auto;color:var(--c-sub);}
.szc-jj .jj-ct{font-size:14.5px;line-height:1.7;color:var(--c-tx);margin-top:5px;}
.szc-jj .jj-tg{display:inline-block;font-size:10.5px;line-height:1;padding:3px 5px;border-radius:3px;margin-right:6px;vertical-align:2px;}
.szc-jj .jj-tg.fen{background:var(--c-ac12);color:var(--c-acT);border:1px solid var(--c-ac25);}
.szc-jj .jj-au{margin-top:7px;padding:7px 10px;background:var(--c-cac06);border-left:3px solid var(--c-ac70);font-size:13px;line-height:1.6;color:var(--c-acT);}
.szc-jj .jj-rp{margin-top:6px;padding:6px 10px;background:var(--c-csoft);font-size:13px;line-height:1.6;color:var(--c-tx2);}
.szc-jj .jj-rp b{color:var(--c-link);font-weight:600;}
.szc-jj .jj-cf{display:flex;justify-content:space-between;gap:8px;margin-top:6px;font-size:10.5px;color:var(--c-sub);}
.szc-jj .jj-foot{text-align:center;font-size:11px;color:var(--c-sub);padding:11px 0 14px;background:var(--c-bgxl);border-top:1px solid var(--c-bgline);}
/* X */
.szc-x{background:var(--c-pa);color:var(--c-tx);font-family:var(--szf,-apple-system,"SF Pro Text","Segoe UI",Roboto,"PingFang SC","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-x .x-top{display:flex;align-items:center;gap:26px;padding:10px 16px;font-size:17px;background:var(--c-bg);}
.szc-x .x-back{width:20px;height:20px;display:flex;align-items:center;justify-content:center;}
.szc-x .x-back svg{width:10px;height:17px;}
.szc-x .x-post{padding:4px 16px 0;border-bottom:1px solid var(--c-line);}
.szc-x .x-head{display:flex;align-items:center;gap:10px;}
.szc-x .x-av{width:42px;height:42px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-x .x-av i{font-size:17px;}
.szc-x .x-av-r{width:36px;height:36px;}
.szc-x .x-av-r i{font-size:14px;}
.szc-x .x-id{flex:1;min-width:0;line-height:1.3;}
.szc-x .x-id div{display:flex;align-items:center;gap:3px;font-size:15px;}
.szc-x .x-id b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-x svg{width:16px;height:16px;}
.szc-x .x-id span{font-size:14px;color:var(--c-sub);}
.szc-x .x-more{color:var(--c-sub);font-weight:700;letter-spacing:1px;align-self:flex-start;}
.szc-x .x-text{font-size:17px;line-height:1.5;margin-top:12px;}
.szc-x .x-text p+p{margin-top:8px;}
.szc-x .x-time{font-size:14px;color:var(--c-sub);margin:14px 0 12px;}
.szc-x .x-time b{color:var(--c-tx);}
.szc-x .x-stats{display:flex;flex-wrap:wrap;gap:4px 16px;padding:11px 0;border-top:1px solid var(--c-line);font-size:14px;color:var(--c-sub);}
.szc-x .x-stats b{color:var(--c-tx);}
.szc-x .x-acts{display:flex;justify-content:space-between;padding:10px 6px;border-top:1px solid var(--c-line);color:var(--c-sub);}
.szc-x .x-acts svg{width:21px;height:21px;}
.szc-x .x-note{margin:10px 16px 0;padding:9px 12px;border-radius:12px;border:1px solid var(--c-line2);background:var(--c-csoft);font-size:13.5px;color:var(--c-tx2);}
.szc-x .x-note b{color:var(--c-ac);margin-right:6px;}
.szc-x .x-end{height:12px;}
.szc-x .x-cms{padding-bottom:6px;background:var(--c-cm);}
.szc-x .x-th{border-bottom:1px solid var(--c-cline);padding:2px 0;}
.szc-x .x-th:last-child{border-bottom:0;}
.szc-x .x-rp{display:flex;gap:10px;padding:10px 16px;}
.szc-x .x-rp.sub{position:relative;}
.szc-x .x-rp.sub::before{content:"";position:absolute;left:33px;top:-6px;height:14px;width:2px;background:var(--c-line2);}
.szc-x .x-rb{flex:1;min-width:0;}
.szc-x .x-rh{display:flex;align-items:center;gap:3px;font-size:14.5px;line-height:1.3;}
.szc-x .x-rh b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;}
.szc-x .x-rh span{color:var(--c-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;margin-left:2px;}
.szc-x .x-to{font-size:13.5px;color:var(--c-sub);margin-top:1px;}
.szc-x .x-to span{color:var(--c-ac);}
.szc-x .x-rt{font-size:15px;line-height:1.45;margin-top:2px;}
.szc-x .x-ra{display:flex;justify-content:space-between;margin-top:8px;padding-right:18px;color:var(--c-sub);font-size:12.5px;}
.szc-x .x-ra span{display:flex;align-items:center;gap:4px;min-width:40px;}
.szc-x .x-ra svg{width:16px;height:16px;}
.szc .sz-ver-b{fill:var(--c-ac);}
.szc .sz-ver-c{fill:var(--c-onac);}
/* iPhone 备忘录：正文 ≈ iOS 17pt 在 390 宽屏上的比例 */
.szc-nt{background:var(--c-pa);color:var(--c-tx);font-family:var(--szf,-apple-system,"SF Pro Text","SF Pro Display","PingFang SC","Helvetica Neue","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-nt .nt-bar{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 6px 8px;color:var(--c-ac);}
.szc-nt .nt-back{display:flex;align-items:center;gap:5px;font-size:16px;}
.szc-nt .nt-back svg{width:11px;height:18px;}
.szc-nt .nt-ic{display:flex;gap:18px;}
.szc-nt .nt-ic svg{width:21px;height:21px;}
.szc-nt .nt-date{text-align:center;font-size:12px;color:var(--c-sub);padding:2px 0 8px;}
.szc-nt .nt-page{padding:2px 20px 24px;min-height:240px;}
.szc-nt .nt-title{font-size:20px;font-weight:700;line-height:1.35;margin-bottom:8px;}
.szc-nt .nt-body{font-size:15.5px;line-height:1.6;}
.szc-nt .nt-body p+p{margin-top:7px;}
.szc-nt .nt-mine{margin-top:14px;color:var(--c-tx2);}
.szc-nt .nt-tags{margin-top:10px;font-size:15px;color:var(--c-ac);display:flex;flex-wrap:wrap;gap:4px 10px;}
.szc-nt .nt-src{margin-top:16px;font-size:13.5px;color:var(--c-sub);}
.szc-nt .nt-tool{display:flex;justify-content:space-between;padding:11px 26px 14px;color:var(--c-ac);border-top:.5px solid var(--c-line2);background:var(--c-bg);}
.szc-nt .nt-tool svg{width:22px;height:22px;}
/* 纸质书页 */
.szc-bk{background:var(--c-pa);color:var(--c-tx);padding:30px 30px 22px;font-family:var(--szf,"Songti SC","STSong","Noto Serif SC","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif),"Apple Color Emoji","Noto Color Emoji";
 background-image:linear-gradient(90deg,rgba(0,0,0,.035),rgba(0,0,0,0) 14px);}
.szc-bk .bk-run{text-align:center;font-size:11px;color:var(--c-sub);letter-spacing:3px;margin-bottom:28px;position:relative;}
.szc-bk .bk-run span{background:var(--c-pa);padding:0 10px;position:relative;}
.szc-bk .bk-run::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:1px solid var(--c-ac70);}
.szc-bk .bk-text{font-size:17px;line-height:2.05;text-align:justify;}
.szc-bk .bk-text p{text-indent:2em;}
.szc-bk .bk-note{margin-top:18px;padding-left:12px;border-left:2px solid var(--c-ac);font-size:13px;line-height:1.8;color:var(--c-tx2);}
.szc-bk .bk-src{margin-top:22px;text-align:right;font-size:13.5px;color:var(--c-tx2);letter-spacing:1px;}
.szc-bk .bk-pg{margin-top:30px;text-align:center;font-size:12px;color:var(--c-sub);letter-spacing:2px;}
/* 网易云音乐 · 评论区 */
.szc-wy{background:var(--c-pa);font-family:var(--szf,-apple-system,"PingFang SC","Helvetica Neue","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-wy .wy-bar{display:flex;align-items:center;gap:14px;padding:12px 16px;font-size:16.5px;}
.szc-wy .wy-bar b{flex:1;font-weight:600;}
.szc-wy .wy-back svg{width:10px;height:17px;display:block;}
.szc-wy .wy-sh svg{width:20px;height:20px;display:block;color:var(--c-tx2);}
.szc-wy .wy-song{display:flex;align-items:center;gap:11px;margin:0 14px;padding:10px;border-radius:12px;background:var(--c-bg);}
.szc-wy .wy-cover{width:44px;height:44px;border-radius:8px;overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--c-ac45),var(--c-ac));color:var(--c-onac);font-size:20px;}
.szc-wy .wy-cover i{font-style:normal;}
.szc-wy .wy-si{flex:1;min-width:0;line-height:1.35;}
.szc-wy .wy-si b{display:block;font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-wy .wy-si small{display:block;font-size:12px;color:var(--c-sub);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-wy .wy-play{width:28px;height:28px;border-radius:50%;border:1.5px solid var(--c-ac);color:var(--c-ac);display:flex;align-items:center;justify-content:center;flex:none;}
.szc-wy .wy-play svg{width:11px;height:11px;margin-left:2px;}
.szc-wy .wy-tabs{display:flex;align-items:center;justify-content:space-between;padding:16px 16px 4px;}
.szc-wy .wy-tabs b{font-size:16px;}
.szc-wy .wy-tabs span{display:flex;gap:4px;font-size:12.5px;color:var(--c-sub);}
.szc-wy .wy-tabs i{font-style:normal;padding:0 5px;}
.szc-wy .wy-tabs i+i{border-left:1px solid var(--c-line2);}
.szc-wy .wy-tabs i.on{color:var(--c-tx);font-weight:600;}
.szc-wy .wy-c{display:flex;gap:10px;padding:12px 16px;}
.szc-wy .wy-cms .wy-c{padding:12px 0;border-bottom:1px solid var(--c-cline);}
.szc-wy .wy-cms .wy-c:last-child{border-bottom:0;}
.szc-wy .wy-av{width:36px;height:36px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-wy .wy-av i{font-size:14px;}
.szc-wy .wy-cb{flex:1;min-width:0;}
.szc-wy .wy-ch{display:flex;align-items:flex-start;gap:8px;}
.szc-wy .wy-cn{flex:1;min-width:0;line-height:1.3;}
.szc-wy .wy-cn b{display:block;font-size:13px;font-weight:400;color:var(--c-tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-wy .wy-cn small{display:block;font-size:10.5px;color:var(--c-sub);margin-top:3px;}
.szc-wy .wy-like{display:flex;align-items:center;gap:3px;font-size:12px;color:var(--c-sub);flex:none;}
.szc-wy .wy-like svg{width:15px;height:15px;}
.szc-wy .wy-like.on{color:var(--c-ac);}
.szc-wy .wy-ct{font-size:15px;line-height:1.65;margin-top:7px;color:var(--c-tx);}
.szc-wy .wy-ct p+p{margin-top:6px;}
.szc-wy .wy-hot .wy-cn b{font-size:13.5px;color:var(--c-tx);}
.szc-wy .wy-more{margin-top:8px;font-size:13px;color:var(--c-link);}
.szc-wy .wy-rs{margin-top:8px;padding:7px 10px;border-radius:6px;background:var(--c-csoft);font-size:13px;line-height:1.6;color:var(--c-tx2);}
.szc-wy .wy-rs b{color:var(--c-link);font-weight:400;}
.szc-wy .wy-rs span{display:block;color:var(--c-link);font-size:12px;margin-top:2px;}
.szc-wy .wy-sec{padding:12px 16px 2px;font-size:14px;font-weight:600;border-top:8px solid var(--c-bg);background:var(--c-cm);}
.szc-wy .wy-cms{padding:0 16px;background:var(--c-cm);}
.szc-wy .wy-in{padding:10px 14px 14px;border-top:1px solid var(--c-line);}
.szc-wy .wy-in span{display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:99px;background:var(--c-bg);font-size:13px;color:var(--c-sub);}
.szc-wy .wy-in i{font-style:normal;}
.szc-wy .wy-in svg{width:14px;height:14px;}
/* 微信朋友圈 */
.szc-pq{background:var(--c-pa);font-family:var(--szf,-apple-system,"PingFang SC","Helvetica Neue","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-pq .pq-bar{display:flex;align-items:center;padding:11px 14px;background:var(--c-bg);font-size:16.5px;}
.szc-pq .pq-bar b{flex:1;text-align:center;font-weight:600;}
.szc-pq .pq-back svg{width:10px;height:17px;display:block;}
.szc-pq .pq-more{font-weight:700;letter-spacing:1px;}
.szc-pq .pq-post{display:flex;gap:10px;padding:16px 14px 18px;}
.szc-pq .pq-av{width:42px;height:42px;border-radius:5px;overflow:hidden;flex:none;display:block;}
.szc-pq .pq-av i{font-size:17px;}
.szc-pq .pq-main{flex:1;min-width:0;}
.szc-pq .pq-nick{font-size:15.5px;font-weight:600;color:var(--c-ac);line-height:1.3;}
.szc-pq .pq-text{font-size:15.5px;line-height:1.55;margin-top:4px;color:var(--c-tx);}
.szc-pq .pq-text p+p{margin-top:6px;}
.szc-pq .pq-meta{display:flex;align-items:center;justify-content:space-between;margin-top:10px;font-size:12.5px;color:var(--c-sub);}
.szc-pq .pq-op{display:flex;gap:4px;align-items:center;padding:5px 8px;border-radius:4px;background:var(--c-cm);}
.szc-pq .pq-op i{width:4px;height:4px;border-radius:50%;background:var(--c-ac);display:block;}
.szc-pq .pq-box{position:relative;margin-top:10px;border-radius:4px;background:var(--c-cm);font-size:14px;line-height:1.55;}
.szc-pq .pq-box::before{content:"";position:absolute;left:12px;top:-12px;border:6px solid transparent;border-bottom-color:var(--c-cm);}
.szc-pq .pq-likes{display:flex;gap:6px;padding:6px 10px;color:var(--c-ac);font-weight:600;border-bottom:.5px solid var(--c-cline);}
.szc-pq .pq-likes svg{width:14px;height:14px;margin-top:3px;}
.szc-pq .pq-cms{padding:5px 10px 7px;color:var(--c-tx);}
.szc-pq .pq-cms p{padding:1px 0;}
.szc-pq .pq-cms b{color:var(--c-ac);font-weight:600;}
/* 小红书 */
.szc-xh{background:var(--c-pa);font-family:var(--szf,-apple-system,"PingFang SC","Helvetica Neue","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-xh .xh-bar{display:flex;align-items:center;gap:9px;padding:10px 14px;font-size:15px;}
.szc-xh .xh-back svg{width:10px;height:17px;display:block;}
.szc-xh .xh-av{width:34px;height:34px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-xh .xh-av i{font-size:14px;}
.szc-xh .xh-bar b{flex:1;min-width:0;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-xh .xh-follow{font-size:13px;color:var(--c-ac);border:1px solid var(--c-ac);border-radius:99px;padding:3px 14px;line-height:1.3;flex:none;}
.szc-xh .xh-share svg{width:21px;height:21px;display:block;}
.szc-xh .xh-cover{min-height:260px;display:flex;flex-direction:column;justify-content:center;padding:36px 30px 26px;background:var(--c-bg);}
.szc-xh .xh-photo{padding:0;height:420px;min-height:0;overflow:hidden;background:var(--c-bg);}
.szc-xh .xh-photo img{width:100%;height:100%;object-fit:cover;object-position:center 20%;}
.szc-xh .xh-cq{font-size:19px;line-height:1.75;font-weight:600;color:var(--c-tx);}
.szc-xh .xh-cs{margin-top:20px;text-align:right;font-size:13px;color:var(--c-tx2);}
.szc-xh .xh-dots{display:flex;justify-content:center;gap:5px;padding:10px 0 2px;}
.szc-xh .xh-dots i{width:5px;height:5px;border-radius:50%;background:var(--c-line2);display:block;}
.szc-xh .xh-dots i.on{background:var(--c-ac);}
.szc-xh .xh-body{padding:8px 16px 14px;}
.szc-xh .xh-title{font-size:17px;font-weight:700;line-height:1.45;margin-bottom:8px;}
.szc-xh .xh-desc{font-size:15px;line-height:1.7;color:var(--c-tx);}
.szc-xh .xh-desc p+p{margin-top:6px;}
.szc-xh .xh-desc .xh-note{color:var(--c-tx2);}
.szc-xh .xh-tags{display:flex;flex-wrap:wrap;gap:2px 8px;margin-top:6px;font-size:15px;color:var(--c-link);}
.szc-xh .xh-date{margin-top:10px;font-size:12px;color:var(--c-sub);}
.szc-xh .xh-cmh{margin:0 16px;padding:12px 0 4px;border-top:1px solid var(--c-line);font-size:13px;color:var(--c-tx2);}
.szc-xh .xh-cms{padding:0 16px 6px;background:var(--c-cm);}
.szc-xh .xh-c{display:flex;gap:9px;padding:9px 0;}
.szc-xh .xh-c.sub{padding:4px 0 6px 41px;}
.szc-xh .xh-cav{width:32px;height:32px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-xh .xh-c.sub .xh-cav{width:22px;height:22px;}
.szc-xh .xh-cav i{font-size:13px;}
.szc-xh .xh-c.sub .xh-cav i{font-size:10px;}
.szc-xh .xh-cb{flex:1;min-width:0;}
.szc-xh .xh-cn{font-size:13px;color:var(--c-sub);display:flex;align-items:center;gap:4px;}
.szc-xh .xh-cn em{font-style:normal;font-size:10px;line-height:1;padding:2px 5px;border-radius:99px;background:var(--c-ac12);color:var(--c-ac);}
.szc-xh .xh-ct{font-size:14.5px;line-height:1.55;margin-top:2px;color:var(--c-tx);}
.szc-xh .xh-cf{font-size:12px;color:var(--c-sub);margin-top:4px;}
.szc-xh .xh-cf span{margin-left:12px;color:var(--c-tx2);}
.szc-xh .xh-cl{display:flex;flex-direction:column;align-items:center;color:var(--c-sub);font-size:11px;padding-top:2px;}
.szc-xh .xh-cl svg{width:15px;height:15px;}
.szc-xh .xh-foot{display:flex;align-items:center;gap:14px;padding:10px 14px 14px;border-top:1px solid var(--c-line);font-size:13px;color:var(--c-tx2);}
.szc-xh .xh-foot span{display:flex;align-items:center;gap:3px;flex:none;}
.szc-xh .xh-foot svg{width:20px;height:20px;}
.szc-xh .xh-in{flex:1 1 auto !important;min-width:0;padding:7px 12px;border-radius:99px;background:var(--c-line);color:var(--c-sub) !important;gap:5px !important;white-space:nowrap;}
.szc-xh .xh-in svg{width:14px;height:14px;}
/* 微信读书 */
.szc-wd{background:var(--c-pa);font-family:var(--szf,"Songti SC","STSong","Noto Serif SC","Noto Serif CJK SC","Source Han Serif SC",serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-wd .wd-bar{display:flex;justify-content:space-between;gap:10px;padding:14px 22px 4px;font-size:11.5px;color:var(--c-sub);font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif;}
.szc-wd .wd-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-wd .wd-page{padding:18px 24px 18px;}
.szc-wd .wd-text{font-size:17.5px;line-height:2.1;color:var(--c-tx);text-align:justify;}
.szc-wd .wd-text p{text-indent:2em;}
.szc-wd .wd-ul{text-decoration:underline wavy var(--c-ac);text-decoration-thickness:1.5px;text-underline-offset:6px;-webkit-text-decoration:underline wavy var(--c-ac);}
.szc-wd .wd-cnt{margin-top:8px;text-align:right;font-size:11.5px;color:var(--c-ac);font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif;}
.szc-wd .wd-mine{margin-top:14px;padding:10px 12px;border-radius:8px;background:var(--c-ac06);font-size:14px;line-height:1.7;color:var(--c-tx);font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif;}
.szc-wd .wd-mh{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--c-ac);margin-bottom:3px;}
.szc-wd .wd-mh svg{width:13px;height:13px;}
.szc-wd .wd-cms{background:var(--c-cm);border-top:8px solid var(--c-bg);padding:4px 18px 4px;font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif;}
.szc-wd .wd-cmh{display:flex;align-items:baseline;gap:6px;padding:10px 0 4px;}
.szc-wd .wd-cmh b{font-size:15px;}
.szc-wd .wd-cmh span{font-size:12px;color:var(--c-sub);}
.szc-wd .wd-c{display:flex;gap:10px;padding:11px 0;border-bottom:1px solid var(--c-cline);}
.szc-wd .wd-c:last-child{border-bottom:0;}
.szc-wd .wd-av{width:30px;height:30px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-wd .wd-av i{font-size:12px;}
.szc-wd .wd-cb{flex:1;min-width:0;}
.szc-wd .wd-cn{display:flex;align-items:baseline;justify-content:space-between;gap:8px;line-height:1.3;}
.szc-wd .wd-cn b{font-size:13px;font-weight:500;color:var(--c-tx2);}
.szc-wd .wd-cn small{font-size:11px;color:var(--c-sub);}
.szc-wd .wd-ct{font-size:14.5px;line-height:1.7;margin-top:5px;color:var(--c-tx);}
.szc-wd .wd-rs{margin-top:7px;padding:7px 10px;border-radius:6px;background:var(--c-csoft);font-size:13px;line-height:1.6;color:var(--c-tx2);}
.szc-wd .wd-rs b{font-weight:500;color:var(--c-tx);}
.szc-wd .wd-cf{display:flex;justify-content:flex-end;gap:16px;margin-top:6px;font-size:12px;color:var(--c-sub);}
.szc-wd .wd-cf span{display:flex;align-items:center;gap:3px;}
.szc-wd .wd-cf svg{width:14px;height:14px;}
.szc-wd .wd-book{display:flex;align-items:center;gap:12px;padding:14px 18px 16px;background:var(--c-bg);font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif;}
.szc-wd .wd-cover{width:40px;height:56px;border-radius:3px;flex:none;display:flex;align-items:center;justify-content:center;padding:4px;text-align:center;background:linear-gradient(160deg,var(--c-ac70),var(--c-ac));color:var(--c-onac);box-shadow:0 2px 6px rgba(0,0,0,.15);}
.szc-wd .wd-cover b{font-size:9px;line-height:1.25;font-weight:600;}
.szc-wd .wd-bi{flex:1;min-width:0;line-height:1.35;}
.szc-wd .wd-bi b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-wd .wd-bi small{display:block;font-size:12px;color:var(--c-sub);margin-top:3px;}
.szc-wd .wd-read{font-size:12.5px;color:var(--c-onac);background:var(--c-ac);border-radius:99px;padding:4px 14px;}
/* 电影字幕：一张角色图铺满画面，字幕叠在底部 */
.szc-mv{background:var(--c-pa);color:var(--c-tx);padding:16px 0 0;font-family:var(--szf,-apple-system,"PingFang SC","Helvetica Neue","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-mv .mv-frame{position:relative;overflow:hidden;min-height:430px;display:flex;flex-direction:column;justify-content:flex-end;padding:120px 16px 18px;}
.szc-mv .mv-scene{position:absolute;inset:0;overflow:hidden;background:radial-gradient(ellipse at 28% 30%,var(--c-ac) 0,transparent 55%),radial-gradient(ellipse at 80% 75%,var(--c-bgac) 0,transparent 60%),linear-gradient(170deg,var(--c-bg),var(--c-pa));}
.szc-mv .mv-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 22%;}
.szc-mv .mv-glow{position:absolute;inset:0;background:radial-gradient(ellipse at 30% 32%,rgba(255,255,255,.12),transparent 50%);}
.szc-mv .mv-vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.45) 100%);}
.szc-mv .mv-shade{position:absolute;left:0;right:0;bottom:0;height:60%;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.55));}
.szc-mv .mv-subs{position:relative;z-index:2;text-align:center;line-height:1.45;font-weight:600;color:var(--c-tx);letter-spacing:.5px;
 text-shadow:1px 1px 0 var(--c-stroke),-1px -1px 0 var(--c-stroke),1px -1px 0 var(--c-stroke),-1px 1px 0 var(--c-stroke),0 1px 0 var(--c-stroke),0 -1px 0 var(--c-stroke),1px 0 0 var(--c-stroke),-1px 0 0 var(--c-stroke),0 0 6px rgba(0,0,0,.45);}
.szc-mv .mv-subs p+p{margin-top:4px;}
.szc-mv .mv-dm{position:absolute;left:0;right:0;top:0;height:110px;overflow:hidden;z-index:1;}
.szc-mv .mv-dm span{position:absolute;white-space:nowrap;font-size:13.5px;line-height:1.2;color:var(--c-tx);opacity:.92;text-shadow:0 0 2px var(--c-stroke),0 0 1px var(--c-stroke);}
.szc-mv .mv-dm span.hl{color:var(--c-ac);}
.szc-mv .mv-cap{display:flex;justify-content:space-between;gap:10px;padding:14px 14px 4px;font-size:11.5px;color:var(--c-sub);letter-spacing:1px;}
.szc-mv .mv-cap span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
.szc-mv .mv-note{margin:6px 14px 0;padding:8px 0 0;border-top:1px solid var(--c-line2);font-size:13px;color:var(--c-sub);line-height:1.6;}
.szc-mv::after{content:"";display:block;height:14px;}
/* 手写信纸：横线画在文字容器上，周期 = 行高 32px，所有行都是 32px 行高，保证严格对齐 */
.szc-lt{background:var(--c-bg);padding:18px;font-family:"LXGW WenKai","LXGW WenKai Screen","霞鹜文楷","Kaiti SC","STKaiti","KaiTi","楷体","BiauKai","Xingkai SC","Ma Shan Zheng","Noto Serif SC",cursive,serif;}
.szc-lt .lt-paper{background:var(--c-pa);padding:28px 24px 30px;border-radius:3px;box-shadow:0 2px 10px rgba(0,0,0,.12);color:var(--c-tx);}
.szc-lt .lt-lines{line-height:32px;background-color:transparent;background-image:repeating-linear-gradient(180deg,rgba(0,0,0,0) 0px,rgba(0,0,0,0) 31px,var(--c-ac) 31px,var(--c-ac) 32px);background-size:100% 32px;background-position:0 0;background-repeat:repeat;}
.szc-lt .lt-lines p{display:block;margin:0;padding:0;font-size:18px;line-height:32px;min-height:32px;background:transparent;border:0;}
.szc-lt .lt-p{text-indent:2em;}
.szc-lt .lt-ps{color:var(--c-tx2);font-size:16px !important;}
.szc-lt .lt-sign{text-align:right;}
.szc-lt .lt-date{color:var(--c-sub);font-size:15.5px !important;}
/* 豆包：顶部角色头像 + 名字；用户浅蓝气泡靠右，角色白底气泡靠左带头像 */
.szc-db{background:var(--c-bg);font-family:var(--szf,-apple-system,"PingFang SC","Helvetica Neue","Noto Sans SC","Noto Sans CJK SC",sans-serif),"Apple Color Emoji","Noto Color Emoji";}
.szc-db .db-bar{display:flex;align-items:center;gap:10px;padding:11px 14px;background:var(--c-bg);border-bottom:.5px solid var(--c-bgline);}
.szc-db .db-back svg{width:10px;height:17px;display:block;}
.szc-db .db-av{width:34px;height:34px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-db .db-av i{font-size:14px;}
.szc-db .db-id{flex:1;min-width:0;line-height:1.25;}
.szc-db .db-id b{display:block;font-size:15.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-db .db-id small{display:block;font-size:10.5px;color:var(--c-sub);margin-top:1px;}
.szc-db .db-ic{display:flex;gap:16px;color:var(--c-tx);}
.szc-db .db-ic svg{width:21px;height:21px;}
.szc-db .db-chat{padding:6px 14px 16px;}
.szc-db .db-time{text-align:center;font-size:11.5px;color:var(--c-sub);margin:6px 0 10px;}
.szc-db .db-u{display:flex;justify-content:flex-end;padding-left:56px;margin:10px 0;}
.szc-db .db-ub{background:var(--c-ub);color:var(--c-ubT);border-radius:18px 4px 18px 18px;padding:9px 13px;font-size:15px;line-height:1.6;max-width:100%;}
.szc-db .db-ub p+p{margin-top:6px;}
.szc-db .db-a{display:flex;align-items:flex-start;gap:8px;margin:10px 0;padding-right:22px;}
.szc-db .db-aav{width:30px;height:30px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-db .db-aav i{font-size:12px;}
.szc-db .db-am{min-width:0;flex:0 1 auto;}
.szc-db .db-ab{background:var(--c-pa);color:var(--c-tx);border-radius:4px 18px 18px 18px;padding:10px 13px;font-size:15px;line-height:1.7;box-shadow:0 1px 2px rgba(0,0,0,.04);}
.szc-db .db-ab p+p{margin-top:8px;}
.szc-db .db-acts{display:flex;gap:16px;margin:8px 0 0 4px;color:var(--c-sub);}
.szc-db .db-acts svg{width:16px;height:16px;}
.szc-db .db-sg{display:flex;flex-direction:column;align-items:flex-start;gap:7px;margin:4px 0 0 38px;}
.szc-db .db-sg span{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:6px 12px;border-radius:14px;background:var(--c-pa);border:1px solid var(--c-line);font-size:13.5px;line-height:1.4;color:var(--c-tx);}
.szc-db .db-sg i{font-style:normal;color:var(--c-sub);}
.szc-db .db-in{display:flex;align-items:center;gap:10px;margin:0 12px 14px;padding:9px 12px;border-radius:22px;background:var(--c-pa);border:1px solid var(--c-line);color:var(--c-tx2);box-shadow:0 2px 8px rgba(0,0,0,.04);}
.szc-db .db-in svg{width:21px;height:21px;display:block;}
.szc-db .db-in-t{flex:1;font-size:14px;color:var(--c-sub);}
/* 自定义 */
.szc-cu{background-color:var(--c-bg);padding:18px;font-size:var(--c-fs,16px);background-size:cover;background-position:center;}
.szc-cu .cu-card{background:var(--cu-pa,var(--c-pa));border-radius:var(--c-r,16px);padding:20px 20px 18px;position:relative;box-shadow:0 1px 3px rgba(0,0,0,.05);}
.szc-cu.cu-hasbg{padding:28px 20px;}
.szc-cu.cu-center .cu-card{text-align:center;}
.szc-cu.cu-center .cu-head{justify-content:center;}
.szc-cu.cu-center .cu-src{text-align:center;}
.szc-cu .cu-head{display:flex;align-items:center;gap:10px;margin-bottom:12px;}
.szc-cu .cu-av{width:38px;height:38px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-cu .cu-av i{font-size:15px;}
.szc-cu .cu-id{min-width:0;line-height:1.3;text-align:left;}
.szc-cu .cu-id b{display:block;font-size:15px;color:var(--c-tx);}
.szc-cu .cu-id small{display:block;font-size:12px;color:var(--c-sub);margin-top:2px;}
.szc-cu .cu-q{font-family:Georgia,"Times New Roman",serif;font-size:46px;line-height:.9;height:24px;color:var(--c-ac);font-weight:700;}
.szc-cu .cu-text{font-size:1em;line-height:1.85;color:var(--c-tx);}
.szc-cu .cu-text p+p{margin-top:.6em;}
.szc-cu .cu-note{margin-top:14px;padding:9px 12px;border-radius:calc(var(--c-r,16px) * .6);background:var(--c-ac06);font-size:13.5px;line-height:1.6;color:var(--c-tx2);text-align:left;}
.szc-cu .cu-src{margin-top:14px;text-align:right;font-size:12.5px;color:var(--c-sub);}
.szc-cu .cu-cms{margin-top:12px;background:var(--c-cm);border-radius:var(--c-r,16px);padding:12px 16px 6px;}
.szc-cu .cu-cmh{font-size:13px;font-weight:600;color:var(--c-acT);padding-bottom:4px;}
.szc-cu .cu-c{display:flex;gap:9px;padding:9px 0;border-top:1px solid var(--c-cline);}
.szc-cu .cu-cmh+.cu-c{border-top:0;}
.szc-cu .cu-cav{width:28px;height:28px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-cu .cu-cav i{font-size:12px;}
.szc-cu .cu-cb{flex:1;min-width:0;}
.szc-cu .cu-cn{display:flex;align-items:center;gap:5px;font-size:12.5px;line-height:1.3;}
.szc-cu .cu-cn b{color:var(--c-tx2);font-weight:600;}
.szc-cu .cu-cn small{margin-left:auto;color:var(--c-sub);font-size:11.5px;}
.szc-cu em{font-style:normal;font-size:10px;line-height:1;padding:2px 5px;border-radius:99px;background:var(--c-ac12);color:var(--c-acT);font-weight:600;}
.szc-cu .cu-ct{font-size:14px;line-height:1.6;margin-top:3px;color:var(--c-tx);}
.szc-cu .cu-rs{margin-top:6px;padding:2px 0 2px 10px;border-left:2px solid var(--c-ac25);font-size:13px;line-height:1.6;color:var(--c-tx2);}
.szc-cu .cu-rs b{font-weight:600;}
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
        if (s && !s.startsWith('data:')) { const d = img.classList.contains('szc-photo') ? await toPhotoDataUrl(s, 900) : await toDataUrl(s, 200); if (d) img.setAttribute('src', d); else img.remove(); }
    }
}
async function cardToPng(ex, tplId, out = {}) {
    injectCardCss();
    const host = el(`<div style="position:fixed;left:-99999px;top:0;width:${CARD_W}px;pointer-events:none;opacity:1"></div>`);
    host.innerHTML = renderCard(ex, tplId);
    const card = host.firstElementChild; card.setAttribute('style', cardStyle(tplId));
    document.body.appendChild(host);
    try {
        await inlineImages(card);
        await Promise.all(Array.from(card.querySelectorAll('img')).map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
        try { await document.fonts.ready; } catch (e) { /* */ }
        const h = Math.ceil(card.getBoundingClientRect().height);
        const stack = getComputedStyle(card.querySelector('.ht-text,.jj-text,.x-text,.nt-body,.bk-text,.wy-ct,.pq-text,.xh-desc,.wd-text,.mv-subs,.lt-lines,.db-ab,.db-ub,.cu-text') || card).fontFamily;
        const fonts = await fontFaceCss(stack);
        const xhtml = new XMLSerializer().serializeToString(card);
        out.sig = tplId + ':' + hash(xhtml).toString(36) + ':' + xhtml.length;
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
// 导出的图片存进这条书摘（IndexedDB images 表），同一模板、同样内容的图不重复存
async function saveImage(ex, tplId, blob, sig) {
    if (!CACHE) await loadAll();
    const fresh = CACHE.find(x => x.id === ex.id) || ex;
    fresh.images = Array.isArray(fresh.images) ? fresh.images : [];
    const dup = sig && fresh.images.find(m => m.sig === sig);
    if (dup) { dup.at = Date.now(); fresh.images = [dup, ...fresh.images.filter(m => m !== dup)]; await saveEx(fresh); return dup.id; }
    const id = 'i' + uid(); const at = Date.now();
    await IMG.put({ id, exId: fresh.id, tpl: tplId, at, blob, size: blob.size, sig });
    fresh.images.unshift({ id, tpl: tplId, at, size: blob.size, sig });
    if (fresh.images.length > MAX_IMGS) { const drop = fresh.images.splice(MAX_IMGS); try { await IMG.del(drop.map(x => x.id)); } catch (e) { /* */ } }
    await saveEx(fresh);
    return id;
}
async function deleteImage(ex, imgId) {
    await IMG.del([imgId]);
    const fresh = CACHE.find(x => x.id === ex.id) || ex;
    fresh.images = (fresh.images || []).filter(m => m.id !== imgId); await saveEx(fresh);
}
function imgName(ex, tplId, at) { return `书摘_${safeName(ex.charName)}_${tplOf(tplId).name.replace(/[\s/]+/g, '')}_${fmt(at || Date.now(), 'dot').replace(/\./g, '')}.png`; }
// 图片查看层：生成中 → 展示；可保存 / 分享 / 删除
function imageViewer(title) {
    const ov = el(`<div class="sz-root sz-img-ov"><div class="sz-img-box">${title ? `<div class="sz-img-title">${esc(title)}</div>` : ''}<div class="sz-img-body"><div class="sz-img-wait"><i class="sz-spin"></i>正在生成图片…</div></div></div></div>`);
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    let url = '';
    const close = () => { ov.classList.remove('open'); setTimeout(() => { ov.remove(); if (url) URL.revokeObjectURL(url); }, 220); };
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    const show = (blob, name, { tip = '长按图片也可以保存 / 分享', onDelete } = {}) => {
        url = URL.createObjectURL(blob);
        ov.querySelector('.sz-img-body').innerHTML = `
<div class="sz-img-scroll"><img class="sz-img" src="${url}" alt="书摘卡片"></div>
<div class="sz-img-tip">${esc(tip)}</div>
<div class="sz-img-acts">
  ${onDelete ? `<button class="sz-btn sz-btn-danger" data-x="del">${ICON.trash}删除</button>` : `<button class="sz-btn" data-x="close">关闭</button>`}
  <button class="sz-btn" data-x="share">${ICON.share}分享</button>
  <button class="sz-btn sz-btn-primary" data-x="save">${ICON.down}保存</button>
</div>`;
        ov.addEventListener('click', async e => {
            const b = e.target.closest('[data-x]'); if (!b) return;
            if (b.dataset.x === 'close') close();
            if (b.dataset.x === 'del') { if (!await askConfirm('从书摘里删除这张图片？')) return; await onDelete(); close(); }
            if (b.dataset.x === 'save') { downloadBlob(blob, name); toast('已保存：' + name, 'mini'); }
            if (b.dataset.x === 'share') { try { if (!await shareBlob(blob, name)) { downloadBlob(blob, name); toast('当前环境不支持分享，已改为保存', 'mini'); } } catch (err) { if (err?.name !== 'AbortError') toast('分享失败，可长按图片保存', 'mini'); } }
        });
    };
    return { ov, close, show };
}
async function exportImage(ex, tplId) {
    const v = imageViewer(tplOf(tplId).name);
    let blob; const out = {};
    try { blob = await cardToPng(ex, tplId, out); }
    catch (e) { console.warn('[书摘] 导出失败', e); v.close(); toast('导出失败：' + errText(e).slice(0, 80), 'error'); return; }
    window.__szLastPng = blob; // 测试用
    let tip = '长按图片也可以保存 / 分享';
    if (S().keepImgs) {
        try { await saveImage(ex, tplId, blob, out.sig); tip = '已存进这条书摘（详情页「已生成图片」可再看）'; renderImages(); }
        catch (e) { console.warn('[书摘] 图片存入失败', e); tip = '图片没能存进书摘（存储空间不足？），可先保存到相册'; }
    }
    v.show(blob, imgName(ex, tplId), { tip });
}
async function viewSavedImage(ex, meta) {
    const v = imageViewer(`${tplOf(meta.tpl).name} · ${fmt(meta.at, 'md')}`);
    let rec = null; try { rec = await IMG.get(meta.id); } catch (e) { /* */ }
    if (!rec?.blob) { v.close(); toast('这张图片找不到了', 'mini'); await deleteImage(ex, meta.id).catch(() => 0); renderImages(); return; }
    v.show(rec.blob, imgName(ex, meta.tpl, meta.at), { tip: '长按图片也可以保存 / 分享', onDelete: async () => { await deleteImage(ex, meta.id); renderImages(); toast('已删除图片', 'mini'); } });
}
/* ---------------- 选模板 / 选口吻 ---------------- */
function pickModal(inner, onMount) {
    return new Promise(res => {
        const b = el(`<div class="sz-root sz-modal-ov sz-pick-ov"><div class="sz-modal sz-pick">${inner}</div></div>`);
        document.body.appendChild(b); requestAnimationFrame(() => b.classList.add('open'));
        const done = v => { b.classList.remove('open'); setTimeout(() => b.remove(), 200); res(v); };
        b.addEventListener('click', e => { if (e.target === b) { done(null); return; } const x = e.target.closest('[data-pk]'); if (x) onMount.click(x, done); });
        onMount.mount?.(b);
    });
}
function tplGridHtml(cur) {
    return `<div class="sz-tpls">${TPLS.map(t => { const c = tplColors(t.id); return `<button class="sz-tpl${t.id === cur ? ' on' : ''}" data-pk="tpl" data-t="${t.id}" type="button"><i style="background:${c.paper};border-color:${c.accent}"><s style="background:${c.accent}"></s></i><span>${t.short}</span></button>`; }).join('')}</div>`;
}
async function pickTemplate(ex) {
    injectCardCss();
    let cur = TPLS.some(t => t.id === S().tpl) ? S().tpl : TPLS[0].id;
    const prev = box => {
        const t = tplOf(cur);
        box.querySelector('.sz-pick-name').textContent = t.name + (t.voice ? (commentsOf(ex, t.voice).length ? ` · 含${VOICES[t.voice]}评论` : ' · 暂无评论') : '');
        const wrap = box.querySelector('.sz-preview'), inner = box.querySelector('.sz-preview-in');
        inner.innerHTML = renderCard(ex, cur); const card = inner.firstElementChild; card.setAttribute('style', cardStyle(cur));
        const fit = () => { const sc = Math.min(1, (wrap.clientWidth || 300) / CARD_W); inner.style.transform = `scale(${sc})`; inner.style.width = CARD_W + 'px'; wrap.style.height = Math.min(Math.ceil(card.offsetHeight * sc), 340) + 'px'; };
        fit(); card.querySelectorAll('img').forEach(i => i.addEventListener('load', fit));
    };
    return pickModal(`
<div class="sz-modal-head"><b>选择图片模板</b></div>
${tplGridHtml(cur)}
<div class="sz-pick-name"></div>
<div class="sz-preview sz-pick-prev"><div class="sz-preview-in"></div></div>
<div class="sz-modal-foot"><button class="sz-btn" data-pk="cancel" type="button">取消</button><button class="sz-btn sz-btn-primary" data-pk="ok" type="button">${ICON.img}生成图片</button></div>`, {
        mount: box => setTimeout(() => prev(box), 30),
        click: (x, done) => {
            const box = x.closest('.sz-pick');
            if (x.dataset.pk === 'tpl') { cur = x.dataset.t; box.querySelectorAll('.sz-tpl').forEach(b => b.classList.toggle('on', b === x)); prev(box); }
            if (x.dataset.pk === 'cancel') done(null);
            if (x.dataset.pk === 'ok') { S().tpl = cur; save(); done(cur); }
        },
    });
}
async function pickVoice(ex) {
    let cur = VOICES[S().lastVoice] ? S().lastVoice : (tplOf(S().tpl).voice || 'haitang');
    return pickModal(`
<div class="sz-modal-head"><b>生成哪种评论？</b></div>
<div class="sz-voices">${Object.entries(VOICES).map(([k, v]) => `<button type="button" data-pk="v" data-v="${k}" class="${k === cur ? 'on' : ''}">${v}</button>`).join('')}</div>
<p class="sz-hint">生成的评论会存在这条书摘里，随时可以回看；选图片模板时不会被自动改动。</p>
<div class="sz-modal-foot"><button class="sz-btn" data-pk="cancel" type="button">取消</button><button class="sz-btn sz-btn-primary" data-pk="ok" type="button">${ICON.spark}生成评论</button></div>`, {
        click: (x, done) => {
            if (x.dataset.pk === 'v') { cur = x.dataset.v; x.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === x)); }
            if (x.dataset.pk === 'cancel') done(null);
            if (x.dataset.pk === 'ok') { S().lastVoice = cur; save(); done(cur); }
        },
    });
}

/* ---------------- 书摘本 ---------------- */
let sheet = null;
const V = { q: '', who: '*', fav: false, select: false, sel: new Set(), cur: null, page: 'list', voice: 'haitang', tune: false };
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
async function openDirect(id, what, pick) {
    openBook(); await loadAll(); renderList();
    V.direct = true;
    if (what === 'img' && pick) { S().tpl = pick; save(); }
    openDetail(id);
    const p = sheet.querySelector('.sz-p-detail');
    if (what === 'gen') {
        if (pick) { V.voice = pick; renderDetailBits(); }
        setTimeout(() => p.querySelector('.sz-cm-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350); setTimeout(szFixX, 800);
        onDetailAct('gen', p.querySelector('.sz-gen'));
    }
    else if (what === 'img') {
        const tp = p.querySelector('.sz-tpls'); setTimeout(() => tp?.scrollIntoView({ block: 'start', inline: 'start', behavior: 'smooth' }), 350); setTimeout(szFixX, 800);
        setTimeout(() => exportImage(curEx(), pick || S().tpl), 450);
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
      ${x.images?.length ? `<span class="sz-ccount">${ICON.img}${x.images.length}</span>` : ''}
      <button class="sz-fav${x.fav ? ' on' : ''}" data-act="fav" aria-label="收藏">${x.fav ? ICON.starF : ICON.star}</button>
    </div>
  </div>
</article>`;
    }).join('');
}
async function askConfirm(msg, okText = '删除') {
    return new Promise(res => {
        const b = el(`<div class="sz-root sz-modal-ov sz-top-ov"><div class="sz-modal sz-confirm"><p>${esc(msg)}</p><div class="sz-modal-foot"><button class="sz-btn" data-x="0">取消</button><button class="sz-btn sz-btn-danger-solid" data-x="1">${esc(okText)}</button></div></div></div>`);
        document.body.appendChild(b); requestAnimationFrame(() => b.classList.add('open'));
        b.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x && e.target !== b) return; const v = x?.dataset.x === '1'; b.classList.remove('open'); setTimeout(() => b.remove(), 200); res(v); });
    });
}
function bindBook() {
    sheet.addEventListener('click', async e => {
        if (e.target === sheet) { closeBook(); return; }
        const chip = e.target.closest('.sz-chip');
        if (chip) { if (chip.dataset.fav) { V.fav = !V.fav; if (V.fav) V.who = '*'; } else { V.who = chip.dataset.who; V.fav = false; } renderList(); return; }
        const im = e.target.closest('[data-img]');
        if (im) { const ex = curEx(); const m = ex?.images?.find(x => x.id === im.dataset.img); if (m) viewSavedImage(ex, m); return; }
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
                const ids = [...V.sel]; await IMG.del(CACHE.filter(x => V.sel.has(x.id)).flatMap(x => (x.images || []).map(m => m.id))).catch(() => 0); await DB.del(ids); CACHE = CACHE.filter(x => !V.sel.has(x.id)); V.sel.clear(); V.select = false; renderList(); toast(`已删除 ${ids.length} 条`, 'mini');
            }
            else if (act === 'fav' && item) { const x = CACHE.find(y => y.id === item.dataset.id); x.fav = !x.fav; await saveEx(x); renderList(); }
            else if (act === 'export') exportBackup();
            else if (act === 'import') sheet.querySelector('.sz-import-file')?.click();
            else if (act === 'wipeimgs') { if (!await askConfirm('删除所有摘录里已生成的图片？摘录和评论不受影响。', '全部删除')) return; await IMG.clear(); for (const x of CACHE || []) if (x.images?.length) { x.images = []; await DB.put(x); } renderSettings(); toast('已清理图片', 'mini'); }
            else if (act === 'wipe') { if (!CACHE?.length) return; if (!await askConfirm(`清空全部 ${CACHE.length} 条摘录？无法恢复，建议先导出备份。`, '全部清空')) return; await DB.del(CACHE.map(x => x.id)); await IMG.clear().catch(() => 0); CACHE = []; renderSettings(); renderList(); toast('已清空', 'mini'); }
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
function openDetail(id) { setTimeout(szFixX, 0); setTimeout(szFixX, 450);
    V.cur = id; const ex = curEx(); if (!ex) return;
    { const t = tplOf(S().tpl); const has = v => commentsOf(ex, v).length > 0;
      const last = VOICES[S().lastVoice] ? S().lastVoice : '';
      V.voice = (t.voice && has(t.voice)) ? t.voice : (last && has(last)) ? last : (Object.keys(VOICES).find(has) || t.voice || last || 'haitang'); }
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
    <div class="sz-cap-2">
      <div><label class="sz-lbl">标签</label><input class="sz-input sz-d-tags" type="text" placeholder="空格分隔"></div>
      <div><label class="sz-lbl">章节</label><div class="sz-chap-row"><input class="sz-input sz-d-chap" type="text" maxlength="40"><button class="sz-chap-hide" data-act="chaphide" type="button">不显示</button></div></div>
    </div>
    <div class="sz-saved-at">收录于 ${fmt(ex.savedAt, 'cnt')}</div>
  </section>
  <section class="sz-card sz-cm-card">
    <div class="sz-sec-title">读者评论 <small class="sz-sec-sub">生成后自动存在这条书摘里</small></div>
    <div class="sz-seg sz-voice sz-seg-scroll">${Object.entries(VOICES).map(([k, v]) => `<button data-act="voice" data-v="${k}">${v}</button>`).join('')}</div>
    <div class="sz-cm-status"></div>
    <div class="sz-cm-list"></div>
    <button class="sz-btn sz-btn-primary sz-wide sz-gen" data-act="gen">${ICON.spark}<span>生成评论</span></button>
  </section>
  <section class="sz-card sz-imgs-card" hidden>
    <div class="sz-sec-title">已生成图片 <small class="sz-sec-sub sz-imgs-n"></small></div>
    <div class="sz-imgs"></div>
  </section>
  <section class="sz-card">
    <div class="sz-sec-head"><div class="sz-sec-title">卡片模板</div><button class="sz-tune-btn" data-act="tune" type="button">${ICON.palette}<span>调整</span></button></div>
    <div class="sz-tpls">${TPLS.map(t => `<button class="sz-tpl" data-act="tpl" data-t="${t.id}"><i><s></s></i><span>${t.short}</span></button>`).join('')}</div>
    <div class="sz-tpl-name"></div>
    <div class="sz-tune" hidden></div>
    <div class="sz-preview"><div class="sz-preview-in"></div></div>
  </section>
  <div class="sz-foot-space"></div>
</div>
<footer class="sz-foot">
  <button class="sz-btn sz-btn-primary sz-wide sz-png" data-act="png">${ICON.img}<span>导出图片</span></button>
</footer>`;
    p.querySelector('.sz-d-text').value = ex.text;
    p.querySelector('.sz-d-note').value = ex.note || '';
    p.querySelector('.sz-d-tags').value = (ex.tags || []).join(' ');
    p.querySelector('.sz-d-chap').value = ex.chapter || '';
    const autosave = async () => {
        const x = curEx(); if (!x) return;
        const t = p.querySelector('.sz-d-text').value.trim(); if (!t) { toast('摘录内容不能为空', 'mini'); p.querySelector('.sz-d-text').value = x.text; return; }
        x.text = t; x.note = p.querySelector('.sz-d-note').value.trim();
        x.tags = p.querySelector('.sz-d-tags').value.split(/[\s,，#]+/).filter(Boolean).slice(0, 12);
        x.chapter = p.querySelector('.sz-d-chap').value.trim(); if (x.chapter) x.chapterHide = false;
        await saveEx(x); renderChapUi(); renderPreview();
    };
    ['.sz-d-text', '.sz-d-note', '.sz-d-tags', '.sz-d-chap'].forEach(s => p.querySelector(s).addEventListener('change', autosave));
    go('detail'); p.querySelector('.sz-body').scrollTop = 0;
    renderDetailBits();
}
function renderDetailBits() { setTimeout(szFixX, 0);
    const p = sheet.querySelector('.sz-p-detail'); const ex = curEx(); if (!ex) return;
    p.querySelector('.sz-dfav').innerHTML = ex.fav ? ICON.starF : ICON.star;
    p.querySelector('.sz-dfav').classList.toggle('fav', !!ex.fav);
    p.querySelectorAll('.sz-voice button').forEach(b => { b.classList.toggle('on', b.dataset.v === V.voice); const n = commentsOf(ex, b.dataset.v).length; b.innerHTML = `${VOICES[b.dataset.v]}${n ? `<sup>${n}</sup>` : ''}`; });
    renderChapUi(); renderImages();
    { const tn = tplOf(S().tpl); const pb = p.querySelector('.sz-png span'); if (pb) pb.textContent = `导出「${tn.short}」图片`; }
    p.querySelectorAll('.sz-tpl').forEach(b => {
        b.classList.toggle('on', b.dataset.t === S().tpl);
        const c = tplColors(b.dataset.t); const i = b.querySelector('i'); i.style.background = c.paper; i.style.borderColor = c.accent; i.querySelector('s').style.background = c.accent;
        b.classList.toggle('tuned', isCustomized(b.dataset.t) || (b.dataset.t === 'custom' && !!Object.keys(S().custom || {}).length));
    });
    { const vb = p.querySelector('.sz-voice button.on'), vs = vb?.parentElement; if (vb && vs) vs.scrollLeft = Math.max(0, vb.offsetLeft - (vs.clientWidth - vb.offsetWidth) / 2); }
    renderTune();
    { const tv = tplOf(S().tpl).voice; p.querySelector('.sz-tpl-name').textContent = tplOf(S().tpl).name + (tv ? ` · 显示${VOICES[tv]}评论${commentsOf(ex, tv).length ? '' : '（还没生成）'}` : ' · 不含评论'); }
    renderComments(); renderPreview();
}
function renderChapUi() {
    const p = sheet?.querySelector('.sz-p-detail'); const ex = curEx(); if (!p || !ex) return;
    const inp = p.querySelector('.sz-d-chap'), hb = p.querySelector('.sz-chap-hide'); if (!inp) return;
    const d = defaultChap(ex);
    inp.placeholder = ex.chapterHide ? '已设为不显示' : (d ? `默认：${d}` : '默认不显示，可填写');
    inp.disabled = !!ex.chapterHide; if (ex.chapterHide) inp.value = '';
    hb.classList.toggle('on', !!ex.chapterHide);
}
let imgUrls = [];
async function renderImages() {
    const p = sheet?.querySelector('.sz-p-detail'); const ex = curEx(); if (!p || !ex) return;
    const card = p.querySelector('.sz-imgs-card'), box = p.querySelector('.sz-imgs'); if (!card) return;
    const list = Array.isArray(ex.images) ? ex.images : [];
    card.hidden = !list.length;
    p.querySelector('.sz-imgs-n').textContent = list.length ? `${list.length} 张 · 点开可保存 / 删除` : '';
    const myId = ex.id; const key = list.map(m => m.id).join(',');
    if (box.dataset.key === key && box.dataset.ex === myId) return;
    box.dataset.key = key; box.dataset.ex = myId;
    imgUrls.forEach(u => URL.revokeObjectURL(u)); imgUrls = [];
    box.innerHTML = list.map(m => `<button class="sz-imgt" data-img="${m.id}" type="button"><span class="sz-imgt-i"></span><small>${esc(tplOf(m.tpl).short)} · ${fmt(m.at, 'md').slice(0, 5)}</small></button>`).join('');
    for (const m of list) {
        let rec = null; try { rec = await IMG.get(m.id); } catch (e) { /* */ }
        if (curEx()?.id !== myId) return;
        const t = box.querySelector(`[data-img="${m.id}"] .sz-imgt-i`); if (!t) continue;
        if (rec?.blob) { const u = URL.createObjectURL(rec.blob); imgUrls.push(u); t.innerHTML = `<img src="${u}" alt="">`; }
        else t.textContent = '已丢失';
    }
}
/* ---------------- 调色面板 ---------------- */
function setColor(id, k, v) { const s = S(); s.colors = s.colors || {}; s.colors[id] = s.colors[id] || {}; s.colors[id][k] = v; save(); }
function setCust(k, v) { const s = S(); s.custom = { ...(s.custom || {}), [k]: v }; save(); }
let tuneRaf = 0;
function tuneLive() { cancelAnimationFrame(tuneRaf); tuneRaf = requestAnimationFrame(() => { renderPreview(); const p = sheet?.querySelector('.sz-p-detail'); const id = S().tpl; const bt = p?.querySelector(`.sz-tpl[data-t="${id}"]`); if (bt) { const c = tplColors(id); const i = bt.querySelector('i'); i.style.background = c.paper; i.style.borderColor = c.accent; i.querySelector('s').style.background = c.accent; bt.classList.add('tuned'); } p?.querySelectorAll('.sz-pal').forEach(x => x.classList.remove('on')); }); }
function renderTune() {
    const p = sheet?.querySelector('.sz-p-detail'); if (!p) return;
    const box = p.querySelector('.sz-tune'); const btn = p.querySelector('.sz-tune-btn');
    btn?.classList.toggle('on', !!V.tune); if (!box) return;
    box.hidden = !V.tune; if (!V.tune) { box.innerHTML = ''; return; }
    const id = S().tpl; const t = tplOf(id); const c = tplColors(id); const keys = Object.keys(TPL_COLORS[id] || {});
    const palOn = PALETTES.findIndex(x => keys.every(k => !x.c[k] || x.c[k] === c[k]) && keys.some(k => x.c[k]));
    const o = custOpt(); const s0 = S();
    const tg = list => list.map(([k, v]) => `<button type="button" data-cu="${k}" class="${o[k] ? 'on' : ''}">${v}</button>`).join('');
    const cust = id === 'notes' ? `
<div class="sz-tn-opts">
  <div class="sz-tn-row"><span>标题</span><div class="sz-seg sz-tn-seg">${[['none', '不显示'], ['first', '用首行'], ['custom', '自己写']].map(([k, v]) => `<button type="button" data-nt="${k}" class="${s0.ntTitle === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
  ${s0.ntTitle === 'custom' ? `<div class="sz-tn-row"><span></span><input class="sz-input sz-nt-txt" type="text" maxlength="30" placeholder="备忘录标题" value="${esc(s0.ntTitleText || '')}"></div>` : ''}
</div>` : id !== 'custom' ? '' : `
<div class="sz-tn-opts">
  <div class="sz-tn-row"><span>字号</span><input class="sz-tn-range" type="range" min="12" max="26" step="0.5" value="${o.fs}" data-cr="fs"><em class="sz-tn-rv">${o.fs}</em></div>
  <div class="sz-tn-row"><span>圆角</span><input class="sz-tn-range" type="range" min="0" max="28" step="2" value="${+o.radius || 0}" data-cr="radius"><em class="sz-tn-rv">${+o.radius || 0}</em></div>
  <div class="sz-tn-row"><span>卡片不透明</span><input class="sz-tn-range" type="range" min="0" max="100" step="5" value="${o.paperOp}" data-cr="paperOp"><em class="sz-tn-rv">${o.paperOp}</em></div>
  <div class="sz-tn-row"><span>对齐</span><div class="sz-seg sz-tn-seg">${[['left', '靠左'], ['center', '居中']].map(([k, v]) => `<button type="button" data-cs="align" data-v="${k}" class="${o.align === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
  <div class="sz-tn-row"><span>背景图</span><div class="sz-tn-tg"><button type="button" data-cbg="pick">${CUST_BG ? '更换图片' : '选择图片'}</button>${CUST_BG ? `<button type="button" data-cu="bgImg" class="${o.bgImg ? 'on' : ''}">显示</button><button type="button" data-cbg="del">移除</button>` : ''}</div><input type="file" accept="image/*" class="sz-cbg-file" hidden></div>
  ${CUST_BG ? `<div class="sz-tn-row"><span>背景压暗</span><input class="sz-tn-range" type="range" min="0" max="70" step="5" value="${o.bgDim}" data-cr="bgDim"><em class="sz-tn-rv">${o.bgDim}</em></div>` : ''}
  <div class="sz-tn-row sz-tn-top"><span>显示</span><div class="sz-tn-tg">${tg([['name', '角色名'], ['avatar', '头像'], ['date', '日期'], ['chapter', '章节'], ['src', '出处'], ['quote', '引号'], ['comments', '评论']])}</div></div>
  <div class="sz-tn-row"><span>评论口吻</span><div class="sz-seg sz-tn-seg sz-seg-scroll">${[['auto', '跟随选择'], ...Object.entries(VOICES), ['none', '不要']].map(([k, v]) => `<button type="button" data-cs="voice" data-v="${k}" class="${o.voice === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
</div>`;
    box.innerHTML = `
<div class="sz-tn-head"><b>${esc(t.name)} · 调整</b><button type="button" class="sz-tn-reset" data-tn="reset">恢复默认</button></div>
<div class="sz-pals">${PALETTES.map((x, i) => `<button type="button" class="sz-pal${i === palOn ? ' on' : ''}" data-pal="${i}"><i style="background:${x.c.paper};box-shadow:inset 0 0 0 9px ${x.c.bg}"><s style="background:${x.c.accent}"></s></i><span>${x.n}</span></button>`).join('')}</div>
<div class="sz-tn-grid">${keys.map(k => `<label class="sz-tn-f"><span class="sz-tn-sw" style="background:${c[k]}"><input type="color" value="${c[k]}" data-ck="${k}" aria-label="${CFIELDS[k]}"></span><span class="sz-tn-l">${CFIELDS[k]}</span><input class="sz-tn-hex" type="text" value="${c[k]}" maxlength="7" spellcheck="false" autocomplete="off" data-hk="${k}"></label>`).join('')}</div>${cust}`;
    const syncF = (k, v) => { box.querySelector(`[data-ck="${k}"]`).value = v; box.querySelector(`[data-hk="${k}"]`).value = v; box.querySelector(`[data-ck="${k}"]`).parentElement.style.background = v; };
    box.querySelectorAll('[data-ck]').forEach(inp => inp.addEventListener('input', () => { const v = hex6(inp.value); if (!v) return; setColor(id, inp.dataset.ck, v); syncF(inp.dataset.ck, v); tuneLive(); }));
    box.querySelectorAll('[data-hk]').forEach(inp => {
        inp.addEventListener('input', () => { const v = hex6(inp.value); inp.classList.toggle('bad', !v && inp.value.length > 0); if (!v || inp.value.replace('#', '').length < 6) return; setColor(id, inp.dataset.hk, v); box.querySelector(`[data-ck="${inp.dataset.hk}"]`).value = v; box.querySelector(`[data-ck="${inp.dataset.hk}"]`).parentElement.style.background = v; tuneLive(); });
        inp.addEventListener('change', () => { const v = hex6(inp.value) || tplColors(id)[inp.dataset.hk]; setColor(id, inp.dataset.hk, v); syncF(inp.dataset.hk, v); inp.classList.remove('bad'); tuneLive(); });
    });
    box.querySelectorAll('[data-pal]').forEach(b => b.addEventListener('click', () => {
        const pc = PALETTES[+b.dataset.pal].c; const s = S(); s.colors = s.colors || {}; const cur = { ...(s.colors[id] || {}) };
        keys.forEach(k => { if (pc[k]) cur[k] = pc[k]; });
        if (keys.includes('link') && !pc.link) cur.link = mix(pc.accent, pc.text, .55);
        s.colors[id] = cur; save(); renderDetailBits();
    }));
    box.querySelector('[data-tn="reset"]').addEventListener('click', () => {
        const s = S(); if (s.colors) delete s.colors[id]; if (id === 'custom') { const v = custOpt().voice; s.custom = { voice: v }; } if (id === 'notes') { s.ntTitle = 'none'; s.ntTitleText = ''; } save(); renderDetailBits(); toast('已恢复默认', 'mini');
    });
    box.querySelectorAll('button[data-cu]').forEach(b => b.addEventListener('click', () => { setCust(b.dataset.cu, !custOpt()[b.dataset.cu]); renderTune(); renderPreview(); }));
    box.querySelectorAll('button[data-cs]').forEach(b => b.addEventListener('click', () => { setCust(b.dataset.cs, b.dataset.v); if (b.dataset.cs === 'voice') { const tv = tplOf('custom').voice; if (tv) V.voice = tv; renderDetailBits(); return; } renderTune(); renderPreview(); }));
    box.querySelectorAll('input[data-cr]').forEach(rg => rg.addEventListener('input', () => { setCust(rg.dataset.cr, +rg.value); rg.parentElement.querySelector('.sz-tn-rv').textContent = rg.value; tuneLive(); }));
    box.querySelectorAll('button[data-nt]').forEach(b => b.addEventListener('click', () => { S().ntTitle = b.dataset.nt; save(); renderTune(); renderPreview(); }));
    box.querySelector('.sz-nt-txt')?.addEventListener('input', e => { S().ntTitleText = e.target.value; save(); tuneLive(); });
    const bgf = box.querySelector('.sz-cbg-file');
    box.querySelector('[data-cbg="pick"]')?.addEventListener('click', () => bgf?.click());
    box.querySelector('[data-cbg="del"]')?.addEventListener('click', async () => { CUST_BG = ''; await KV.set('custBg', null).catch(() => 0); renderTune(); renderPreview(); });
    bgf?.addEventListener('change', async () => {
        const f = bgf.files?.[0]; bgf.value = ''; if (!f) return;
        const u = URL.createObjectURL(f); const d = await toPhotoDataUrl(u, 1080); URL.revokeObjectURL(u);
        if (!d) { toast('读取图片失败', 'error'); return; }
        CUST_BG = d; setCust('bgImg', true); try { await KV.set('custBg', d); } catch (e) { toast('背景图没能保存（存储空间不足？）', 'warning'); }
        renderTune(); renderPreview();
    });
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
    const card = inner.firstElementChild; card.setAttribute('style', cardStyle(S().tpl));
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
    else if (act === 'ddel') { if (!await askConfirm('删除这条摘录？（它的评论和已生成图片也会一起删除）')) return; await IMG.del((ex.images || []).map(m => m.id)).catch(() => 0); await DB.del([ex.id]); CACHE = CACHE.filter(x => x.id !== ex.id); go('list'); renderList(); toast('已删除', 'mini'); }
    else if (act === 'voice') { V.voice = b.dataset.v; S().lastVoice = V.voice; save(); renderDetailBits(); }
    else if (act === 'tpl') {
        // 选模板只切换下方评论标签去看对应口吻，不会反过来改模板
        S().tpl = b.dataset.t; save(); const t = tplOf(b.dataset.t); if (t.voice && b.dataset.t !== 'custom') V.voice = t.voice; renderDetailBits();
    }
    else if (act === 'chaphide') { ex.chapterHide = !ex.chapterHide; if (ex.chapterHide) ex.chapter = ''; await saveEx(ex); renderChapUi(); renderPreview(); }
    else if (act === 'tune') { V.tune = !V.tune; renderTune(); if (V.tune) setTimeout(() => sheet.querySelector('.sz-p-detail .sz-tune')?.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'smooth' }), 30); setTimeout(szFixX, 400); }
    else if (act === 'gen') {
        // 只按当前选中的口吻生成，不再自动切换卡片模板（以前会被切成海棠）
        const voice = V.voice; S().lastVoice = voice; save();
        renderDetailBits();
        generateComments(ex, voice, () => { renderComments(); if (!BUSY.has(ex.id + ':' + voice)) renderDetailBits(); });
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
    <div class="sz-sec-title">章节</div>
    <label class="sz-row"><span class="sz-row-l">卡片显示章节</span><span class="sz-switch"><input type="checkbox" data-k="chapShow" ${s.chapShow ? 'checked' : ''}><i></i></span></label>
    <div class="sz-row sz-row-col"><span class="sz-row-l">默认章节格式</span><input class="sz-input sz-chapfmt" type="text" maxlength="40" value="${esc(s.chapFmt ?? '第{n}章')}" placeholder="第{n}章"></div>
    <p class="sz-hint">{n} = 按聊天楼层自动编号（每两条消息算一章），{floor} = 消息楼层号。例：「第{n}话」「Chapter {n}」「番外」。每条摘录也能在详情里单独改章节或设为不显示。</p>
  </section>
  <section class="sz-card">
    <div class="sz-sec-title">已生成图片</div>
    <label class="sz-row"><span class="sz-row-l">导出的图片自动存进书摘</span><span class="sz-switch"><input type="checkbox" data-k="keepImgs" ${s.keepImgs ? 'checked' : ''}><i></i></span></label>
    <div class="sz-row"><span class="sz-row-l sz-imgstat">统计中…</span><button class="sz-btn sz-btn-danger" data-act="wipeimgs" type="button">${ICON.trash}清理全部图片</button></div>
    <p class="sz-hint">图片存在浏览器本地（IndexedDB），每条摘录最多保留 ${MAX_IMGS} 张，超出自动删最旧的；同一模板同样内容不重复保存。备份文件不含图片。</p>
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
    p.querySelector('.sz-chapfmt').addEventListener('change', e => { s.chapFmt = e.target.value.trim(); save(); });
    IMG.meta().then(m => { const n = m.length, mb = m.reduce((a, x) => a + x.size, 0) / 1048576; const st = p.querySelector('.sz-imgstat'); if (st) st.textContent = n ? `共 ${n} 张 · ${mb.toFixed(mb < 10 ? 1 : 0)} MB` : '还没有图片'; }).catch(() => { const st = p.querySelector('.sz-imgstat'); if (st) st.textContent = '读取失败'; });
    p.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { s.count = clamp(s.count + Number(b.dataset.st), 3, 15); save(); p.querySelector('.sz-count-v').textContent = s.count; }));
    p.querySelectorAll('[data-int]').forEach(b => b.addEventListener('click', () => { s.intensity = b.dataset.int; save(); p.querySelectorAll('[data-int]').forEach(x => x.classList.toggle('on', x === b)); }));
    const f = p.querySelector('.sz-import-file');
    f.addEventListener('change', async () => { const file = f.files?.[0]; f.value = ''; if (file) await importBackup(file); });
}
async function exportBackup() {
    const all = await loadAll();
    if (!all.length) { toast('书摘本是空的', 'mini'); return; }
    const blob = new Blob([JSON.stringify({ app: 'shuzhai', version: VERSION, exportedAt: Date.now(), excerpts: all.map(x => ({ ...x, images: [] })) }, null, 1)], { type: 'application/json' });
    const name = `书摘备份_${fmt(Date.now(), 'dot').replace(/\./g, '')}_${all.length}条.json`;
    downloadBlob(blob, name); toast(`已导出 ${all.length} 条：${name}`, 'mini');
}
async function importBackup(file) {
    try {
        const j = JSON.parse(await file.text());
        const arr = Array.isArray(j) ? j : j.excerpts;
        if (!Array.isArray(arr)) throw new Error('不是书摘备份文件');
        const had = new Map((CACHE || []).map(x => [x.id, x.images || []]));
        const ok = arr.filter(x => x && typeof x.text === 'string' && x.text.trim()).map(x => ({ comments: {}, tags: [], fav: false, note: '', charAvatar: '', ...x, images: had.get(x.id) || [], id: x.id || uid(), charName: x.charName || '角色', saidAt: Number(x.saidAt) || Number(x.savedAt) || Date.now(), savedAt: Number(x.savedAt) || Date.now() }));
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
    KV.get('custBg').then(v => { if (typeof v === 'string') CUST_BG = v; }).catch(() => 0);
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
