// 书摘 · SillyTavern / TauriTavern 前端扩展
// 聊天里选中一句话 / 点消息上的「摘录」→ 记下角色、日期、聊天 → 存进书摘本（IndexedDB）
// 书摘本：筛选 / 搜索 / 排序 / 收藏 / 多选删除 / 备份；AI 生成各平台风格评论；多款模板生成摘抄卡片 PNG；评论与导出图片都存进书摘。
const MODULE = 'shuzhai';
const VERSION = '1.4.5';
function szFixX() { document.querySelectorAll('#sz-overlay, .sz-sheet, .sz-pages, .sz-page, .sz-body').forEach(e => { if (e.scrollLeft) e.scrollLeft = 0; }); }
document.addEventListener('scroll', e => { const t = e.target; if (t && t.scrollLeft && t.matches?.('#sz-overlay, .sz-sheet, .sz-pages, .sz-page, .sz-body')) t.scrollLeft = 0; }, true);
const NAME = '书摘';
// 每个版本一条，最新的在最上面；日期为北京时间。1.0.6 及更早的版本在导入仓库前没有分版本记录，合在 1.0.6 里。
const CHANGELOG = [
    { v: '1.4.5', d: '2026-12-14', items: [
        '修复安卓长按拖选七八段以上时，选区起点跳到消息开头，把顶部的美化头卡（头像图片、@名字、编号、日期、天气、月相、标题、引言、地点、场景行）和前面的正文一起摘进去',
        '开启「摘录」按钮时，消息里的美化卡片、状态栏、代码块、折叠块、表格、图片设为不可选中，系统选区不会再吸到这些块上',
        '摘录时再兜底一次：选区起点落在头卡里或被扯到消息开头，从头卡后的第一段正文算起；只擦到边的其他消息不算',
    ] },
    { v: '1.4.3', d: '2026-12-14', items: [
        '修复从消息顶部选到正文时把日志头/信息卡（标题、记录者、日期、地点、天气、日夜切换按钮）一起摘进去',
        '摘录时对照消息原文，只留正文里有的段落；原文对不上时按样式识别信息卡、按钮和纯符号行并去掉',
        '只在信息卡里选字仍可摘',
    ] },
    { v: '1.4.2', d: '2026-12-14', items: [
        '修复只选了几段却把整条消息、上一条用户消息和状态栏一起摘进去',
        '摘录内容只取选中的文字；选区跨到状态栏/小剧场时去掉面板部分，只在面板里选字仍可摘',
        '点摘录按钮时用按钮出现那一刻的选区，安卓点按钮清掉选区也不会变',
    ] },
    { v: '1.4.1', d: '2026-12-14', items: [
        '修复部分美化主题下长按选字后不出书摘按钮',
        '美化框、自定义面板里的文字选中后也能摘录',
    ] },
    { v: '1.4.0', d: '2026-12-14', items: [
        '修复长按选中后不出书摘按钮',
        '状态栏、小剧场里的文字也能选中摘录',
    ] },
    { v: '1.3.9', d: '2026-12-14', items: [
        '选几段就只截那几段，不会再把整条消息和代码一起截进去',
        '截图保留分段',
        '新增名字打码/替换（用户和角色分别设置，可打码或改成 user/char 或自定义）',
    ] },
    { v: '1.3.8', d: '2026-12-13', items: [
        '摘录详情底部新增「生成评论并导出」，一步生成当前平台评论并导出图片',
    ] },
    { v: '1.3.7', d: '2026-12-13', items: [
        '摘录详情的「卡片模板」改成和读者评论一样的一排名字，点名字切换，下面只显示当前模板的小预览，不卡了',
    ] },
    { v: '1.3.6', d: '2026-12-13', items: [
        '模板选择去掉分类，全部模板都在一排里左右滑动选择',
        '去掉选中模板的黑框和灰底，模板按原样显示；两边露出的也是真实模板预览',
    ] },
    { v: '1.3.5', d: '2026-12-13', items: [
        '修复选中长段落时不出现摘录按钮；长段落也能完整摘录',
    ] },
    { v: '1.3.4', d: '2026-12-13', items: [
        '摘录弹窗新增「一起生成」：一边生成图片一边生成评论，评论到了自动放进图片',
    ] },
    { v: '1.3.3', d: '2026-12-13', items: [
        '修复选图片模板时左右滑不动；模板预览缩小到完整显示，两边能看到前后模板',
        '摘录详情里的「卡片模板」也改成左右滑动选择，每张都是这句话的实时预览',
    ] },
    { v: '1.3.2', d: '2026-12-13', items: [
        '新增「更新记录」页面：设置里点「更新记录」打开，最新版本在最上面，以前每个版本更新了什么都能展开看；更新弹窗只显示这次的内容，点「查看全部更新记录」跳到这个页面',
    ] },
    { v: '1.3.1', d: '2026-12-13', items: [
        '每个图片模板都能单独改颜色和字体：选模板时点「调整颜色 / 字体」，背景、纸张、正文、主题色等随便调，字体可选黑体 / 宋体 / 楷体 / 文楷 / 仿宋 / 圆体 / 等宽等，还能调整体字号；预览实时变化，按模板分别保存，「恢复默认」一键还原；配色预设（如墨黑）照常可用，导出的图片同样生效',
        '设置里的「备份与恢复」升级：一个 JSON 文件导出全部数据（摘录、收藏、评论、TA的回信、批注、头像截取、每个模板的颜色 / 字体 / 图片调整和其他设置）；导入时先检查文件，可选「合并」或「覆盖」（覆盖前会再确认），导入后显示各项数量',
    ] },
    { v: '1.3.0', d: '2026-12-13', items: [
        '新增 7 个模板：磁带封套（A/B 面曲目）、弹幕截图（AI 弹幕刷屏 + 字幕）、游戏对话框（立绘 + 名字牌 + 存档读档）、签文（第几签 / 上上签，可让角色亲自解签）、杂志内页（竖排引语）、日记本（天气 + 和纸胶带）、电影海报（台词当标语）',
        '选图片模板改成左右滑动，每张都是用你这句话实时生成的预览，可按类别筛选；选好后可选「图片+评论一起生成」「先生成评论，再生成图片」或「只生成图片」，会记住你的选择',
        '「一起生成」时评论请求和图片渲染同时进行，各自显示进度，一个失败不影响另一个；评论到了自动放进图片',
        '摘录详情新增「TA的回信」：角色读了你摘的这句话，按角色卡和聊天上下文用自己的口吻给你回信，可重新生成，可附在导出图片里',
        '多选摘录后可「导出」成一张长图或九宫格（最多 9 条），可选用哪个模板',
        '打开文件夹后，里面也跟着书架风格变：iOS 文件 / 相册（全屏左右滑看）/ 摊开的书页 / 档案袋 / 唱片曲目表 / 软木板拍立得 / 借阅卡；搜索、排序、收藏、语录本、多选导出照常可用',
        '新增深色模式（设置里可选跟随系统 / 浅色 / 深色）',
    ] },
    { v: '1.2.14', d: '2026-12-13', items: [
        '删除「划线」功能，选中文字只显示「摘录」；之前画的划线也一并清除',
    ] },
    { v: '1.2.13', d: '2026-12-13', items: [
        '选中文字可「划线」，颜色可选可自定义；点划线可直接生成评论 / 摘录 / 换色 / 删除。文件夹里新增「语录本」：按时间排成可翻页的本子，可导出长图',
    ] },
    { v: '1.2.12', d: '2026-12-13', items: [
        '书架封面改用高清原图（之前用的是 160px 小头像，所以糊）',
    ] },
    { v: '1.2.11', d: '2026-12-13', items: [
        '豆包模板改成「豆包回复角色」：角色的话作为发给豆包的消息，豆包在下面回复点评，附猜你想问（旧的豆包评论需重新生成）',
    ] },
    { v: '1.2.10', d: '2026-12-13', items: [
        '修复选择图片模板时卡片预览（如校园卡片）在手机上滑不动',
    ] },
    { v: '1.2.9', d: '2026-12-13', items: [
        '选择图片模板时下方预览可以上下滑动看完整卡片',
    ] },
    { v: '1.2.8', d: '2026-12-13', items: [
        '书架记住你选的风格（摘录后、重开、刷新都不再变回默认）；摘录状态栏等代码内容时只保留文字，去掉代码和标签（旧摘录显示时也会清理）',
    ] },
    { v: '1.2.7', d: '2026-12-12', items: [
        '导出新增「校园卡片」模板；头像改成手动截取：在裁剪框里用手指拖动图片定位、双指或 +/− 缩放，所见即所得，截取结果自动保存并用在所有模板和书架上',
    ] },
    { v: '1.2.6', d: '2026-12-12', items: [
        '修复书架和文件夹列表在手机上无法往下滑动的问题',
    ] },
    { v: '1.2.5', d: '2026-12-12', items: [
        '唱片架改为圆形黑胶唱片（头像圆标居中）；书架新增「iOS 相册」风格；导出新增「相册」模板',
    ] },
    { v: '1.2.4', d: '2026-12-12', items: [
        '书架右上新增「风格」切换：iOS 文件夹（默认）/ 实木书架 / 档案盒 / 唱片架 / 拍立得墙 / 校园卡片',
    ] },
    { v: '1.2.3', d: '2026-12-12', items: [
        '黑胶唱片改成居中的整张唱片，角色头像做成正中的圆形标签（带白边和中心孔），「调整图片」可调圆标大小、缩放和位置',
    ] },
    { v: '1.2.2', d: '2026-12-12', items: [
        '模板里的头像 / 封面 / 照片都能自己调大小、图内缩放、拖动位置（详情页预览下方「调整图片」，按模板保存，导出同样生效）；黑胶唱片露出完整标签和中心孔、曲目直接用原文；书架文件夹改成纯 iOS 蓝色文件夹',
    ] },
    { v: '1.2.1', d: '2026-12-12', items: [
        '书摘本首页改成「书架」：按角色自动分成文件夹（仿 iOS 文件 App），可切换网格 / 列表、按最近 / 名称 / 数量排序；点文件夹看该角色的摘录，「全部」看所有',
    ] },
    { v: '1.2.0', d: '2026-12-12', items: [
        '新增 19 个图片模板：AO3 作品页、LOFTER、番茄/起点段评、Kindle 标注、微信聊天、iMessage、微博热搜、豆瓣小组、知乎回答、QQ 空间说说、拍立得、票根、书签、明信片、便利贴墙、小票、黑胶唱片封套、报纸剪报、歌单封面',
        '新增 7 种评论口吻：AO3（中英混评 + 角色本人自评）、Lofter、段评、微博、豆瓣、知乎、QQ空间，生成后照旧存进这条书摘',
        'AO3「角色自评」：角色用自己的口吻评论自己说的这句话，显示在评论区最上面',
        '有角色头像 / 名字 / 日期的模板都用这条摘录的真实数据；长文自动缩小字号或延长卡片',
        '选模板弹窗里的模板网格可以上下滑动，预览不再被挤到下面',
    ] },
    { v: '1.1.0', d: '2026-12-12', items: [
        '章节可以自定义了：每条摘录都能改章节名或不显示，设置里还能改默认格式（如「第{n}话」）或整体关闭',
        '网易云模板改成「评论区」：这句话变成角色的一条热评（头像、昵称、点赞、时间），下面是网友回复',
        '选中文字浮出的「摘录」按钮去掉了前面的引号图标',
        '生成的评论、导出的图片都会自动存进这条书摘：详情页「已生成图片」可再看、再保存、删除',
        '导出图片前先选模板，默认用你上次选的；生成评论不会再偷偷把模板换成海棠',
        '「自定义」模板升级：背景图、字号、字色、对齐、引号、角色名 / 头像 / 日期 / 章节 / 出处 / 评论显示都能调',
        '豆包模板重做：顶部是角色头像和名字，气泡和字号像豆包 App；小红书改成角色发的笔记（头像、关注、正文、点赞收藏评论）',
        '备忘录改成正常字号，标题默认不显示（可选用首行或自己写）',
        '修复字幕模板背景重复、长文溢出；修复信纸横线和文字错位、白底块和多余竖线',
    ] },
    { v: '1.0.6', d: '2026-12-12', note: '含 1.0.6 及更早版本', items: [
        '修复：详情页偶尔整页往左偏移、标题和内容被切掉的问题',
        '卡片可以自己调颜色了：每个模板都能改背景、纸张、正文、主题色、次要文字、评论区颜色，点「调色」即可，随时「恢复默认」',
        '新增「自定义」模板：干净的极简卡片，颜色、字号、圆角、头像 / 日期 / 出处 / 评论显示都由你决定，评论口吻自选',
        '新增 7 款模板：网易云热评、微信朋友圈、小红书笔记、微信读书划线、电影字幕截图、手写信纸、豆包 AI 对话，评论口吻跟着平台走',
        '没生成评论时，卡片不再显示空的评论区，干干净净到摘录结束',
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
    ] },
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
    const d = { count: 8, intensity: 'normal', authorReply: true, followFont: true, showNote: true, tpl: 'custom', sort: 'new', selBtn: true, lpWhole: false, retry429: true, chapShow: true, chapFmt: '第{n}章', ntTitle: 'none', ntTitleText: '', lastVoice: '', keepImgs: true, shelfView: 'grid', shelfSort: 'recent', shelfStyle: 'ios' };
    if (!s._lsLoaded) { try { const ls = JSON.parse(localStorage.getItem('sz-shelf-prefs') || '{}'); for (const k of SHELF_KEYS) if (ls[k] !== undefined) s[k] = ls[k]; } catch (e) { /* */ } Object.defineProperty(s, '_lsLoaded', { value: true, enumerable: false, configurable: true }); }
    for (const k in d) if (s[k] === undefined) s[k] = d[k];
    return s;
}
const SHELF_KEYS = ['shelfStyle', 'shelfView', 'shelfSort'];
function save() {
    try { const s = ctx().extensionSettings[MODULE] || {}; const o = {}; for (const k of SHELF_KEYS) o[k] = s[k]; localStorage.setItem('sz-shelf-prefs', JSON.stringify(o)); } catch (e) { /* */ }
    try { ctx().saveSettingsDebounced(); } catch (e) { /* ignore */ }
}
/* 去掉代码/HTML，只留文字（1.3.9：代码块、思考、折叠块、状态栏、样式脚本整块删掉，不再只删标记留下内容） */
const SZ_JUNK_TAGS = /^(think|thinking|reasoning|reflection|analysis|status|statusbar|status_bar|state|stat|statblock|vars?|variables?|update|updatevariable|memo|summary|details|options?|choices?|hidden|meta|info|panel|tableedit|table_edit|snow|time_bar|timebar)$/i;
function stripCode(t) {
    t = String(t ?? '');
    if (!/```|<\/?[a-zA-Z][^>]*>|&[a-z]+;|&#\d+;|<!--/.test(t)) return t;
    t = t.replace(/```[\s\S]*?(```|$)/g, '\n').replace(/<!--[\s\S]*?(-->|$)/g, '');
    t = t.replace(/<(think|thinking|reasoning|reflection|details|style|script|pre|code|table|statusbar|status|state|update|updatevariable|tableedit)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '\n');
    t = t.replace(/^[\s\S]*?<\/(think|thinking|reasoning)>/i, '');
    if (/<\/?[a-zA-Z][^>]*>|&[a-z]+;|&#\d+;/.test(t)) {
        try {
            const doc = new DOMParser().parseFromString('<body>' + t + '</body>', 'text/html');
            doc.querySelectorAll('style,script,template,noscript,pre,code,details,table,iframe,svg,canvas,button,input,textarea,select,img,video,audio').forEach(n => n.remove());
            doc.body.querySelectorAll('*').forEach(n => {
                if (!n.isConnected) return;
                const tag = n.localName;
                if (SZ_JUNK_TAGS.test(tag) || /status|state[-_]?bar|^var/i.test(tag) || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(n.getAttribute('style') || '') || n.hidden) { n.remove(); return; }
                if (/^(div|section|aside|fieldset|span)$/.test(tag) && /status|state|bar\b|panel/i.test(n.className + ' ' + n.id)) { n.remove(); return; }
                if (/^(div|section|aside|fieldset)$/.test(tag) && /border|background|box-shadow/i.test(n.getAttribute('style') || '') && looksStatus(n.textContent)) n.remove();
            });
            doc.querySelectorAll('br').forEach(n => n.replaceWith('\n'));
            doc.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5,h6,summary,section,blockquote,q,dd,dt,article,header,footer,aside,center').forEach(n => { n.prepend('\n'); n.append('\n'); });
            doc.querySelectorAll('td,th').forEach(n => n.append(' '));
            t = doc.body.textContent || '';
        } catch (e) { t = t.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, '').replace(/<br\s*\/?>|<\/?(p|div|li|tr|h\d|summary|details|section|blockquote|pre|table)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
    }
    return t.replace(/`/g, '').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n[ \t\u00a0]+/g, '\n').replace(/\n{2,}/g, '\n').trim();
}
// 像状态栏的一行 / 一块：多个「键：值」、多个「|」分隔、或整行【…】里带分隔
function looksStatus(t) {
    t = String(t || '').trim(); if (!t) return false;
    const kv = (t.match(/(^|[\s|｜·•,，;；【\[])[\u4e00-\u9fa5A-Za-z\u{1F300}-\u{1FAFF}\u2600-\u27BF]{1,8}\s*[:：]\s*(?![“「『"'\s])\S/gu) || []).length;
    const bars = (t.match(/[|｜]/g) || []).length;
    if (bars >= 2) return true;
    if (kv >= 3) return true;
    if (kv >= 2 && Array.from(t).length < 80 && !/[。！？!?…]$/.test(t)) return true;
    if (/^[【\[][^【】\[\]]*[】\]]$/.test(t) && (kv >= 1 || bars >= 1 || /\d{1,2}[:：]\d{2}|\d{4}[年\-/.]/.test(t))) return true;
    return false;
}
// 采集到的文字统一整理：去代码 / 标签，按段落拆开，每段一行，去掉像状态栏的行
function cleanCaptured(t) {
    t = stripCode(String(t || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' '));
    return t.split('\n').map(x => x.replace(/[ \t]+/g, ' ').trim()).filter(x => x && !looksStatus(x) && !/^[-=_*~·•]{3,}$/.test(x)).join('\n');
}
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
    both: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-5"/><path d="M21 16l-5-5-9 9"/><path d="M19 2l.9 2.1L22 5l-2.1.9L19 8l-.9-2.1L16 5l2.1-.9z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5M4 20h16"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>',
    select: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/></svg>',
};

Object.assign(ICON, {
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>',
    heartF: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>',
});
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
async function loadAll() { CACHE = await DB.all(); for (const x of CACHE) if (x && typeof x.text === 'string') x.text = stripCode(x.text); return CACHE; }
async function saveEx(x) { await DB.put(x); if (CACHE) { const i = CACHE.findIndex(y => y.id === x.id); if (i >= 0) CACHE[i] = x; else CACHE.push(x); } renderPanel(); }

/* ---------------- 模板 / 评论口吻 ---------------- */
const VOICES = { haitang: '海棠', jj: '晋江', x: '推特', wyy: '网易云', pyq: '朋友圈', xhs: '小红书', wxds: '微信读书', dm: '弹幕', doubao: '豆包', ao3: 'AO3', lofter: 'Lofter', dp: '段评', weibo: '微博', douban: '豆瓣', zhihu: '知乎', qzone: 'QQ空间', qian: '解签' };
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
    { id: 'ao3', name: 'AO3 作品页', short: 'AO3', voice: 'ao3', sw: ['#ffffff', '#990000'] },
    { id: 'lofter', name: 'LOFTER 文章', short: 'Lofter', voice: 'lofter', sw: ['#ffffff', '#2fb59c'] },
    { id: 'duanping', name: '番茄 / 起点段评', short: '段评', voice: 'dp', sw: ['#faf7f0', '#fa6725'] },
    { id: 'kindle', name: 'Kindle 标注', short: 'Kindle', voice: null, sw: ['#f2f1ec', '#f2c94c'] },
    { id: 'wechat', name: '微信聊天', short: '微信', voice: null, sw: ['#ededed', '#95ec69'] },
    { id: 'imsg', name: 'iMessage 短信', short: 'iMessage', voice: null, sw: ['#ffffff', '#0a84ff'] },
    { id: 'weibo', name: '微博热搜', short: '微博', voice: 'weibo', sw: ['#ffffff', '#ff8200'] },
    { id: 'douban', name: '豆瓣小组', short: '豆瓣', voice: 'douban', sw: ['#ffffff', '#2e963d'] },
    { id: 'zhihu', name: '知乎回答', short: '知乎', voice: 'zhihu', sw: ['#ffffff', '#1772f6'] },
    { id: 'qzone', name: 'QQ 空间说说', short: 'QQ空间', voice: 'qzone', sw: ['#ffffff', '#12b7f5'] },
    { id: 'polaroid', name: '拍立得', short: '拍立得', voice: null, sw: ['#ffffff', '#c9b79c'] },
    { id: 'ticket', name: '票根', short: '票根', voice: null, sw: ['#fffaf0', '#d8584a'] },
    { id: 'bookmark', name: '书签', short: '书签', voice: null, sw: ['#fbf8f2', '#8fa98a'] },
    { id: 'postcard', name: '明信片', short: '明信片', voice: null, sw: ['#fdfaf3', '#c0504d'] },
    { id: 'sticky', name: '便利贴墙', short: '便利贴', voice: null, sw: ['#fff6b8', '#9ccfa8'] },
    { id: 'receipt', name: '小票打印纸', short: '小票', voice: null, sw: ['#ffffff', '#555555'] },
    { id: 'vinyl', name: '黑胶唱片封套', short: '黑胶', voice: null, sw: ['#f3efe8', '#1f1f1f'] },
    { id: 'news', name: '报纸剪报', short: '剪报', voice: null, sw: ['#f3eee2', '#2b2b2b'] },
    { id: 'photos', name: 'iOS 相册', short: '相册', voice: null, sw: ['#ffffff', '#007aff'] },
    { id: 'campus', name: '校园卡片', short: '校园卡', voice: null, sw: ['#f7f8fa', '#9aa1ab'] },
    { id: 'playlist', name: '歌单封面', short: '歌单', voice: null, sw: ['#ffffff', '#e0646c'] },
    { id: 'cassette', name: '磁带封套', short: '磁带', voice: null, sw: ['#fbf7ee', '#e0703a'] },
    { id: 'danmaku', name: '弹幕截图', short: '弹幕', voice: 'dm', sw: ['#111114', '#fb7299'] },
    { id: 'galgame', name: '游戏对话框', short: '游戏', voice: null, sw: ['#ffffff', '#7a8cff'] },
    { id: 'qian', name: '签文 · 解签', short: '签文', voice: 'qian', sw: ['#f8f0dd', '#b3312c'] },
    { id: 'magazine', name: '杂志内页', short: '杂志', voice: null, sw: ['#fbfaf7', '#c8102e'] },
    { id: 'diary', name: '日记本', short: '日记', voice: null, sw: ['#fffdf6', '#f2a7a0'] },
    { id: 'poster', name: '电影海报', short: '海报', voice: null, sw: ['#111114', '#d4a64a'] },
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
    ao3: { bg: '#ffffff', paper: '#ffffff', text: '#2a2a2a', accent: '#990000', sub: '#7a7a7a', cm: '#f7f7f7' },
    lofter: { bg: '#f5f6f7', paper: '#ffffff', text: '#333333', accent: '#2fb59c', sub: '#999999', cm: '#ffffff' },
    duanping: { bg: '#ffffff', paper: '#faf7f0', text: '#2f2a24', accent: '#fa6725', sub: '#9d958a', cm: '#ffffff' },
    kindle: { paper: '#f4f3ef', text: '#1e1e1e', accent: '#f6d860', sub: '#8a8a86' },
    wechat: { bg: '#ededed', paper: '#ffffff', text: '#191919', accent: '#95ec69', sub: '#a3a3a3' },
    imsg: { paper: '#ffffff', text: '#000000', accent: '#0a84ff', sub: '#8e8e93', cm: '#e9e9eb' },
    weibo: { bg: '#f2f2f2', paper: '#ffffff', text: '#333333', accent: '#ff8200', sub: '#939393', cm: '#ffffff', link: '#eb7350' },
    douban: { bg: '#ffffff', paper: '#ffffff', text: '#111111', accent: '#2e963d', sub: '#999999', cm: '#ffffff', link: '#37a' },
    zhihu: { bg: '#f6f6f6', paper: '#ffffff', text: '#121212', accent: '#1772f6', sub: '#8590a6', cm: '#ffffff' },
    qzone: { bg: '#f5f6f8', paper: '#ffffff', text: '#222222', accent: '#12b7f5', sub: '#999999', cm: '#f6f7f9', link: '#2b6ba8' },
    polaroid: { bg: '#efece6', paper: '#ffffff', text: '#3a3530', accent: '#d8cbb3', sub: '#9b938a' },
    ticket: { bg: '#f1ede4', paper: '#fffaf0', text: '#2d2a26', accent: '#d8584a', sub: '#9a9287' },
    bookmark: { bg: '#eeebe4', paper: '#fbf8f2', text: '#34362f', accent: '#8fa98a', sub: '#9a9a8e' },
    postcard: { bg: '#ebe6dc', paper: '#fdfaf3', text: '#2f3a4f', accent: '#c0504d', sub: '#8f877a' },
    sticky: { bg: '#f6f5f2', paper: '#fff6b8', text: '#3b372e', accent: '#9ccfa8', sub: '#9a958a' },
    receipt: { bg: '#ecebe8', paper: '#ffffff', text: '#2b2b2b', accent: '#555555', sub: '#8c8c8c' },
    vinyl: { bg: '#f3efe8', paper: '#ffffff', text: '#1f1f1f', accent: '#c4553c', sub: '#8d877e' },
    news: { bg: '#e9e6df', paper: '#f4efe2', text: '#1f1d1a', accent: '#2b2b2b', sub: '#77715f' },
    campus: { bg: '#e9ebef', paper: '#fbfbfc', text: '#2f333a', accent: '#9aa1ab', sub: '#a6abb3' },
    photos: { bg: '#ffffff', paper: '#ffffff', text: '#1c1c1e', accent: '#007aff', sub: '#8e8e93' },
    playlist: { bg: '#ffffff', paper: '#ffffff', text: '#333333', accent: '#e0646c', sub: '#999999' },
    cassette: { bg: '#e9e4da', paper: '#fbf7ee', text: '#2a2622', accent: '#e0703a', sub: '#8e857a' },
    danmaku: { paper: '#ffffff', text: '#18191c', accent: '#fb7299', sub: '#9499a0' },
    galgame: { bg: '#2a2d48', paper: '#ffffff', text: '#2b2b38', accent: '#7a8cff', sub: '#8a8ca0' },
    qian: { bg: '#efe6d4', paper: '#f8f0dd', text: '#3a2a1c', accent: '#b3312c', sub: '#8f7b62' },
    magazine: { paper: '#fbfaf7', text: '#151515', accent: '#c8102e', sub: '#8a8780' },
    diary: { bg: '#e8e2d6', paper: '#fffdf6', text: '#3b3a36', accent: '#f2a7a0', sub: '#a29d92' },
    poster: { paper: '#111114', text: '#f3efe6', accent: '#d4a64a', sub: '#9c978c' },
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
function isCustomized(id) { const fo = (S().tplFonts || {})[id]; if (fo && (fo.f || (fo.k && +fo.k !== 1))) return true; const o = (S().colors || {})[id]; return !!o && Object.keys(o).some(k => hex6(o[k]) && hex6(o[k]) !== (TPL_COLORS[id] || {})[k]); }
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
    let st = cardFontStyle() + colorVars(id) + tplFontStyle(id);
    if (id === 'custom') {
        const o = custOpt(); const c = tplColors('custom');
        st += `--c-r:${Math.max(0, Math.min(28, +o.radius || 0))}px;--c-fs:${o.fs}px;`;
        const op = clamp(+o.paperOp, 0, 100) / 100; if (op < 1) st += `--cu-pa:rgba(${rgbOf(c.paper).join(',')},${op});`;
        if (CUST_BG && o.bgImg !== false) { const dm = clamp(+o.bgDim || 0, 0, 80) / 100; st += `background-image:linear-gradient(rgba(0,0,0,${dm}),rgba(0,0,0,${dm})),url("${CUST_BG}");`; }
    }
    return st;
}

/* ---------------- 读消息信息 ---------------- */
function charNameFallback() { if (MASK_RT) return MASK_RT.c; return charNameRaw(); }
function charNameRaw() { const c = ctx(); try { return c.name2 || c.characters?.[c.characterId]?.name || '角色'; } catch (e) { return '角色'; } }
function userName() { if (MASK_RT) return MASK_RT.u; return userNameRaw(); }
function userNameRaw() { try { return ctx().name1 || '我'; } catch (e) { return '我'; } }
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
// 整条消息（点消息上的摘录按钮、没有选字时）：同样去掉代码 / 状态栏，保留分段
function mesWholeText(mesEl) {
    const h = mesEl.querySelector('.mes_text'); if (!h) return cleanCaptured(mesPlainText(mesEl));
    const r = document.createRange(); r.selectNodeContents(h);
    return rangeText(r, h);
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
const MES_SEL = '.mes, [mesid]';
/* 1.3.9：选区 → 文字。直接走聊天里的真实 DOM，只取选区覆盖到的那部分：
   - 只读每条消息的正文 .mes_text（不会带上名字、时间、思考过程）
   - 跳过代码块 / 折叠块 / 表格 / 隐藏元素（正则隐藏、display:none）/ 状态栏 / 样式脚本 / 美化 iframe
   - 段落（<p> / <div> / <br> / 换行）各自成段 */
const SZ_SKIP_SEL = 'pre,code,script,style,template,noscript,iframe,svg,canvas,button,input,textarea,select,details,summary,table,img,video,audio,object,embed,hr,.hljs,.code-copy,.mes_reasoning,.mes_reasoning_details,.sz-root';
const SZ_BLOCK = /^(P|DIV|LI|UL|OL|DL|DD|DT|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE|HEADER|FOOTER|FIGURE|FIGCAPTION|TR|ASIDE|MAIN|CENTER|ADDRESS|NAV|FORM|FIELDSET)$/;
function szSkipEl(n) {
    if (n.matches(SZ_SKIP_SEL)) return true;
    const tag = n.localName;
    if (SZ_JUNK_TAGS.test(tag) || /status|state[-_]?bar/i.test(tag)) return true;
    if (n.hidden || n.getAttribute('aria-hidden') === 'true' && !n.textContent.trim()) return true;
    let cs = null; try { cs = getComputedStyle(n); } catch (e) { /* */ }
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || (cs.position === 'absolute' && (parseFloat(cs.opacity) === 0)))) return true;
    if (/^(DIV|SECTION|ASIDE|FIELDSET|SPAN)$/.test(n.tagName) && /status|state-?bar|statebar|stbar/i.test((n.getAttribute('class') || '') + ' ' + (n.id || ''))) return true;
    if (/^(DIV|SECTION|ASIDE|FIELDSET)$/.test(n.tagName) && /border|background|box-shadow/i.test(n.getAttribute('style') || '') && looksStatus(n.textContent)) return true;
    return false;
}
// 1.4.0：用户自己选中的文字 —— 选了什么就摘什么（状态栏、小剧场、自定义 HTML 面板、展开的折叠块都算），
// 只去掉看不见的东西：代码块、样式脚本、隐藏元素、思考过程、没展开的折叠内容、不可选中的控件
const SZ_SEL_SKIP = 'pre,script,style,template,noscript,iframe,svg,canvas,img,video,audio,object,embed,button,input,textarea,select,.hljs,.code-copy,.mes_reasoning,.mes_reasoning_details,.sz-root';
function szSelSkipEl(n) {
    if (n.matches(SZ_SEL_SKIP)) return true;
    if (/^(think|thinking|reasoning|reflection|ba-frame)$/i.test(n.localName)) return true;
    if (n.hidden) return true;
    // 1.4.1：只按 display:none 跳过整块；visibility:hidden 的父元素里子元素可以设回 visible（不少美化这么写），改为逐个文字节点判断
    let cs = null; try { cs = getComputedStyle(n); } catch (e) { /* */ }
    if (cs && cs.display === 'none') return true;
    return false;
}
function liveRangeText(host, range, explicit) {
    let out = '';
    const skip = explicit ? szSelSkipEl : szSkipEl;
    const wsPre = new Map();
    const isPre = el => { if (!el) return false; if (!wsPre.has(el)) { let w = ''; try { w = getComputedStyle(el).whiteSpace || ''; } catch (e) { /* */ } wsPre.set(el, /pre/.test(w)); } return wsPre.get(el); };
    const rec = n => {
        try { if (!range.intersectsNode(n)) return; } catch (e) { return; }
        if (n.nodeType === 3) {
            let s = n.data, a = 0, z = s.length;
            if (n === range.startContainer) a = range.startOffset;
            if (n === range.endContainer) z = range.endOffset;
            s = s.slice(a, z);
            if (explicit && s && szTxtHidden(n)) return;
            out += isPre(n.parentElement) ? s : s.replace(/[\n\r\t ]+/g, ' ');
            return;
        }
        if (n.nodeType !== 1) return;
        if (n.tagName === 'BR') { out += '\n'; return; }
        if (skip(n)) return;
        const blk = SZ_BLOCK.test(n.tagName) || n.tagName === 'SUMMARY' || n.tagName === 'DETAILS' || /^(block|list-item|flex|grid|table)/.test((() => { try { return getComputedStyle(n).display; } catch (e) { return ''; } })());
        if (blk) out += '\n';
        // 没展开的折叠块：只算看得见的标题
        const kids = explicit && n.tagName === 'DETAILS' && !n.open ? [...n.children].filter(c => c.tagName === 'SUMMARY') : n.childNodes;
        for (const c of kids) rec(c);
        if (blk) out += '\n';
        else if (explicit && /^(TD|TH)$/.test(n.tagName)) out += ' ';
    };
    for (const c of host.childNodes) rec(c);
    return out;
}
function rangeText(range, host) { return cleanCaptured(liveRangeText(host, range)); }
// 选中文字只整理空白和分段，不再按「像状态栏」删行
function normSel(t) { return String(t || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n').map(x => x.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n'); }
function selRangeText(range, host) { return normSel(liveRangeText(host, range, true)); }
/* 1.4.2：选区 → 文字，只认选区本身。
   - 从选区的公共祖先开始走 DOM，文字节点按 startOffset / endOffset 精确裁剪，块级元素各自成段
   - 绝不退回整条 .mes / 其他消息；遍历取空时只用 sel.toString()（仍然只是选中的字）
   - 状态栏 / 小剧场 / 折叠块 / 表格面板：选区整个在面板里 → 照摘（1.4.0 行为）；选区跨正文 + 面板 → 丢掉面板部分
   - 面板判定不把美化的外层大包裹（占了整条正文的大部分）当状态栏（1.3.9 的问题）
   - 消息只算选区真正覆盖到文字的那几条（用户消息也一样） */
const SZ_MES_META = '.ch_name,.name_text,.mes_buttons,.extraMesButtons,.mes_edit_buttons,.mesIDDisplay,.mes_timer,.tokenCounterDisplay,.timestamp,.mes_timestamp,.avatar,.mesAvatarWrapper,.swipe_left,.swipe_right,.swipeRightBlock,.swipes-counter,.mes_reasoning_details,.mes_reasoning,.sz-root,ba-frame';
const SZ_CODE_SEL = 'pre,.hljs,think,thinking,reasoning,.mes_reasoning,.mes_reasoning_details';
// 真正的聊天消息 = #chat 的直接子元素（美化里自带的 .mes / [mesid] 不算）
function szTopMes(n) {
    if (!n) return null;
    if (n.nodeType !== 1) n = n.parentElement;
    const chat = document.getElementById('chat'); if (!chat || !n || !chat.contains(n) || n === chat) return null;
    while (n.parentElement && n.parentElement !== chat) n = n.parentElement;
    return n.matches?.('.mes, [mesid]') ? n : null;
}
function szMesEditing(m) { return !!m.querySelector('.mes_edit_buttons:not([style*="none"]) textarea, textarea.edit_textarea'); }
// 面板（状态栏 / 小剧场 / 折叠 / 表格）：只在选区跨出面板时才丢
function szPanelEl(n) {
    const tag = n.localName;
    if (/^(details|summary|table)$/.test(tag)) return true;
    let hit = SZ_JUNK_TAGS.test(tag) || /status|state[-_]?bar/i.test(tag);
    if (!hit && /status|state-?bar|statebar|stbar|theater|theatre|xiaojuchang|juchang/i.test((n.getAttribute('class') || '') + ' ' + (n.id || ''))) hit = true;
    if (!hit && /^(DIV|SECTION|ASIDE|FIELDSET)$/.test(n.tagName) && /border|background|box-shadow/i.test(n.getAttribute('style') || '') && looksStatus(n.textContent)) hit = true;
    if (!hit) return false;
    // 美化外层大包裹（占了正文的大部分）不算面板
    const host = n.closest('.mes_text') || n.ownerDocument.body; if (!host || host === n) return false;
    const all = (host.textContent || '').replace(/\s+/g, '').length, mine = (n.textContent || '').replace(/\s+/g, '').length;
    return !(all && mine / all > 0.6);
}
function szHardSkip(n) {
    if (n.matches(SZ_SEL_SKIP) || n.matches(SZ_MES_META)) return true;
    if (/^(think|thinking|reasoning|reflection|ba-frame)$/i.test(n.localName)) return true;
    if (n.hidden) return true;
    let cs = null; try { cs = n.ownerDocument.defaultView.getComputedStyle(n); } catch (e) { /* */ }
    return !!(cs && cs.display === 'none');
}
function szTxtHidden(t) {
    const p = t.parentElement; if (!p) return false;
    try { const v = p.ownerDocument.defaultView.getComputedStyle(p).visibility; return v === 'hidden' || v === 'collapse'; } catch (e) { return false; }
}
/* 1.4.3：原文对照 + 面板启发式
   - 原文对照：取 chat[mesid].mes，套用显示用正则后去掉代码块、注释、思考、XML/中文标签块（状态栏、日志头等），得到「正文集合」；
     选区里的行能在正文集合里找到的才留（同一条消息至少有一行对上才启用，否则当作对照不可用）
   - 对照不可用时按 DOM 判：按钮/开关、只有符号的元素、短行为主的信息卡（标签/值网格）以及紧挨着它的标题 → 选区同时有正文时丢掉
   - 首尾只有符号 / emoji 的行去掉；过滤后什么都不剩（只选了面板）→ 照原样摘 */
function szNorm(s) { return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}\p{M}\p{C}]/gu, ''); }
const SZ_FMT_TAGS = /^(p|span|b|i|em|strong|u|s|strike|font|q|a|small|big|sub|sup|mark|del|ins|center|blockquote|ruby|rt|rp|h[1-6]|abbr|cite|dfn|kbd|bdi|bdo|ul|ol|li)$/;
const SZ_FMT_BLOCK = /^(p|center|blockquote|h[1-6]|ul|ol|li)$/;
const SZ_PROSE_TAGS = /^(content|contents|正文|正文内容|内容|maintext|main_text|main|text|story|narrative|narration|reply|response|output|body|article|prose|novel|故事|叙述|叙事|剧情|回复|小说|chapter|章节)$/;
function szProseLike(s) {
    let tot = 0, long = 0;
    for (const l of String(s).split('\n')) { const n = szNorm(l).length; if (!n) continue; tot += n; if (n >= 20 && !looksStatus(l.trim())) long += n; }
    return tot >= 20 && long / tot >= 0.6;
}
function szRegexed(raw, isUser) {
    let arr = [];
    try { const c = ctx(); arr = arr.concat(c.extensionSettings?.regex || []); const ch = c.characters?.[c.characterId]; arr = arr.concat(ch?.data?.extensions?.regex_scripts || []); } catch (e) { /* */ }
    for (const sc of arr) {
        try {
            if (!sc || sc.disabled || sc.promptOnly || !sc.findRegex || !(sc.placement || []).includes(isUser ? 1 : 2)) continue;
            const mm = String(sc.findRegex).match(/^\/([\s\S]+)\/([dgimsuvy]*)$/);
            const re = mm ? new RegExp(mm[1], mm[2]) : new RegExp(String(sc.findRegex).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
            raw = raw.replace(re, String(sc.replaceString ?? '').replace(/\{\{match\}\}/gi, '$&'));
        } catch (e) { /* 坏正则跳过 */ }
    }
    return raw;
}
function szProseOf(raw, isUser) {
    let t = String(raw || '').replace(/\r\n?/g, '\n');
    t = szRegexed(t, isUser);
    t = t.replace(/```[\s\S]*?(```|$)/g, '\n').replace(/<!--[\s\S]*?(-->|$)/g, '\n')
        .replace(/<(style|script|template|pre|code|textarea|think|thinking|reasoning)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '\n')
        .replace(/^[\s\S]*?<\/(think|thinking|reasoning)>/i, '');
    const re = /<(\/?)([A-Za-z_\u4e00-\u9fff][\w\u4e00-\u9fff.:\-]*)((?:\s[^<>]*?)?)(\/?)>/g;
    const root = { tag: '', kids: [], closed: true }, st = [root]; let last = 0, m;
    while ((m = re.exec(t))) {
        const top = st[st.length - 1];
        if (m.index > last) top.kids.push(t.slice(last, m.index));
        last = re.lastIndex;
        const name = m[2].toLowerCase();
        if (/^(br|hr|wbr)$/.test(name)) { top.kids.push('\n'); continue; }
        if (m[1]) { let i = st.length - 1; while (i > 0 && st[i].tag !== name) i--; if (i > 0) { st[i].closed = true; st.length = i; } continue; }
        if (m[4] || /^(img|input|meta|link|source|col|area|embed)$/.test(name)) continue;
        const nd = { tag: name, attrs: m[3] || '', kids: [], closed: false }; top.kids.push(nd); st.push(nd);
    }
    if (last < t.length) st[st.length - 1].kids.push(t.slice(last));
    const rend = n => n.kids.map(k => typeof k === 'string' ? k : node(k)).join('');
    const node = k => {
        if (!k.closed) return rend(k); // 没闭合的标签：当普通文字
        if (/^(button|select|svg|iframe|canvas|table|details|summary|label|input)$/.test(k.tag)) return '\n';
        if (SZ_JUNK_TAGS.test(k.tag) || /status|state[-_]?bar|^var/.test(k.tag) || /^(think|thinking|reasoning|reflection|analysis)$/.test(k.tag)) return '\n';
        if (/display\s*:\s*none/i.test(k.attrs) || /(^|\s)hidden(\s|=|$)/i.test(k.attrs)) return '\n';
        const inner = rend(k);
        if (SZ_FMT_TAGS.test(k.tag)) return SZ_FMT_BLOCK.test(k.tag) ? '\n' + inner + '\n' : inner;
        if (SZ_PROSE_TAGS.test(k.tag) || szProseLike(inner)) return '\n' + inner + '\n';
        return '\n'; // 其余标签块（状态栏、日志头、信息卡……）不算正文
    };
    return rend(root).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
const szProseCache = new Map();
function szMesProse(m) {
    try {
        const id = Number(m.getAttribute('mesid')); if (!Number.isInteger(id)) return null;
        const msg = ctx().chat?.[id]; if (!msg || typeof msg.mes !== 'string' || !msg.mes.trim()) return null;
        const key = id + '\u0001' + msg.mes; if (szProseCache.has(key)) return szProseCache.get(key);
        const p = szProseOf(msg.mes, !!msg.is_user);
        const lines = p.split('\n').map(x => x.trim()).filter(Boolean);
        const ns = lines.map(szNorm).filter(Boolean);
        const ps = { lines: new Set(ns), nl: ns.join('\n'), flat: ns.join(''), text: lines.join('\n'), bi: null };
        if (szProseCache.size > 50) szProseCache.clear();
        szProseCache.set(key, ps); return ps;
    } catch (e) { return null; }
}
function szInProse(ps, line, clip) {
    const n = szNorm(line);
    if (!n) return ps.text.includes(line.trim()); // 「……」「——」这种整行符号：原文里有就算
    if (ps.lines.has(n)) return true;
    if ((clip && ps.nl.includes(n)) || (n.length >= 16 && ps.flat.includes(n))) return true;
    if (n.length >= 20) { // 显示正则改了几个字：二元组重合 ≥ 80%
        if (!ps.bi) { ps.bi = new Set(); for (let i = 0; i < ps.flat.length - 1; i++) ps.bi.add(ps.flat.slice(i, i + 2)); }
        let h = 0; for (let i = 0; i < n.length - 1; i++) if (ps.bi.has(n.slice(i, i + 2))) h++;
        if (h / (n.length - 1) >= 0.8) return true;
    }
    return false;
}
// 元素自己的文字按块拆行（只用于判断信息卡）
const szLinesMemo = new WeakMap();
function szElLines(n, disp) {
    if (szLinesMemo.has(n)) return szLinesMemo.get(n);
    let s = '';
    const w = x => {
        if (x.nodeType === 3) { if (!szTxtHidden(x)) s += x.data.replace(/\s+/g, ' '); return; }
        if (x.nodeType !== 1) return;
        if (x.tagName === 'BR') { s += '\n'; return; }
        if (szHardSkip(x)) return;
        const blk = SZ_BLOCK.test(x.tagName) || /^(block|list-item|flex|grid|table)/.test(disp(x));
        if (blk) s += '\n'; for (const c of x.childNodes) w(c); if (blk) s += '\n';
    };
    for (const c of n.childNodes) w(c);
    const r = s.split('\n').map(x => x.trim()).filter(Boolean);
    szLinesMemo.set(n, r); return r;
}
const SZ_TOGGLE_SEL = '[role=button],[role=switch],[role=checkbox],[role=tab],label,[onclick],[class*=toggle],[class*=switch],[class*=btn],[class*=button],[class*=theme-mode],[class*=daynight],[class*=day-night]';
function szMetaEl(n, disp) {
    const tc = n.textContent || '';
    if (!tc.trim()) return false;
    const nt = szNorm(tc);
    if (!nt) return true; // 只有符号 / emoji（☀ ☾ ✦）
    if (nt.length <= 8 && n.matches(SZ_TOGGLE_SEL)) return true;
    if (tc.length > 1500) return false;
    if (!(SZ_BLOCK.test(n.tagName) || /^(block|flex|grid|table|inline-block|inline-flex|inline-grid)/.test(disp(n)))) return false;
    const ls = szElLines(n, disp); if (ls.length < 4) return false;
    const short = ls.filter(l => szNorm(l).length <= 12).length, sent = ls.filter(l => /[。！？!?…]|[「」“”『』]/.test(l)).length;
    if (short / ls.length < 0.6 || sent / ls.length > 0.2) return false;
    const host = n.closest('.mes_text'); if (host && host !== n) { const all = (host.textContent || '').replace(/\s+/g, '').length; if (all && tc.replace(/\s+/g, '').length / all > 0.6) return false; }
    return true;
}
function szTitleish(n) {
    const t = (n.textContent || '').trim(); const nt = szNorm(t);
    return !!nt && nt.length <= 30 && !/\n/.test(t) && !/[。！？!?…]|[「」“”『』]/.test(t);
}
// 行 → 最终文字
function szFilterLines(lines) {
    const join = a => a.map(l => l.t).join('\n');
    if (!lines.length) return '';
    const sym = l => !szNorm(l.t);
    let a = 0, z = lines.length; while (a < z && sym(lines[a])) a++; while (z > a && sym(lines[z - 1])) z--;
    if (a >= z) return join(lines);
    const L = lines.slice(a, z);
    const by = new Map(); for (const l of L) if (l.mes) { if (!by.has(l.mes)) by.set(l.mes, []); by.get(l.mes).push(l); }
    for (const [m, ls] of by) {
        const ps = szMesProse(m); if (!ps) continue;
        let any = false; for (const l of ls) { l.raw = szInProse(ps, l.t, l.clip); if (l.raw && szNorm(l.t)) any = true; }
        if (!any) for (const l of ls) delete l.raw; // 原文对不上（美化整个改写了 DOM）→ 用 DOM 判断
    }
    const keep = L.filter(l => l.raw === true || (l.raw === undefined && !l.pan));
    return keep.some(l => szNorm(l.t)) ? join(keep) : join(L);
}
// 只取选区里的字；返回 { text, mes: 有字的消息 }
function szRangeExtract(range) {
    const segs = []; const mes = new Set();
    const cac = range.commonAncestorContainer;
    const root = cac.nodeType === 1 ? cac : cac.parentElement; if (!root) return { text: '', mes: [] };
    const win = root.ownerDocument.defaultView;
    const dmemo = new WeakMap();
    const disp = el => { if (dmemo.has(el)) return dmemo.get(el); let d = ''; try { d = win.getComputedStyle(el).display || ''; } catch (e) { /* */ } dmemo.set(el, d); return d; };
    const isPre = el => { try { return /pre/.test(win.getComputedStyle(el).whiteSpace || ''); } catch (e) { return false; } };
    const txt = (n, pan) => {
        let s = n.data, a = 0, z = s.length;
        if (n === range.startContainer) a = range.startOffset;
        if (n === range.endContainer) z = range.endOffset;
        const clip = a > 0 || z < s.length;
        s = s.slice(a, z); if (!s || szTxtHidden(n)) return;
        const m = s.trim() ? szTopMes(n) : null; if (m) mes.add(m);
        segs.push({ s: n.parentElement && isPre(n.parentElement) ? s : s.replace(/[\n\r\t ]+/g, ' '), mes: m, pan, clip });
    };
    const rec = (n, pan) => {
        try { if (!range.intersectsNode(n)) return; } catch (e) { return; }
        if (n.nodeType === 3) return txt(n, pan);
        if (n.nodeType !== 1) return;
        if (n.tagName === 'BR') { segs.push({ s: '\n' }); return; }
        if (szHardSkip(n) || szPanelEl(n)) return; // 公共祖先以下的面板 = 选区跨出了面板 → 丢
        if (n.classList.contains('sz-deco')) return; // 1.4.5：美化头卡等非正文块
        { const h = n.parentElement?.closest?.('.mes_text'); if (h && (n.parentElement === h || szDecoWrapper(n.parentElement, h)) && szDecoEl(n, h)) return; }
        const m = n.parentElement && n.parentElement.id === 'chat' ? n : null;
        if (m && szMesEditing(m)) return;
        const blk = SZ_BLOCK.test(n.tagName) || /^(block|list-item|flex|grid|table)/.test(disp(n));
        if (blk) segs.push({ s: '\n' });
        kids(n, pan);
        if (blk) segs.push({ s: '\n' });
        else if (/^(TD|TH)$/.test(n.tagName)) segs.push({ s: ' ' });
    };
    // 子元素：信息卡 / 开关 / 纯符号 → 标记为面板；紧挨着信息卡的短标题也算
    const kids = (n, pan) => {
        const cs = [...n.childNodes];
        if (pan) { for (const c of cs) rec(c, true); return; }
        const els = cs.filter(c => c.nodeType === 1 && (c.textContent || '').trim());
        const meta = new Map(els.map(c => [c, !szHardSkip(c) && szMetaEl(c, disp)]));
        els.forEach((c, i) => { if (!meta.get(c) && szTitleish(c) && (meta.get(els[i + 1]) || meta.get(els[i - 1]))) meta.set(c, 'title'); });
        for (const c of cs) rec(c, !!meta.get(c));
    };
    if (cac.nodeType === 3) txt(cac, false);
    else kids(root, false);
    // 拆行
    const lines = []; let cur = null;
    const flush = () => { if (cur) { cur.t = cur.t.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim(); if (cur.t && cur.has) lines.push(cur); } cur = null; };
    for (const g of segs) {
        g.s.replace(/\r\n?/g, '\n').split('\n').forEach((p, i) => {
            if (i > 0) flush(); if (!p) return;
            if (!cur) cur = { t: '', mes: null, pan: true, clip: false, has: false };
            cur.t += p;
            if (p.trim()) { if (!cur.mes && g.mes) cur.mes = g.mes; cur.pan = cur.pan && !!g.pan; cur.clip = cur.clip || !!g.clip; cur.has = true; }
        });
    }
    flush();
    return { text: normSel(szFilterLines(lines)), mes: [...mes] };
}
/* 1.4.4：安卓上选区起点常被系统扯到聊天最顶上（「Show more messages」、第 1 条消息），
   但屏幕上高亮的只有当前那几段。只保留真正看得见的消息：
   - 起点 / 终点不在任何消息里 → 收到最近的消息正文
   - 选区跨了多条消息时，屏幕外的消息（不在视口里）一律裁掉 */
function szClipRange(range) {
    const chat = document.getElementById('chat'); if (!chat) return range;
    const all = [...chat.children].filter(m => m.matches?.('.mes, [mesid]'));
    let hit = all.filter(m => { try { return range.intersectsNode(m) && (m.textContent || '').trim(); } catch (e) { return false; } });
    // 1.4.5：只擦到边（选中部分没有字）的消息不算
    if (hit.length > 1) { const real = hit.filter(m => { try { const b = m.querySelector('.mes_text') || m, r = range.cloneRange(), a = document.createRange(); a.selectNodeContents(b); if (r.compareBoundaryPoints(Range.START_TO_START, a) < 0) r.setStart(a.startContainer, a.startOffset); if (r.compareBoundaryPoints(Range.END_TO_END, a) > 0) r.setEnd(a.endContainer, a.endOffset); return r.compareBoundaryPoints(Range.START_TO_END, a) > 0 && r.compareBoundaryPoints(Range.END_TO_START, a) < 0 && !!r.toString().trim(); } catch (e) { return true; } }); if (real.length) hit = real; }
    if (!hit.length) return range;
    const vh = window.visualViewport?.height || window.innerHeight;
    const vis = m => { const r = m.getBoundingClientRect(); return r.bottom > 0 && r.top < vh && r.height > 0; };
    const sm = szTopMes(range.startContainer), em = szTopMes(range.endContainer);
    let keep = hit;
    if (hit.length > 1) { const v = hit.filter(vis); if (v.length) keep = v; }
    if (keep.length > 1 && em && keep.includes(em) && sm !== em && !(sm && vis(sm))) keep = keep.slice(keep.indexOf(em));
    const first = keep[0], last = keep[keep.length - 1];
    const body = m => m.querySelector('.mes_text') || m;
    const r = range.cloneRange();
    try {
        if (sm !== first || !sm) { const b = body(first); r.setStart(b, 0); }
        if (em !== last || !em) { const b = body(last); r.setEnd(b, b.childNodes.length); }
    } catch (e) { return range; }
    return r.collapsed ? null : r;
}
/* 1.4.5：美化头卡 / 状态栏 / 代码块等「非正文块」
   - 渲染时给 .mes_text 里的这些块加 sz-deco 类，开启摘录按钮时 CSS 设为不可选中（安卓选区不会再吸到消息开头的头卡上）
   - 摘录时兜底：选区起点在消息开头的非正文块之前或之中 → 从块后的第一段正文开始；终点落在别的块里 → 收到块之前 */
const SZ_DECO_MEDIA = 'iframe,pre,details,table,img,svg,canvas,video,audio,picture,figure,hr,object,embed';
const SZ_PLAIN_TAGS = /^(p|blockquote|h[1-6]|ul|ol|li|span|b|i|em|strong|q|font|a|small|big|u|s|del|ins|mark|center|sub|sup|ruby|cite)$/;
const SZ_DECO_STYLE = /background|border|box-shadow|position\s*:\s*(absolute|relative|fixed|sticky)|display\s*:\s*(flex|grid|inline-flex|inline-grid)|clip-path|backdrop-filter|linear-gradient/i;
const SZ_DECO_CLASS = /status|state-?bar|card|header|banner|panel|badge|moon|weather|location|date|title|meta|info|scene|cover|hero|profile|deco|tag\b/i;
function szDecoDisp(el) { try { return el.ownerDocument.defaultView.getComputedStyle(el).display || ''; } catch (e) { return ''; } }
function szDecoWrapper(n, host) {
    const all = (host.textContent || '').replace(/\s+/g, '').length, mine = (n.textContent || '').replace(/\s+/g, '').length;
    return !!(all && mine / all > 0.6 && n.children.length > 1);
}
function szDecoEl(n, host) {
    if (!n || n.nodeType !== 1 || n.matches('.sz-root, br') || n.matches(SZ_MES_META)) return false;
    if (n.classList.contains('sz-deco')) return true;
    if (n.matches(SZ_DECO_MEDIA)) return true;
    if (n.localName === 'code' && n.parentElement === host) return true;
    if (szDecoWrapper(n, host)) return false; // 美化外层大包裹：不整块算，往里看
    const st = n.getAttribute('style') || '', cls = (n.getAttribute('class') || '') + ' ' + (n.id || '');
    const media = !!n.querySelector(SZ_DECO_MEDIA);
    if (SZ_PLAIN_TAGS.test(n.localName) && !SZ_DECO_STYLE.test(st) && !media && !/status|state-?bar|card|banner|panel/i.test(cls)) return false;
    if (szPanelEl(n) || szSkipEl(n)) return true;
    const lines = szElLines(n, szDecoDisp), txt = lines.join('\n');
    const longN = lines.filter(l => szNorm(l).length >= 20 && /[。！？!?…」”』]/.test(l)).length;
    const prose = szProseLike(txt) && longN >= 2 && longN / Math.max(1, lines.length) >= 0.5;
    if (media) return !prose || longN < 3;
    if (SZ_DECO_STYLE.test(st) || SZ_DECO_CLASS.test(cls) || !SZ_PLAIN_TAGS.test(n.localName) && !/^(div|section|article|main)$/.test(n.localName)) return !prose;
    if (szMetaEl(n, szDecoDisp)) return true;
    return false;
}
// 正文容器里的块：非正文块加类；美化大包裹往里看（最多 3 层）
function szMarkDeco(root = document.getElementById('chat')) {
    if (!root) return;
    root.querySelectorAll('.mes_text').forEach(host => {
        const sig = host.innerHTML.length + ':' + host.childElementCount;
        if (host.__szDeco === sig) return;
        const walk = (box, d) => {
            for (const c of box.children) {
                if (c.classList.contains('sz-deco')) continue;
                if (szDecoEl(c, host)) c.classList.add('sz-deco');
                else if (d < 3 && szDecoWrapper(c, host)) walk(c, d + 1);
            }
        };
        try { walk(host, 0); } catch (e) { /* */ }
        host.__szDeco = host.innerHTML.length + ':' + host.childElementCount;
    });
}
function szDecoCss() {
    if (!document.getElementById('sz-deco-css')) {
        const st = document.createElement('style'); st.id = 'sz-deco-css';
        st.textContent = `body.sz-selon #chat .mes_text .sz-deco,body.sz-selon #chat .mes_text .sz-deco *,body.sz-selon #chat .mes_text :is(${SZ_DECO_MEDIA}),body.sz-selon #chat .mes_text :is(${SZ_DECO_MEDIA}) *{-webkit-user-select:none!important;user-select:none!important;}`;
        document.head.appendChild(st);
    }
    document.body.classList.toggle('sz-selon', !!S().selBtn);
}
// 块里的第一个正文节点（跳过开头的非正文块）；没有开头非正文块 → null
function szFirstProse(host) {
    let deco = false, hit = null;
    const walk = (box, d) => {
        for (const c of box.childNodes) {
            if (c.nodeType === 3) { if (c.data.trim()) { hit = c; return true; } continue; }
            if (c.nodeType !== 1) continue;
            if (!(c.textContent || '').trim() && !c.matches(SZ_DECO_MEDIA) && !c.querySelector(SZ_DECO_MEDIA)) continue;
            if (szHardSkip(c) || szDecoEl(c, host)) { deco = true; continue; }
            if (d < 3 && szDecoWrapper(c, host)) { if (walk(c, d + 1)) return true; continue; }
            hit = c; return true;
        }
        return false;
    };
    walk(host, 0);
    return deco && hit ? hit : null;
}
function szDecoOf(node, host) {
    let n = node && (node.nodeType === 1 ? node : node.parentElement), out = null;
    while (n && n !== host && host.contains(n)) { if (n.classList.contains('sz-deco') || n.matches(SZ_DECO_MEDIA) || (n.parentElement && szDecoEl(n, host))) out = n; n = n.parentElement; }
    return out;
}
function szTrimDeco(range) {
    const r = range.cloneRange();
    try {
        const sm = szTopMes(r.startContainer) || szTopMes(r.startContainer.childNodes?.[r.startOffset]);
        const sh = sm && sm.querySelector('.mes_text');
        if (sh) {
            const sd = szDecoOf(r.startContainer, sh);
            const ed = szDecoOf(r.endContainer, sh);
            if (sd && sd !== ed) r.setStartAfter(sd);
            const fp = szFirstProse(sh);
            if (fp) { const b = document.createRange(); b.setStartBefore(fp); if (r.compareBoundaryPoints(Range.START_TO_START, b) < 0) r.setStartBefore(fp); }
        }
        const em = szTopMes(r.endContainer), eh = em && em.querySelector('.mes_text');
        if (eh) { const ed = szDecoOf(r.endContainer, eh), sd = szDecoOf(r.startContainer, eh); if (ed && ed !== sd) r.setEndBefore(ed); }
    } catch (e) { return range; }
    return r.collapsed ? range : r;
}
function selInfoDoc(sel, frame) {
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    let range = sel.getRangeAt(0);
    // 1.4.5：不可选中的块（美化头卡等）里 sel.toString() 为空，改用 range 自己的文字
    const raw = normSel(sel.toString()) || normSel(range.toString()); if (!raw) return null;
    const node = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    if (!node) return null;
    if (node.closest('textarea, input, [contenteditable="true"], .mes_edit, .sz-root')) return null;
    // 选区整个落在真正的代码块 / 思考过程里 → 不出按钮
    if (node.closest(SZ_CODE_SEL)) return null;
    let mesEls, text;
    if (!frame) { const cr = szClipRange(range); if (!cr) return null; range = szTrimDeco(cr); }
    const ex = szRangeExtract(range);
    if (frame) {
        // 美化 iframe 里的选区：属于 iframe 所在的那条消息
        const m = szTopMes(frame); if (!m || szMesEditing(m)) return null;
        mesEls = [m]; text = ex.text || raw;
    } else {
        const chat = document.getElementById('chat'); if (!chat) return null;
        if (!chat.contains(node) && !node.contains(chat)) return null;
        mesEls = ex.mes.filter(m => !szMesEditing(m));
        text = ex.text;
        if (!text) {
            // 遍历取不到字：只用浏览器给的选中文字，绝不退回整条消息
            const a = szTopMes(range.startContainer), z = szTopMes(range.endContainer);
            mesEls = [...new Set([a, z].filter(Boolean))].filter(m => !szMesEditing(m));
            text = normSel(range.toString());
        }
        if (!mesEls.length) return null;
    }
    // 作者：选区里字最多的那条（通常是角色消息）
    let best = mesEls[0];
    if (mesEls.length > 1) {
        let bn = -1;
        for (const m of mesEls) { let n = 0; try { const r = range.cloneRange(), all = document.createRange(); all.selectNodeContents(m); if (r.compareBoundaryPoints(Range.START_TO_START, all) < 0) r.setStart(all.startContainer, all.startOffset); if (r.compareBoundaryPoints(Range.END_TO_END, all) > 0) r.setEnd(all.endContainer, all.endOffset); n = r.toString().replace(/\s+/g, '').length; } catch (e) { /* */ } if (n > bn) { bn = n; best = m; } }
    }
    return { text, mesEl: best, mesEls, range, sel: range, frame, at: Date.now() };
}
let selFrame = null; // 最近一次有选区的美化 iframe
function selInfo() {
    let info = null;
    try { info = selInfoDoc(window.getSelection(), null); } catch (e) { info = null; }
    if (info) return info;
    if (selFrame) {
        try {
            if (!selFrame.isConnected) { selFrame = null; return null; }
            return selInfoDoc(selFrame.contentWindow?.getSelection(), selFrame);
        } catch (e) { selFrame = null; }
    }
    return null;
}
// 同源的美化 iframe：把它们的选区事件也接进来
function szHookFrames(root = document.getElementById('chat')) {
    if (!root) return;
    root.querySelectorAll('iframe').forEach(f => {
        const hook = () => {
            let d = null; try { d = f.contentDocument; } catch (e) { return; }
            if (!d || d.__szSel) return; d.__szSel = true;
            d.addEventListener('selectionchange', () => { selFrame = f; onSelChange(); });
            ['touchend', 'pointerup', 'mouseup', 'contextmenu'].forEach(t => d.addEventListener(t, () => { selFrame = f; selKick(); }, { passive: true }));
        };
        if (!f.__szHook) { f.__szHook = true; f.addEventListener('load', hook); }
        hook();
    });
}
function ensureSelBtn() {
    if (selBtn) return selBtn;
    selBtn = el(`<div id="sz-selbtn" role="toolbar"><button type="button" data-k="cap">摘录</button></div>`);
    document.body.appendChild(selBtn);
    // 1.4.2：用按钮出现时缓存的选区文字（btnSel）。安卓点按钮会清掉/改动选区，按下后不再重新计算
    const freeze = e => { if (e.cancelable && e.type !== 'touchstart') e.preventDefault(); btnPressAt = Date.now(); };
    selBtn.addEventListener('pointerdown', freeze);
    selBtn.addEventListener('touchstart', freeze, { passive: true });
    selBtn.addEventListener('mousedown', e => { e.preventDefault(); btnPressAt = Date.now(); });
    selBtn.addEventListener('click', e => {
        e.preventDefault(); e.stopPropagation();
        const info = btnSel && Date.now() - btnSel.at < 60000 ? btnSel : null;
        btnPressAt = 0;
        hideSelBtn();
        if (!info || !info.text) return;
        btnSel = null; lastSel = null;
        openCapture(info.mesEl, info.text);
    });
    return selBtn;
}
function hideSelBtn() { if (selBtn) selBtn.classList.remove('show'); }
let selTimer = 0, hideTimer = 0;
let btnSel = null, btnPressAt = 0; // 按钮出现时缓存的选区（文字已算好）；按下按钮的时间
const szPressing = () => btnPressAt && Date.now() - btnPressAt < 1500;
function selCheck() {
    if (szPressing()) return; // 正在点按钮：选区可能已被系统改掉，保持缓存
    const info = selInfo();
    if (!info) { clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (szPressing()) return; if (!selInfo()) { hideSelBtn(); lastSel = null; } }, 350); return; }
    clearTimeout(hideTimer);
    lastSel = info; btnSel = { text: info.text, mesEl: info.mesEl, mesEls: info.mesEls, at: Date.now() };
    placeSelBtn(info.sel, info.frame);
}
function onSelChange() {
    if (!S().selBtn) return;
    clearTimeout(selTimer);
    selTimer = setTimeout(selCheck, 180);
}
// 1.4.1：安卓长按选字有时 selectionchange 来得早（选区还没定）或被系统菜单打断，抬手 / contextmenu 后再补查两次
function selKick() {
    if (!S().selBtn) return;
    setTimeout(selCheck, 260); setTimeout(selCheck, 700);
}
function placeSelBtn(range, frame) {
    const b = ensureSelBtn();
    if (b.parentNode !== document.body || document.body.lastElementChild !== b) document.body.appendChild(b); // 主题/扩展后加的全屏层盖不住
    let ox = 0, oy = 0;
    if (frame) { try { const fr = frame.getBoundingClientRect(); ox = fr.left + frame.clientLeft; oy = fr.top + frame.clientTop; } catch (e) { /* */ } }
    const mv = r => ({ left: r.left + ox, right: r.right + ox, top: r.top + oy, bottom: r.bottom + oy, width: r.width, height: r.height });
    const rects = Array.from(range.getClientRects()).filter(r => r.width || r.height).map(mv);
    const all = mv(range.getBoundingClientRect());
    const vw = window.innerWidth, vh = (window.visualViewport?.height || window.innerHeight);
    // 以拖动中的那个手柄（focus）为准；长选区的首行通常在屏幕外
    const sel = frame ? frame.contentWindow?.getSelection() : window.getSelection();
    let back = false;
    try { back = !!sel?.focusNode && sel.focusNode === range.startContainer && sel.focusOffset === range.startOffset && !range.collapsed; } catch (e) { /* */ }
    const textR = rects.filter(r => r.height < 80); // 去掉整段 <p> 的大框，只留文字行
    const pool = textR.length ? textR : rects;
    const end = pool.length ? (back ? pool[0] : pool[pool.length - 1]) : all;
    b.classList.add('show');
    const bw = b.offsetWidth || 76, bh = b.offsetHeight || 34;
    const vis = r => r.bottom > 0 && r.top < vh;
    const fits = t => t >= 8 && t + bh <= vh - 8;
    const short = all.top >= 0 && all.bottom <= vh;
    let top;
    if (short) {
        // 短选区：安卓系统菜单在选区上方，按钮放在选区下方（放不下才放上方）
        top = all.bottom + 42; if (!fits(top)) top = all.top - bh - 12;
    } else if (vis(end)) {
        // 长选区：系统菜单贴在屏幕底部/手柄旁，按钮放在手柄所在行的上方
        top = back ? end.bottom + 42 : end.top - bh - 12;
        if (!fits(top)) top = back ? end.top - bh - 12 : end.bottom + 42;
    }
    if (top == null || !fits(top)) top = 12; // 两头都看不见：钉在屏幕顶部，避开底部的系统菜单
    top = clamp(top, 8, Math.max(8, vh - bh - 8));
    const cx = vis(end) ? end.left + end.width / 2 : vw / 2;
    const left = clamp(cx - bw / 2, 8, vw - bw - 8);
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
        const pre = sel && sel.mesEls.includes(m) && sel.text && sel.text.length > 6 ? sel.text : null;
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
        setTimeout(() => { const sel = selInfo(); const pre = sel && sel.mesEls.includes(m) && sel.text.length > 6 ? sel.text : null; hideSelBtn(); openCapture(m, pre); }, 60);
    }, true);
}

/* ---------------- 划线 ---------------- */
const MK_COLORS = ['#f5c242', '#f08ca8', '#7cc4f0', '#8fd19e', '#b59cf0'];
function mkAll() { try { return JSON.parse(localStorage.getItem('sz-marks') || '{}'); } catch (e) { return {}; } }
function mkSaveAll(o) { try { localStorage.setItem('sz-marks', JSON.stringify(o)); } catch (e) { toast('划线保存失败', 'error'); } }
function mkChat() { return String(chatTitle().id || ''); }
function mkList() { return mkAll()[mkChat()] || []; }
function mkPut(list) { const o = mkAll(); o[mkChat()] = list; mkSaveAll(o); }
function addMark(mesEl, text, color) {
    const info = mesInfo(mesEl); if (info.mesId == null) { toast('这条消息不能划线', 'warning'); return; }
    text = String(text || '').trim(); if (!text) return;
    try { window.getSelection()?.removeAllRanges(); } catch (e) { /* */ }
    const list = mkList(); list.push({ id: uid(), mesId: info.mesId, text, color }); mkPut(list);
    S().mkLast = color; save(); applyMarks();
}
function wrapText(root, text, attrs) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement?.closest('script,style,textarea,.sz-mark') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; let all = ''; let n;
    while ((n = tw.nextNode())) { nodes.push([n, all.length]); all += n.nodeValue; }
    // 忽略空白差异来匹配
    const norm = []; let ns = '';
    for (let i = 0; i < all.length; i++) { if (/\s/.test(all[i])) continue; norm.push(i); ns += all[i]; }
    const key = text.replace(/\s+/g, ''); if (!key) return false;
    const at = ns.indexOf(key); if (at < 0) return false;
    const a = norm[at], b = norm[at + key.length - 1] + 1;
    for (const [node, off] of nodes) {
        const s0 = Math.max(a, off), e0 = Math.min(b, off + node.nodeValue.length); if (s0 >= e0) continue;
        let t = node; if (s0 - off > 0) t = t.splitText(s0 - off); if (e0 - s0 < t.nodeValue.length) t.splitText(e0 - s0);
        if (!t.nodeValue.trim()) continue;
        const m = document.createElement('mark'); m.className = 'sz-mark'; m.dataset.mk = attrs.id; m.style.setProperty('--mk', attrs.color);
        t.parentNode.insertBefore(m, t); m.appendChild(t);
    }
    return true;
}
function applyMarks() {
    // 划线功能已删除：清掉旧数据和页面上残留的划线
    try { localStorage.removeItem('sz-marks'); } catch (e) { /* ignore */ }
    document.querySelectorAll('#chat .sz-mark').forEach(m => m.replaceWith(...m.childNodes));
    return;
    const list = mkList();
    document.querySelectorAll('#chat .sz-mark').forEach(m => { const x = list.find(y => y.id === m.dataset.mk); if (!x) m.replaceWith(...m.childNodes); else m.style.setProperty('--mk', x.color); });
    for (const x of list) {
        const mes = document.querySelector(`#chat .mes[mesid="${x.mesId}"] .mes_text`); if (!mes || mes.querySelector(`.sz-mark[data-mk="${x.id}"]`)) continue;
        wrapText(mes, x.text, x);
    }
}
let mkPop = null;
function mkPopClose() { mkPop?.remove(); mkPop = null; }
function mkPopAt(html, rect) {
    mkPopClose();
    mkPop = el(`<div class="sz-root sz-mkpop">${html}</div>`); document.body.appendChild(mkPop);
    const vw = window.innerWidth, vh = window.visualViewport?.height || window.innerHeight, w = mkPop.offsetWidth, h = mkPop.offsetHeight;
    let top = rect.bottom + 8; if (top + h > vh - 8) top = Math.max(8, rect.top - h - 8);
    mkPop.style.top = top + 'px'; mkPop.style.left = clamp(rect.left + rect.width / 2 - w / 2, 8, vw - w - 8) + 'px';
    setTimeout(() => { const off = ev => { if (mkPop && !mkPop.contains(ev.target)) { mkPopClose(); document.removeEventListener('pointerdown', off, true); } }; document.addEventListener('pointerdown', off, true); }, 30);
    return mkPop;
}
function swatches(cur) {
    const cs = [...MK_COLORS]; const last = S().mkLast; if (last && !cs.includes(last)) cs.push(last);
    return `<div class="sz-mk-sw">${cs.map(c => `<button type="button" data-c="${c}" class="${c === cur ? 'on' : ''}" style="background:${c}" aria-label="颜色"></button>`).join('')}<label class="sz-mk-cus" aria-label="自定义颜色"><input type="color" value="${cur || S().mkLast || '#f5c242'}"><span>+</span></label></div>`;
}
function markColorPop(rect, done) {
    const p = mkPopAt(`<div class="sz-mk-t">选择划线颜色</div>${swatches(S().mkLast)}`, rect);
    p.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; mkPopClose(); done(b.dataset.c); });
    p.querySelector('input').addEventListener('change', e => { mkPopClose(); done(e.target.value); });
}
function markMenu(mk) {
    const list = mkList(); const x = list.find(y => y.id === mk.dataset.mk); if (!x) return;
    const p = mkPopAt(`<div class="sz-mk-acts"><button type="button" data-a="gen">${ICON.spark}<span>生成评论</span></button><button type="button" data-a="cap">${ICON.quote}<span>摘录</span></button><button type="button" data-a="del">${ICON.close}<span>删除划线</span></button></div>${swatches(x.color)}`, mk.getBoundingClientRect());
    const setC = c => { x.color = c; mkPut(list); S().mkLast = c; save(); applyMarks(); mkPopClose(); };
    p.addEventListener('click', e => {
        const c = e.target.closest('[data-c]'); if (c) { setC(c.dataset.c); return; }
        const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; mkPopClose();
        const mes = mk.closest('.mes');
        if (a === 'del') { mkPut(list.filter(y => y.id !== x.id)); applyMarks(); }
        if (a === 'cap' && mes) openCapture(mes, x.text);
        if (a === 'gen' && mes) markGen(mes, x);
    });
    p.querySelector('input').addEventListener('change', e => setC(e.target.value));
}
async function markGen(mesEl, mk) {
    if (!CACHE) await loadAll();
    let ex = mk.exId && CACHE.find(y => y.id === mk.exId);
    if (!ex) {
        const info = mesInfo(mesEl);
        const [avatar, photo] = await Promise.all([toDataUrl(info.avatarSrc), toPhotoDataUrl(fullAvatarUrl(info))]);
        ex = { id: uid(), text: stripCode(mk.text).trim(), note: '', tags: ['划线'], fav: false, charName: info.charName, charAvatar: avatar || '', avatarSrc: info.avatarSrc || '', charPhoto: photo, isUser: info.isUser,
            chatId: info.chatId, chatName: info.chatName, mesId: info.mesId, saidAt: info.saidAt, savedAt: Date.now(), comments: {}, images: [], chapter: '' };
    }
    const pick = await pickVoice(ex); if (!pick) return;
    try {
        if (!CACHE.some(y => y.id === ex.id)) { await saveEx(ex); const l = mkList(); const m = l.find(y => y.id === mk.id); if (m) { m.exId = ex.id; mkPut(l); } }
        await openDirect(ex.id, 'gen', pick);
    } catch (err) { toast('生成失败：' + (err.message || err), 'error'); }
}
function bindMarks() {
    return; // 划线功能已删除
    document.addEventListener('click', e => {
        const mk = e.target.closest?.('#chat .sz-mark'); if (!mk) return;
        if (Date.now() - lpFired < 800) return;
        const sel = window.getSelection(); if (sel && !sel.isCollapsed) return;
        e.preventDefault(); e.stopPropagation(); markMenu(mk);
    }, true);
    document.addEventListener('scroll', e => { if (mkPop && !mkPop.contains(e.target)) mkPopClose(); }, true);
}

/* ---------------- 语录本 ---------------- */
function qbDate(ms) { const d = new Date(ms || Date.now()); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; }
function openQuoteBook() {
    const all = CACHE || []; const name = V.folder && V.folder !== '*' ? V.folder : '全部角色';
    const list = all.filter(x => V.folder === '*' || V.folder == null || groupKey(x) === V.folder).sort((a, b) => (a.saidAt || 0) - (b.saidAt || 0));
    if (!list.length) { toast('还没有摘录', 'warning'); return; }
    const per = 3, pages = []; for (let i = 0; i < list.length; i += per) pages.push(list.slice(i, i + per));
    const cover = folderAvatar(list);
    const box = el(`
<div class="sz-root sz-modal-ov">
  <div class="sz-modal sz-qb" role="dialog" aria-label="语录本">
    <div class="sz-modal-head"><b>语录本</b><button class="sz-icon-btn sm" data-x="close" aria-label="关闭">${ICON.close}</button></div>
    <div class="sz-qb-pages">
      <section class="sz-qb-pg sz-qb-cover"><span class="sz-av sz-av-72">${avatarInner(cover, name)}</span><h3>${esc(name)}</h3><p>语录本</p><small>${list.length} 句 · ${qbDate(list[0].saidAt)} — ${qbDate(list[list.length - 1].saidAt)}</small></section>
      ${pages.map((pg, pi) => `<section class="sz-qb-pg">${pg.map((x, i) => `<div class="sz-qb-q"><em>No.${pi * per + i + 1}</em><p>${esc(String(x.text).replace(/\n{2,}/g, '\n'))}</p><small>${esc(x.charName)} · ${qbDate(x.saidAt)}${x.chapter ? ' · ' + esc(x.chapter) : ''}</small>${x.note ? `<div class="sz-qb-note">${esc(x.note)}</div>` : ''}</div>`).join('')}<span class="sz-qb-no">${pi + 1} / ${pages.length}</span></section>`).join('')}
    </div>
    <div class="sz-qb-bar"><button class="sz-btn" data-x="prev">上一页</button><span class="sz-qb-ind">封面</span><button class="sz-btn" data-x="next">下一页</button></div>
    <div class="sz-modal-foot"><button class="sz-btn sz-btn-primary" data-x="png">${ICON.img}<span>导出长图</span></button></div>
  </div>
</div>`);
    document.body.appendChild(box); requestAnimationFrame(() => box.classList.add('open'));
    const pv = box.querySelector('.sz-qb-pages'), ind = box.querySelector('.sz-qb-ind');
    const cur = () => Math.round(pv.scrollLeft / (pv.clientWidth || 1));
    pv.addEventListener('scroll', () => { const c = cur(); ind.textContent = c ? `${c} / ${pages.length}` : '封面'; }, { passive: true });
    const close = () => { box.classList.remove('open'); setTimeout(() => box.remove(), 220); };
    const openedAt = Date.now();
    box.addEventListener('click', async e => {
        if (e.target === box) { if (Date.now() - openedAt > 450) close(); return; }
        const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
        if (x === 'close') close();
        if (x === 'prev' || x === 'next') pv.scrollTo({ left: (cur() + (x === 'next' ? 1 : -1)) * pv.clientWidth, behavior: 'smooth' });
        if (x === 'png') {
            b.disabled = true; b.querySelector('span').textContent = '生成中…';
            try { const blob = await quoteBookPng(name, list, cover); const fn = `语录本_${safeName(name)}.png`; if (!(await shareBlob(blob, fn).catch(() => false))) downloadBlob(blob, fn); toast('长图已导出', 'success'); }
            catch (err) { toast('导出失败：' + (err.message || err), 'error'); }
            b.disabled = false; b.querySelector('span').textContent = '导出长图';
        }
    });
}
async function quoteBookPng(name, list, cover) {
    const W = 1080, P = 96, TW = W - P * 2, FS = 44, LH = 76;
    const font = '"Noto Serif SC","Source Han Serif SC","Songti SC",serif';
    const cv = document.createElement('canvas'); const g = cv.getContext('2d');
    const wrap = (t, f) => { g.font = f; const out = []; for (const para of String(t).split('\n')) { let line = ''; for (const ch of Array.from(para)) { if (g.measureText(line + ch).width > TW && line) { out.push(line); line = ch; } else line += ch; } out.push(line); } return out; };
    const blocks = list.map(x => ({ x, lines: wrap(x.text, `${FS}px ${font}`), note: x.note ? wrap('批注：' + x.note, `30px ${font}`) : [] }));
    let H = 560; for (const b of blocks) H += 70 + b.lines.length * LH + 60 + b.note.length * 48 + 90; H += 120;
    cv.width = W; cv.height = Math.min(H, 32000);
    g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, W, cv.height);
    let av = null; const src = cover && (cover.startsWith('data:') ? cover : await toDataUrl(cover, 240));
    if (src) av = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    const cx = W / 2; g.save(); g.beginPath(); g.arc(cx, 190, 90, 0, Math.PI * 2); g.closePath(); g.fillStyle = '#ece7dd'; g.fill();
    if (av) { g.clip(); const s = Math.max(180 / av.width, 180 / av.height); g.drawImage(av, cx - av.width * s / 2, 190 - av.height * s / 2, av.width * s, av.height * s); }
    g.restore();
    g.textAlign = 'center'; g.fillStyle = '#2b2a28'; g.font = `600 60px ${font}`; g.fillText(name, cx, 360);
    g.fillStyle = '#9a9287'; g.font = `32px ${font}`; g.fillText(`语录本 · ${list.length} 句`, cx, 420);
    g.fillText(`${qbDate(list[0].saidAt)} — ${qbDate(list[list.length - 1].saidAt)}`, cx, 470);
    g.textAlign = 'left'; let y = 560;
    blocks.forEach((b, i) => {
        if (y > cv.height - 200) return;
        g.strokeStyle = '#e4ddd0'; g.lineWidth = 2; g.beginPath(); g.moveTo(P, y); g.lineTo(W - P, y); g.stroke();
        y += 70; g.fillStyle = '#b8a98f'; g.font = `italic 30px ${font}`; g.fillText(`No.${i + 1}`, P, y - 14);
        g.fillStyle = '#2b2a28'; g.font = `${FS}px ${font}`; for (const l of b.lines) { y += LH; g.fillText(l, P, y - 18); }
        y += 60; g.fillStyle = '#9a9287'; g.font = `28px ${font}`; g.fillText(`${b.x.charName} · ${qbDate(b.x.saidAt)}${b.x.chapter ? ' · ' + b.x.chapter : ''}`, P, y - 14);
        g.fillStyle = '#8a7d68'; g.font = `30px ${font}`; for (const l of b.note) { y += 48; g.fillText(l, P, y - 10); }
        y += 90;
    });
    g.textAlign = 'center'; g.fillStyle = '#c2b9aa'; g.font = `26px ${font}`; g.fillText('书摘本', cx, cv.height - 60);
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('导出失败')), 'image/png'));
}

/* ---------------- 采集弹窗 ---------------- */
async function openCapture(mesEl, presetText) {
    const info = mesInfo(mesEl);
    const text = presetText ? normSel(presetText) : mesWholeText(mesEl);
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
      <button class="sz-btn" data-x="both">${ICON.both}<span>一起生成</span></button>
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
        if (['save', 'gen', 'img', 'both'].includes(b.dataset.x)) {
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
            if (b.dataset.x === 'both') { pick = await pickTemplate(ex, { mode: 'both' }); if (!pick) { unlock(); return; } }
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
    doubao: `平台：豆包（字节跳动的 AI 助手 App）。用户把「{CHAR}」说的这句话原样发给了豆包，豆包作为 AI 助手回复、点评这句话和「{CHAR}」这个角色。
请输出：comments 第 1 条是豆包的回复（nick 写“豆包”，text 80-180 字：豆包的语气，亲切、有条理、会共情，先说读到这句话的感受，再分析「{CHAR}」说这话时可能的心情和潜台词，可以用 1-2 个 emoji，可以分 2-3 小段用换行隔开，不要用 markdown 符号，likes 0，replies 空数组）；之后 3 条是豆包回复下方的“猜你想问”追问建议（nick 写“追问”，text 6-18 字，用户口吻，如“他说这话时在想什么？”“帮我续写一段”“这句话该怎么回”，replies 空数组）。总共只要 4 条，忽略下面关于条数和楼中楼的要求。`
};
Object.assign(VOICE_PROMPT, {
    ao3: `平台：AO3（Archive of Our Own）同人作品页下方的 Comments。这句话出自一篇以「{CHAR}」为主角的同人文（{CH}）。
风格：AO3 读者评论，中英混评（大约一半英文）。英文像 "I'm SCREAMING", "THIS LINE.", "the way he said that…", "kudos isn't enough", "I need to lie down", "came back to reread this chapter"; 中文像“太太我哭了”“这句话杀我”“反复读了五遍”。nick 像 AO3 用户名：英文小写加下划线 / 数字，如 moonlit_archive、fluffaddict92、ravens_dont_sleep，也可以是中文 id。
特别要求：另外输出字段 "self"：「{CHAR}」本人用自己的口吻、第一人称评论自己说的这句话（像作者在评论区回复那样，30-90 字，符合角色性格：可以嘴硬、害羞、坦白、解释当时在想什么）。`,
    lofter: `平台：LOFTER（网易乐乎）同人文章页，这句话出自一篇以「{CHAR}」为主角的同人文，下面是读者评论。
风格：Lofter 评论区：“太太产粮辛苦了”“红心蓝手送上”“呜呜呜好好嗑”“请问还有后续吗”“已推荐”“这句我要抄在本子上”“太太文笔好绝”，偶尔一条认真长评。
昵称像 Lofter id：如 不吃糖的糖、今天的粮够了吗、山有木兮、嗑学家本家、阿鹿的小号。`,
    dp: `平台：番茄小说 / 起点读书的「段评」（读者在这段文字旁边发的段落评论）。
风格：段评短而密：“名场面打卡”“这段看了三遍”“作者懂我”“哈哈哈哈哈”“前排”“谁懂这句的含金量”“{CHAR}你真的……”“标记一下”，偶尔一条分析长评。
昵称像书友：如 书友20230815、夜读的猫、催更专业户、起点老白、番茄读者_7721。`,
    weibo: `平台：新浪微博。这句话是「{CHAR}」本人（V 认证账号）发的一条微博，上了热搜，下面是网友评论。
风格：微博评论区：“本人发的？？”“热搜见”“这是能说的吗”“前排”“已转”“好家伙”“哈哈哈哈哈”，热评常带梗。
昵称像微博用户：如 吃瓜第一线、今天也想退网、一只小号、momo不睡觉、山海不可平。
另外给出热搜词条 hot（6-16 字，不带 # 号，像“{CHAR}深夜发文”“{CHAR}这句话”）。`,
    douban: `平台：豆瓣小组。用户「{CHAR}」在小组发帖，正文就是这句话，下面是组员回应。
风格：豆瓣小组回应：“lz……”“马”“dd”“抱抱lz”“说点我的”“楼上+1”，理性分析与吃瓜混合。
昵称像豆友：如 冷静的小狗、今天不emo、一颗土豆、lemon、北方有雪。
另外给帖子起一个标题 title（20 字以内，像“姐妹们，有人对我说了这样一句话……”），以及小组名 group（像“文字收集癖”“心动瞬间研究所”）。`,
    zhihu: `平台：知乎。有人提问，「{CHAR}」写了一篇回答，回答正文就是这句话，下面是评论。
风格：知乎评论：“看完沉默了”“这回答怎么这么少赞”“马了”“答主后来呢”“说得好，但……”，偏理性又带梗。
昵称像知乎用户：如 匿名用户、一只考拉、深海里的鱼、哲学系退学、知乎用户 xY3k。
另外给出问题标题 title（30 字以内，像“有哪些让你一瞬间心动的话？”“如何回应一个人说……”）。`,
    qzone: `平台：QQ 空间说说。这句话是「{CHAR}」发的一条说说，下面是 QQ 好友评论，带点青春学生感：“？？？”“沙发”“发生啥了”“抱抱”“懂了”“踩踩”“晚安”。
昵称像 QQ 昵称：如 ゛浅笑ぃ、柠檬不萌、小林子、Momo°、奶茶续命中、风吹过的夏天。`,
});
VOICE_PROMPT.qian = `平台：求签 · 解签。有人把「{CHAR}」说的这句话当成一支签的签诗，请「{CHAR}」本人用自己的口吻、第一人称来解这支签（像角色亲自给求签的人解签：温柔、嘴硬、玩笑或认真，都要符合角色性格）。
请输出：level 字段（签等，从 上上签、上签、中签、中平签、上吉签 里选一个，贴合这句话的情绪）；comments 只要 1 条：nick 写「{CHAR}」，text 是解签（60-140 字，先「解曰」解释这句话，再给求签人一句叮嘱，可用换行分段），likes 0，author false，replies 空数组。忽略下面关于条数和楼中楼的要求。`;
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
        : ['weibo', 'qzone'].includes(voice) ? `replies 里可以有 1-2 条是「${ex.charName}」本人回复，author=true。`
        : voice === 'douban' ? `replies 里可以有 1 条是楼主「${ex.charName}」回复，author=true。`
        : voice === 'zhihu' ? `replies 里可以有 1 条是答主「${ex.charName}」回复，author=true。`
        : ['wyy', 'wxds', 'dm', 'doubao', 'ao3', 'dp', 'qian'].includes(voice) ? '不要出现作者回复（author 都是 false）。'
        : (s.authorReply ? '可以有 0-1 条“作者回复”（作者本人，语气温柔调皮，如“谢谢宝贝～”“下章更甜（不是）”），放在某条评论的 replies 里，author=true。' : '不要出现作者回复。');
    const system = '你是中文网文/社交平台评论区模拟器。你只输出 JSON，不输出任何解释、前言或代码块标记。所有评论用简体中文（推特可夹英文）。';
    const chL = chapLabel(ex) || '本章';
    const user = `下面是故事里角色「${ex.charName}」说的一句话（出自《${bookTitle(ex)}》${chapLabel(ex) ? chapLabel(ex) : ''}）：
「${ex.text.slice(0, 1200)}」
${ex.note ? `摘录者的批注：${ex.note.slice(0, 200)}\n` : ''}
请模拟读者看到这句话后的评论区。
${VOICE_PROMPT[voice].replace(/\{CH\}/g, chL).replace(/\{CHAR\}/g, ex.charName)}
强度：${INTENSITY[s.intensity] || INTENSITY.normal}
要求：共 ${voice === 'dm' ? Math.max(n, 10) : voice === 'qian' ? 1 : n} 条顶层评论，内容要紧扣这句话和角色「${ex.charName}」，不要重复；${voice === 'dm' || voice === 'qian' ? '' : '其中 2-3 条带 1-3 条 replies（楼中楼）。'}${authorLine}
likes 为整数，热评高、普通评论低，差距自然。
只输出 JSON，格式：
{${voice === 'x' ? '"charHandle":"角色handle",' : ''}${voice === 'xhs' ? '"title":"笔记标题","topics":["话题1","话题2","话题3"],' : ''}${voice === 'ao3' ? '"self":"角色本人的自评",' : ''}${voice === 'weibo' ? '"hot":"热搜词条",' : ''}${voice === 'douban' ? '"title":"帖子标题","group":"小组名",' : ''}${voice === 'zhihu' ? '"title":"问题标题",' : ''}${voice === 'qian' ? '"level":"上上签",' : ''}"comments":[{"nick":"昵称",${voice === 'x' ? '"handle":"英文handle",' : ''}"text":"评论内容",${voice === 'jj' ? '"tag":"分评 或 ' + chL + '",' : ''}"likes":12,"author":false,"replies":[{"nick":"昵称",${voice === 'x' ? '"handle":"handle",' : ''}"text":"回复内容","author":false}]}]}`;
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
        tag: String(c.tag ?? '').trim().slice(0, 12), self: !!c.self,
        replies: (Array.isArray(c.replies) ? c.replies : []).map((r, k) => normComment({ ...r, replies: [] }, k)).filter(Boolean).slice(0, 5),
    };
}
function parseComments(raw) {
    const j = looseJson(raw);
    let arr = null, handle = '', title = '', topics = [], self = '', hot = '', group = '', level = '';
    if (Array.isArray(j)) arr = j; else if (j && typeof j === 'object') { arr = j.comments || j.data || j.list; handle = j.charHandle || j.handle || ''; title = String(j.title || '').trim().slice(0, 40); self = String(j.self || j.selfComment || '').trim().slice(0, 600); hot = String(j.hot || '').replace(/#/g, '').trim().slice(0, 24); group = String(j.group || '').trim().slice(0, 20); level = String(j.level || '').replace(/[^\u4e00-\u9fa5]/g, '').slice(0, 5); topics = (Array.isArray(j.topics) ? j.topics : []).map(x => String(x).replace(/^#/, '').trim().slice(0, 14)).filter(Boolean).slice(0, 6); }
    let list = Array.isArray(arr) ? arr.map(normComment).filter(Boolean) : [];
    if (!list.length) {
        // 兜底：一行一条「昵称：内容」
        list = String(raw).split('\n').map(l => l.replace(/^\s*[-*\d.、]+\s*/, '').match(/^(.{1,16}?)[：:]\s*(.{2,})$/)).filter(Boolean).map((m, i) => normComment({ nick: m[1], text: m[2] }, i)).filter(Boolean);
    }
    return { list, charHandle: String(handle).replace(/^@/, '').trim(), title, topics, self, hot, group, level };
}
const BUSY = new Map(); // ex.id+voice -> status text
async function generateComments(ex, voice, onStatus) {
    const key = ex.id + ':' + voice; if (BUSY.has(key)) return false;
    let ok = false;
    BUSY.set(key, '正在生成评论…'); onStatus?.();
    try {
        const { system, user } = buildPrompt(ex, voice);
        const raw = await llm(system, user, t => { BUSY.set(key, t); onStatus?.(); });
        const { list, charHandle, title, topics, self, hot, group, level } = parseComments(raw);
        if (!list.length) throw new Error('没解析出评论，点「重新生成」再试一次');
        if (voice === 'ao3' && self && !list.some(c => c.self)) list.unshift({ nick: ex.charName, handle: '', text: self, likes: 0, author: true, tag: '角色自评', self: true, replies: [] });
        const fresh = CACHE.find(x => x.id === ex.id) || ex;
        fresh.comments = fresh.comments || {};
        fresh.comments[voice] = { list, at: Date.now(), charHandle, title, topics, self, hot, group, level };
        await saveEx(fresh); ok = true;
        toast(`已生成 ${list.length} 条${VOICES[voice]}评论，已存进书摘`, 'success');
    } catch (e) {
        console.warn('[书摘] 生成失败', e);
        toast((is429(e) ? '接口太忙（429），稍后再试' : '生成失败：' + errText(e).slice(0, 80)), 'error');
    } finally { BUSY.delete(key); onStatus?.(); }
    return ok;
}

/* ---------------- 卡片渲染（预览与导出同一份 HTML + CSS） ---------------- */
function paras(t) { return String(t).split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p class="szp">${esc(x)}</p>`).join(''); }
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
    // 1.3.9：先按原文分段，每段从新的一行开始，不和上一段拼在一行
    const t = String(text).replace(/[「」“”"『』]/g, '').replace(/[ \t]+/g, ' ').trim();
    const parts = t.split(/\n+/).flatMap(pg => { const a = pg.trim().split(/(?<=[。！？!?…；;，,、—])/).map(x => x.trim()).filter(Boolean); if (a.length) a[a.length - 1] += '\n'; return a; });
    const out = []; let cur = '';
    const push = x => { x = x.replace(/[，,。、；;]+$/, '').trim(); if (x) out.push(x); };
    for (let p of parts) {
        const brk = p.endsWith('\n'); p = p.replace(/\n$/, '');
        if (cur && Array.from(cur + p).length > max) { push(cur); cur = ''; }
        // 没有标点的超长句子硬切
        while (Array.from(cur + p).length > max * 1.5) { const a = Array.from(cur + p); push(a.slice(0, max).join('')); p = a.slice(max).join(''); cur = ''; }
        cur += p;
        if (brk) { push(cur); cur = ''; }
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
    try { const c = (ctx().characters || []).find(x => x?.name === (ex._nm0 ?? ex.charName)); if (c?.avatar && c.avatar !== 'none') return '/characters/' + encodeURIComponent(c.avatar); } catch (e) { /* */ }
    return '';
}
function avCropOf(x) { const c = (S().avCrop || {})[groupKey(x)]; return c?.url || ''; }
function bigAvatar(ex) { return avCropOf(ex) || ex.charPhoto || fullAvatarUrl(ex) || ex.charAvatar || ''; }
const REGIONS = ['江苏', '上海', '浙江', '广东', '北京', '四川', '湖北', '福建', '山东', '重庆'];
const FRIENDS = ['阿柚', 'Momo', '小林', '周周', '橘子汽水', 'Ray', '芒果布丁', '陈同学'];
function authorTag(voice) { return ['x', 'pyq', 'xhs', 'weibo', 'qzone', 'ao3'].includes(voice) ? '本人' : voice === 'douban' ? '楼主' : '作者'; }
function renderCard(ex, tplId, opt = {}) {
    // 1.3.9：名字打码 / 替换 —— 渲染前把摘录、名字、标题、评论、回信里的名字换掉
    const M = maskCfg(); let html;
    if (maskOn(M) && ex) {
        const mk = makeMasker(ex, M);
        MASK_RT = { u: mk.side('u', userNameRaw()), c: mk.side('c', charNameRaw()) };
        try { html = maskHtml(renderCard0(maskEx(ex, mk), tplId, opt)); } finally { MASK_RT = null; }
    } else html = renderCard0(ex, tplId, opt);
    return html.replace(/style="([^"]*)"/g, (a, st) => `style="${szScaleCss(st)}"`);
}
/* ---------------- 1.3.9：名字打码 / 替换 ---------------- */
const ICON_MASK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3.5" y="8" width="17" height="8" rx="4" fill="currentColor" fill-opacity=".18"/><path d="M7 12h10"/></svg>';
let MASK_RT = null; // 渲染卡片期间：userName() / charNameFallback() 返回处理后的名字
const MASK_MODES = { none: '不处理', mask: '打码', replace: '替换' };
const MASK_D = { u: 'none', c: 'none', uText: 'user', cText: 'char', uAlias: '', cAlias: '' };
const MK_W = '\uE0F0', MK_N = '\uE0F1'; // 打码占位：宽字（中文）/ 窄字（字母数字）
function maskCfg() { const m = { ...MASK_D, ...(S().mask || {}) }; if (!MASK_MODES[m.u]) m.u = 'none'; if (!MASK_MODES[m.c]) m.c = 'none'; return m; }
function maskOn(m = maskCfg()) { return m.u !== 'none' || m.c !== 'none'; }
function setMask(k, v) { const s = S(); s.mask = { ...maskCfg(), [k]: v }; save(); }
function aliasList(t) { return String(t || '').split(/[,，、;；\n]+/).map(x => x.trim()).filter(Boolean); }
const MASK_STOP = new Set(['我', '你', '他', '她', '它', '角色', '用户', '{{user}}', '{{char}}']);
function nameForms(list, explicit) {
    const out = new Set();
    for (let n of list) {
        n = String(n || '').trim(); if (!n || MASK_STOP.has(n.toLowerCase())) continue;
        const L = Array.from(n).length;
        if (L >= 2 || explicit.has(n)) out.add(n);
        // 全名里的名 / 姓名分开写（如「沈 迟宵」「Alice Lin」「迟宵·沈」）
        const ps = n.split(/[\s·•・.\-_（）()【】\[\]「」]+/).filter(x => Array.from(x).length >= 2 && !MASK_STOP.has(x.toLowerCase()));
        if (ps.length > 1) ps.forEach(p => out.add(p));
    }
    return out;
}
function cardNames(name) {
    const out = [];
    try { for (const c of ctx().characters || []) if (c && (c.name === name || c.data?.name === name)) { out.push(c.name, c.data?.name); } } catch (e) { /* */ }
    return out;
}
function personaNames(ex) {
    const out = [];
    try {
        const pu = ctx().powerUserSettings || {}; const ps = pu.personas || {};
        const m = String(ex?.isUser ? ex.avatarSrc || '' : '').match(/[?&]file=([^&#]+)/);
        if (m) { const f = decodeURIComponent(m[1]); if (ps[f]) out.push(ps[f]); }
        if (pu.user_avatar && ps[pu.user_avatar]) out.push(ps[pu.user_avatar]);
    } catch (e) { /* */ }
    return out;
}
function makeMasker(ex, M) {
    const explicit = new Set([...aliasList(M.uAlias), ...aliasList(M.cAlias)]);
    const uRaw = [userNameRaw(), ...personaNames(ex), ...aliasList(M.uAlias)];
    const cRaw = [...aliasList(M.cAlias)];
    const nm = ex._nm0 ?? ex.charName;
    if (ex.isUser) uRaw.push(nm); else { cRaw.push(nm, ...cardNames(nm)); }
    try { if (String(chatTitle().id) === String(ex.chatId) || !ex.chatId) cRaw.push(charNameRaw(), ...cardNames(charNameRaw())); } catch (e) { /* */ }
    const map = new Map();
    if (M.c !== 'none') for (const n of nameForms(cRaw, explicit)) map.set(n.toLowerCase(), 'c');
    if (M.u !== 'none') for (const n of nameForms(uRaw, explicit)) map.set(n.toLowerCase(), 'u'); // 同名时按用户处理
    const names = [...map.keys()].sort((a, b) => b.length - a.length);
    const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = names.length ? new RegExp(names.map(n => /^[a-z0-9]/i.test(n) ? `(?<![A-Za-z0-9])${reEsc(n)}` + (/[a-z0-9]$/i.test(n) ? '(?![A-Za-z0-9])' : '') : reEsc(n) + (/[a-z0-9]$/i.test(n) ? '(?![A-Za-z0-9])' : '')).join('|'), 'gi') : null;
    const out = (side, hit) => {
        if (M[side] === 'replace') return String(M[side + 'Text'] ?? '').trim() || (side === 'u' ? 'user' : 'char');
        return Array.from(hit).map(ch => /[\x00-\x7f]/.test(ch) ? MK_N : MK_W).join('');
    };
    const apply = str => (re && typeof str === 'string' && str) ? str.replace(re, hit => out(map.get(hit.toLowerCase()) || 'c', hit)) : str;
    // 整个名字字段（当前用户 / 角色名）：本身就是名字，按这一侧处理；里面带别名的也替换
    const side = (sd, name) => { if (M[sd] === 'none') return apply(name); return map.has(String(name).toLowerCase()) || Array.from(String(name)).length < 2 ? out(sd, String(name || '?')) : apply(name); };
    return { apply, side, isUserSide: !!ex.isUser };
}
function deepMask(v, f, d = 0) {
    if (d > 6 || v == null) return v;
    if (typeof v === 'string') return f(v);
    if (Array.isArray(v)) return v.map(x => deepMask(x, f, d + 1));
    if (typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = /^(at|likes|id|handle|charHandle|blob|url|src)$/i.test(k) ? v[k] : deepMask(v[k], f, d + 1); return o; }
    return v;
}
function maskEx(ex, mk) {
    const nm = ex._nm0 ?? ex.charName;
    const x = { ...ex, _nm0: nm };
    x.charName = mk.side(ex.isUser ? 'u' : 'c', nm);
    for (const k of ['text', 'note', 'chatName', 'chapter']) if (typeof ex[k] === 'string') x[k] = mk.apply(ex[k]);
    if (Array.isArray(ex.tags)) x.tags = ex.tags.map(mk.apply);
    if (ex.comments) x.comments = deepMask(ex.comments, mk.apply);
    if (ex.reply) x.reply = deepMask(ex.reply, mk.apply);
    return x;
}
// 打码占位 → 和名字一样长的圆角色块（属性里换成 ■）
function maskHtml(html) {
    if (!/[\uE0F0\uE0F1]/.test(html)) return html;
    html = html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (a, o, c, e) => o + c.replace(/[\uE0F0\uE0F1]/g, '') + e);
    html = html.replace(/(\s[\w:-]+=")([^"]*)"/g, (a, k, v) => /[\uE0F0\uE0F1]/.test(v) ? `${k}${v.replace(/[\uE0F0\uE0F1]/g, '■')}"` : a);
    return html.replace(/[\uE0F0\uE0F1]+/g, run => { const a = Array.from(run); const w = a.reduce((s, c) => s + (c === MK_W ? 1 : 0.58), 0); return `<span class="szm" style="width:${w.toFixed(2)}em"></span>`; });
}
function maskBoxHtml() {
    const M = maskCfg();
    const side = (k, lb) => `<div class="sz-mask-side" data-side="${k}">
<div class="sz-row sz-row-col"><span class="sz-row-l">${lb}名字</span><div class="sz-seg sz-mask-seg">${Object.entries(MASK_MODES).map(([m, v]) => `<button type="button" data-mask-mode="${m}" data-mask-k="${k}" class="${M[k] === m ? 'on' : ''}">${v}</button>`).join('')}</div></div>
<div class="sz-mask-rep" ${M[k] === 'replace' ? '' : 'hidden'}><input class="sz-input" type="text" maxlength="20" data-mask-in="${k}Text" value="${esc(M[k + 'Text'])}" placeholder="${k === 'u' ? 'user' : 'char'}"></div>
<input class="sz-input sz-mask-alias" type="text" maxlength="200" data-mask-in="${k}Alias" value="${esc(M[k + 'Alias'])}" placeholder="其他叫法（可选，逗号分隔）">
</div>`;
    return `<div class="sz-mask-box">${side('u', '用户')}${side('c', '角色')}<p class="sz-hint">作用于摘录正文、卡片上显示的名字 / 标题、读者评论和回信；只影响图片，不改原文。会自动认出用户名、角色卡名、人设名和全名里的名字。</p></div>`;
}
function bindMaskBox(box, onChange) {
    box.addEventListener('click', e => {
        const b = e.target.closest('[data-mask-mode]'); if (!b || !box.contains(b)) return;
        e.stopPropagation();
        const k = b.dataset.maskK; setMask(k, b.dataset.maskMode);
        box.querySelectorAll(`[data-mask-k="${k}"]`).forEach(x => x.classList.toggle('on', x === b));
        const rep = box.querySelector(`[data-side="${k}"] .sz-mask-rep`); if (rep) rep.hidden = b.dataset.maskMode !== 'replace';
        onChange?.();
    });
    let t = 0;
    box.querySelectorAll('[data-mask-in]').forEach(i => i.addEventListener('input', () => { setMask(i.dataset.maskIn, i.value); clearTimeout(t); t = setTimeout(() => onChange?.(), 250); }));
}
function maskSummary() { const M = maskCfg(); if (!maskOn(M)) return '名字打码'; const f = k => M[k] === 'mask' ? '打码' : M[k] === 'replace' ? '→' + (String(M[k + 'Text'] || '').trim() || (k === 'u' ? 'user' : 'char')) : ''; return ['用户' + f('u'), '角色' + f('c')].filter(x => x.length > 2).join(' · '); }
function renderCard0(ex, tplId, opt = {}) {
    const avS = avCropOf(ex) || ex.charAvatar || fullAvatarUrl(ex); // 旧摘录没存头像时用角色原图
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
        const dbR = cms.find(c => /豆包/.test(c.nick));
        const um = cms.find(c => /^(用户|我)$/.test(c.nick));
        const sugg = cms.filter(c => /追问/.test(c.nick)).slice(0, 3);
        const dbAv = cls => `<span class="${cls} db-logo"><i>豆</i></span>`;
        const uB = txt => `<div class="db-u"><div class="db-ub">${txt}</div></div>`;
        const aB = (txt, acts, a) => `<div class="db-a">${a}<div class="db-am"><div class="db-ab">${txt}</div>${acts ? `<div class="db-acts">${SVG.copy}${SVG.redo}${SVG.thumb}${SVG.thumbD}${SVG.nShare}</div>` : ''}</div></div>`;
        const quote = `<p class="db-qn">${esc(ex.charName)}：</p>${paras(ex.text)}`;
        const chat = dbR || !um
            ? uB(quote) + (dbR ? aB(paras(dbR.text), true, dbAv('db-aav')) : '') + (note ? uB(esc(note)) : '')
            : uB(esc(um.text)) + aB(paras(ex.text), true, cAv(ex.charName, avS, 'db-aav')) + (note ? uB(esc(note)) : '');
        body = `<div class="szc szc-db">
<div class="db-bar"><span class="db-back">${SVG.nBack}</span>${dbAv('db-av')}<div class="db-id"><b>豆包</b><small>内容由 AI 生成</small></div><span class="db-ic">${SVG.phone}${SVG.nMore}</span></div>
<div class="db-chat">
<div class="db-time">${fmt(ex.saidAt, 'md').slice(6)}</div>
${chat}
${sugg.length ? `<div class="db-sg">${sugg.map(x => `<span>${esc(x.text)}<i>→</i></span>`).join('')}</div>` : ''}
</div>
<div class="db-in"><span class="db-in-c">${SVG.nCam}</span><span class="db-in-t">发消息...</span><span class="db-in-v">${SVG.mic}</span><span class="db-in-p">${SVG.plus}</span></div>
</div>`;
    } else if (MORE[t.id]) {
        body = MORE[t.id]({ ex, t, r, s, note, book, ch, chE, cdata, cms, has, nAll, d, avS, photo: bigAvatar(ex), nm: ex.charName, un: userName(), opt });
    } else { // custom
        const o = custOpt(); const vc = t.voice; const showCm = has && o.comments;
        const head = o.avatar || o.name || o.date;
        const cm = cms.map(c => {
            const nm = c.author && ['x', 'pyq', 'xhs', 'weibo', 'qzone', 'douban', 'zhihu', 'ao3'].includes(vc) ? ex.charName : c.nick;
            return `<div class="cu-c">${o.avatar ? cAv(nm, c.author ? avS : '', 'cu-cav') : ''}<div class="cu-cb"><div class="cu-cn"><b>${esc(nm)}</b>${c.author ? `<em>${authorTag(vc)}</em>` : ''}${c.likes ? `<small>♡ ${kNum(c.likes)}</small>` : ''}</div><div class="cu-ct">${esc(c.text)}</div>${c.replies.length ? `<div class="cu-rs">${c.replies.map(x => `<p><b>${esc(x.author && ['x', 'pyq', 'xhs', 'weibo', 'qzone', 'douban', 'zhihu', 'ao3'].includes(vc) ? ex.charName : x.nick)}</b>${x.author ? `<em>${authorTag(vc)}</em>` : ''}：${esc(x.text)}</p>`).join('')}</div>` : ''}</div></div>`;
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
    return withReply(body, ex, opt);
}

/* ---------------- 1.2.0 新模板 ---------------- */
const MORE = {};
let CSS_MORE = '';
const F_HAND = '"LXGW WenKai","LXGW WenKai Screen","霞鹜文楷","Kaiti SC","STKaiti","KaiTi","楷体","BiauKai","Xingkai SC","Ma Shan Zheng","Noto Serif SC",cursive,serif';
const F_SERIF = '"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun","Noto Serif CJK SC",Georgia,serif';
const F_MONO = '"SF Mono",Menlo,Consolas,"Courier New","Noto Sans Mono CJK SC","Noto Sans Mono",monospace';
/* 1.3.1：每个模板可单独换字体 / 整体字号（S().tplFonts[id] = { f, k }） */
const TPL_FONTS = {
    '': { n: '模板默认', st: '' },
    hei: { n: '黑体', st: '"PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Source Han Sans SC","Microsoft YaHei",sans-serif' },
    song: { n: '宋体', st: F_SERIF },
    kai: { n: '楷体', st: '"Kaiti SC","STKaiti","KaiTi","楷体","BiauKai","LXGW WenKai","霞鹜文楷","Noto Serif SC",serif' },
    wenkai: { n: '文楷', st: F_HAND },
    fang: { n: '仿宋', st: '"STFangsong","FangSong","仿宋","FangSong_GB2312","Noto Serif SC","Songti SC",serif' },
    yuan: { n: '圆体', st: '"Yuanti SC","STYuanti","YouYuan","幼圆","Hiragino Maru Gothic ProN","Varela Round","PingFang SC","Noto Sans SC",sans-serif' },
    sans: { n: '系统无衬线', st: '-apple-system,"Helvetica Neue",Arial,"PingFang SC","Noto Sans SC",sans-serif' },
    georgia: { n: '西文衬线', st: 'Georgia,"Times New Roman",' + F_SERIF },
    mono: { n: '等宽', st: F_MONO },
};
const TF_K = [0.8, 1.3];
function tplFontOf(id) {
    const o = (S().tplFonts || {})[id] || {};
    const f = TPL_FONTS[o.f] ? o.f : ''; const k = clamp(+o.k || 1, TF_K[0], TF_K[1]);
    return { f, k: Math.round(k * 100) / 100 };
}
function setTplFont(id, key, v) {
    const s = S(); s.tplFonts = s.tplFonts || {}; const o = { ...(s.tplFonts[id] || {}), [key]: v };
    if (!o.f) delete o.f; if (!o.k || +o.k === 1) delete o.k;
    if (Object.keys(o).length) s.tplFonts[id] = o; else delete s.tplFonts[id];
    save();
}
function tplFontStyle(id) {
    const { f, k } = tplFontOf(id); let st = '';
    if (f) st += `--szuf:${TPL_FONTS[f].st};`;
    if (k !== 1) st += `--szk:${k};`;
    return st;
}
// 卡片 CSS 里的 px 字号 / 行高都乘上 --szk（默认 1，不影响原样式）
function szScaleCss(css) { return css.replace(/(font-size|line-height):(\d+(?:\.\d+)?)px/g, (a, p, n) => `${p}:calc(${n}px*var(--szk,1))`); }
const CARD_FONT_CSS = `
.szc[style*="--szuf"],.szc[style*="--szuf"] *{font-family:var(--szuf),"Apple Color Emoji","Noto Color Emoji" !important;}
`;
// 长文自动缩字：start 字以内用 base，之后每 per 字小 1px，最小 min
function fz(text, base, min, start, per) { const L = Array.from(String(text || '')).length; return +Math.max(min, Math.min(base, base - Math.max(0, L - start) / per)).toFixed(1); }
function plines(t) { return String(t).split(/\n+/).map(x => x.trim()).filter(Boolean); }
// 拆成若干句，每块不超过 max 字
function chunks(text, max) {
    const ends = /(?<=[。！？!?；;\n][”」』"']?)(?![”」』"'])/, commas = /(?<=[，,、：:][”」』"']?)(?![”」』"'])/;
    const out = []; let cur = '';
    const add = p => { if (cur && Array.from(cur + p).length > max) { out.push(cur); cur = ''; } cur += p; };
    for (const sent of String(text).replace(/[ \t]+/g, ' ').split(ends).map(x => x.trim()).filter(Boolean)) {
        if (Array.from(sent).length <= max) { add(sent); continue; }
        for (let p of sent.split(commas).filter(Boolean)) {
            while (Array.from(p).length > max * 1.4) { const a = Array.from(p); add(a.slice(0, max).join('')); p = a.slice(max).join(''); }
            add(p);
        }
    }
    if (cur) out.push(cur);
    const o2 = out.map(x => x.replace(/[，,、：:]+$/, '')).filter(Boolean);
    return o2.length ? o2 : [String(text)];
}
function cmWhen(ex, r, st) { st.m = (st.m || 0) + 2 + r() * 90; return ex.saidAt + st.m * 60e3; }
MORE.ao3 = K => {
    const { ex, r, note, book, ch, cdata, cms, nAll, avS, nm, un } = K;
    const self = cms.find(c => c.self) || (cdata?.self ? { text: cdata.self, self: true } : null);
    const rest = cms.filter(c => !c.self);
    const words = Array.from(String(ex.text).replace(/\s/g, '')).length;
    const kudos = Math.round(260 + r() * 2600), hits = Math.round(kudos * (9 + r() * 8)), bms = Math.round(kudos * (.12 + r() * .2));
    const cn = chapterNo(ex); const day = fmt(ex.saidAt, 'full').slice(0, 10);
    const tg = a => a.map(x => `<span class="a3-tg">${esc(x)}</span>`).join('');
    const tags = [...(ex.tags || []), 'Fluff and Angst', 'Slow Burn', 'Mutual Pining', 'Hurt/Comfort'].slice(0, 6);
    const st = {};
    const cm = (c, sub) => {
        const isC = c.author || c.self; const who = isC ? nm : c.nick;
        return `<div class="a3-c${sub ? ' sub' : ''}${c.self ? ' self' : ''}"><div class="a3-ch">${cAv(who, isC ? avS : '', 'a3-cav')}<div><b>${esc(who)}</b>${c.self ? '<em>角色自评</em>' : c.author ? '<em>Character</em>' : ''}<small>on Chapter ${cn} · ${fmt(cmWhen(ex, r, st), 'full').slice(0, 16)}</small></div></div><div class="a3-ct">${esc(c.text)}</div><div class="a3-cf">Reply · Thread${c.self ? '' : ' · Parent Thread'}</div></div>`;
    };
    const cmHtml = (self ? cm(self, false) : '') + rest.map(c => cm(c, false) + c.replies.map(x => cm(x, true)).join('')).join('');
    const kn = [...new Set(rest.map(c => c.nick))].slice(0, 4);
    return `<div class="szc szc-a3">
<div class="a3-top"><b class="a3-logo">Archive of Our Own</b><small>beta</small></div>
<div class="a3-nav">Works · ${esc(book)}</div>
<div class="a3-meta">
<div class="a3-row"><b>Rating:</b>${tg(['Teen And Up Audiences'])}</div>
<div class="a3-row"><b>Archive Warning:</b>${tg(['No Archive Warnings Apply'])}</div>
<div class="a3-row"><b>Fandom:</b>${tg([book])}</div>
<div class="a3-row"><b>Relationship:</b>${tg([`${nm}/${ex.isUser ? charNameFallback() : un}`])}</div>
<div class="a3-row"><b>Characters:</b>${tg([nm, ex.isUser ? charNameFallback() : un])}</div>
<div class="a3-row"><b>Additional Tags:</b>${tg(tags)}</div>
<div class="a3-row"><b>Language:</b><span>中文-普通话 國語</span></div>
<div class="a3-stats"><span>Published: <i>${day}</i></span><span>Words: <i>${words.toLocaleString('en-US')}</i></span><span>Chapters: <i>${cn}/?</i></span><span>Comments: <i>${nAll}</i></span><span>Kudos: <i>${kudos.toLocaleString('en-US')}</i></span><span>Bookmarks: <i>${bms}</i></span><span>Hits: <i>${hits.toLocaleString('en-US')}</i></span></div>
</div>
<div class="a3-work">
<div class="a3-title">${esc(book)}</div>
<div class="a3-by">${esc(nm)}</div>
<div class="a3-chap">Chapter ${cn}${ch ? `: ${esc(ch)}` : ''}</div>
${note ? `<div class="a3-notes"><b>Notes:</b>${esc(note)}</div>` : ''}
<div class="a3-text k-text">${paras(ex.text)}</div>
</div>
<div class="a3-kudos">${SVG.heart}<span>${kn.map(esc).join(', ')}${kn.length ? ' and ' : ''}${(kudos - kn.length).toLocaleString('en-US')} more users left kudos on this work!</span></div>
${cmHtml ? `<div class="a3-cms"><div class="a3-cmh">Comments (${nAll})</div>${cmHtml}</div>` : ''}
</div>`;
};
CSS_MORE += `
.szc-a3{background:var(--c-pa);font-size:14px;}
.szc-a3 .a3-top{display:flex;align-items:baseline;gap:6px;padding:12px 16px;background:var(--c-ac);color:#fff;}
.szc-a3 .a3-logo{font-family:Georgia,"Times New Roman",serif;font-size:19px;font-weight:400;letter-spacing:.3px;color:#fff;}
.szc-a3 .a3-top small{font-size:10px;color:#fff;opacity:.8;}
.szc-a3 .a3-nav{padding:6px 16px;font-size:12px;color:var(--c-sub);border-bottom:1px solid var(--c-line);}
.szc-a3 .a3-meta{margin:12px 14px;padding:10px 12px;border:1px solid var(--c-line2);border-radius:4px;font-size:12px;line-height:1.5;}
.szc-a3 .a3-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 6px;margin-bottom:5px;}
.szc-a3 .a3-row>b{font-weight:700;color:var(--c-tx);margin-right:2px;}
.szc-a3 .a3-tg{color:var(--c-acT);border-bottom:1px dotted var(--c-ac45);}
.szc-a3 .a3-tg:not(:last-child)::after{content:",";color:var(--c-sub);}
.szc-a3 .a3-stats{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:8px;padding-top:7px;border-top:1px solid var(--c-line);font-size:11.5px;color:var(--c-sub);}
.szc-a3 .a3-stats i{font-style:normal;color:var(--c-tx);}
.szc-a3 .a3-work{padding:4px 20px 14px;}
.szc-a3 .a3-title{font-family:Georgia,${F_SERIF};font-size:21px;text-align:center;color:var(--c-acT);line-height:1.35;}
.szc-a3 .a3-by{text-align:center;font-size:13px;color:var(--c-acT);margin:4px 0 12px;}
.szc-a3 .a3-chap{font-family:Georgia,${F_SERIF};font-size:15px;text-align:center;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--c-line);}
.szc-a3 .a3-notes{margin-bottom:12px;padding:8px 10px;background:var(--c-cm);font-size:12.5px;color:var(--c-tx2);border-left:3px solid var(--c-ac45);}
.szc-a3 .a3-notes b{display:block;}
.szc-a3 .a3-text{font-size:15px;line-height:1.85;font-family:${F_SERIF};}
.szc-a3 .a3-text p{margin-bottom:10px;}
.szc-a3 .a3-kudos{display:flex;gap:6px;align-items:flex-start;margin:0 14px 12px;padding:8px 10px;background:var(--c-cm);border-radius:4px;font-size:12px;color:var(--c-tx2);}
.szc-a3 .a3-kudos svg{width:14px;height:14px;color:var(--c-ac);margin-top:2px;}
.szc-a3 .a3-cms{padding:0 14px 14px;}
.szc-a3 .a3-cmh{font-family:Georgia,serif;font-size:15px;padding:8px 0;border-top:1px solid var(--c-line2);}
.szc-a3 .a3-c{border:1px solid var(--c-line2);border-radius:4px;margin-bottom:8px;background:var(--c-pa);}
.szc-a3 .a3-c.sub{margin-left:18px;}
.szc-a3 .a3-c.self{border-color:var(--c-ac45);background:var(--c-ac06);}
.szc-a3 .a3-ch{display:flex;gap:8px;align-items:center;padding:6px 9px;background:var(--c-cm);border-bottom:1px solid var(--c-line);}
.szc-a3 .a3-c.self .a3-ch{background:var(--c-ac12);}
.szc-a3 .a3-ch>div{min-width:0;font-size:12.5px;line-height:1.35;}
.szc-a3 .a3-ch b{color:var(--c-acT);}
.szc-a3 .a3-ch small{display:block;font-size:10.5px;color:var(--c-sub);}
.szc-a3 em{font-style:normal;font-size:10px;padding:1px 5px;margin-left:5px;border-radius:3px;background:var(--c-ac);color:#fff;}
.szc-a3 .a3-cav{width:30px;height:30px;flex:none;overflow:hidden;border-radius:2px;display:block;}
.szc-a3 .a3-cav i{font-size:13px;}
.szc-a3 .a3-ct{padding:8px 10px 4px;font-size:13.5px;line-height:1.6;}
.szc-a3 .a3-cf{padding:0 10px 7px;font-size:11px;color:var(--c-sub);text-align:right;}
`;

MORE.lofter = K => {
    const { ex, r, note, book, ch, cms, has, nAll, avS, nm } = K;
    const likes = Math.round(120 + r() * 3000), recs = Math.round(likes * (.2 + r() * .3)), heat = likes + recs + nAll;
    const tags = [book, nm, ...(ex.tags || [])].filter(Boolean).slice(0, 6);
    const st = {};
    const one = (c, sub) => { const who = c.author ? nm : c.nick; return `<div class="lf-c${sub ? ' sub' : ''}">${cAv(who, c.author ? avS : '', 'lf-cav')}<div class="lf-cb"><div class="lf-cn"><b>${esc(who)}</b>${c.author ? '<em>作者</em>' : ''}<span>${c.likes ? SVG.heart + kNum(c.likes) : ''}</span></div><div class="lf-ct">${esc(c.text)}</div><div class="lf-cf">${fmt(cmWhen(ex, r, st), 'md')}</div></div></div>`; };
    return `<div class="szc szc-lf">
<div class="lf-bar"><span class="lf-back">${SVG.nBack}</span><b class="lf-logo">LOFTER</b><span class="lf-more">···</span></div>
<div class="lf-au">${cAv(nm, avS, 'lf-av')}<div class="lf-id"><b>${esc(nm)}</b><small>${fmt(ex.saidAt, 'md')}</small></div><span class="lf-fo">+ 关注</span></div>
<div class="lf-title">${esc(book)}${ch ? ` · ${esc(ch)}` : ''}</div>
<div class="lf-text k-text">${paras(ex.text)}</div>
${note ? `<div class="lf-note">${esc(note)}</div>` : ''}
<div class="lf-tags">${tags.map(x => `<span>#${esc(x)}</span>`).join('')}</div>
<div class="lf-stat"><span class="lf-heat">热度 ${kNum(heat)}</span><span class="lf-h">${SVG.heart}${kNum(likes)}</span><span class="lf-r">${SVG.thumb}${kNum(recs)}</span><span>${SVG.bubble}${nAll}</span></div>
${has ? `<div class="lf-cmh">评论 ${nAll}</div><div class="lf-cms">${cms.map(c => one(c, false) + c.replies.map(x => one(x, true)).join('')).join('')}</div>` : ''}
</div>`;
};
CSS_MORE += `
.szc-lf{background:var(--c-pa);}
.szc-lf .lf-bar{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--c-line);}
.szc-lf .lf-back svg{width:10px;height:17px;}
.szc-lf .lf-logo{font-size:17px;letter-spacing:2px;font-weight:800;color:var(--c-acT);}
.szc-lf .lf-more{color:var(--c-sub);font-weight:700;}
.szc-lf .lf-au{display:flex;align-items:center;gap:10px;padding:14px 18px 6px;}
.szc-lf .lf-av{width:40px;height:40px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-lf .lf-id{flex:1;min-width:0;line-height:1.35;}
.szc-lf .lf-id b{font-size:15px;}
.szc-lf .lf-id small{display:block;font-size:11.5px;color:var(--c-sub);}
.szc-lf .lf-fo{font-size:12.5px;color:var(--c-acT);border:1px solid var(--c-ac);border-radius:99px;padding:2px 12px;}
.szc-lf .lf-title{padding:10px 18px 4px;font-size:18px;font-weight:700;}
.szc-lf .lf-text{padding:6px 18px 4px;font-size:15.5px;line-height:1.9;}
.szc-lf .lf-text p{margin-bottom:10px;}
.szc-lf .lf-note{margin:4px 18px 8px;padding:8px 12px;border-left:3px solid var(--c-ac45);background:var(--c-ac06);font-size:13px;color:var(--c-tx2);}
.szc-lf .lf-tags{display:flex;flex-wrap:wrap;gap:6px;padding:4px 18px 12px;}
.szc-lf .lf-tags span{font-size:12px;padding:2px 10px;border-radius:99px;background:var(--c-bg);color:var(--c-tx2);}
.szc-lf .lf-stat{display:flex;align-items:center;gap:18px;padding:10px 18px;border-top:1px solid var(--c-line);font-size:13px;color:var(--c-sub);}
.szc-lf .lf-stat span{display:flex;align-items:center;gap:4px;}
.szc-lf .lf-stat svg{width:17px;height:17px;}
.szc-lf .lf-heat{margin-right:auto;}
.szc-lf .lf-h svg{color:#ff4d6a;fill:#ff4d6a;}
.szc-lf .lf-h svg path{fill:#ff4d6a;}
.szc-lf .lf-r svg{color:#3b82f6;}
.szc-lf .lf-r svg path{fill:#d6e6ff;}
.szc-lf .lf-cmh{padding:12px 18px 4px;font-size:14px;font-weight:700;border-top:8px solid var(--c-bg);}
.szc-lf .lf-cms{padding:0 18px 10px;background:var(--c-cm);}
.szc-lf .lf-c{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--c-line);}
.szc-lf .lf-c.sub{margin-left:42px;padding-top:4px;}
.szc-lf .lf-c:last-child{border-bottom:0;}
.szc-lf .lf-cav{width:32px;height:32px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-lf .lf-c.sub .lf-cav{width:24px;height:24px;}
.szc-lf .lf-cav i{font-size:13px;}
.szc-lf .lf-cb{flex:1;min-width:0;}
.szc-lf .lf-cn{display:flex;align-items:center;gap:5px;font-size:12.5px;color:var(--c-sub);}
.szc-lf .lf-cn b{font-weight:600;color:var(--c-tx2);}
.szc-lf .lf-cn span{margin-left:auto;display:flex;align-items:center;gap:2px;}
.szc-lf .lf-cn svg{width:13px;height:13px;}
.szc-lf em{font-style:normal;font-size:10px;padding:1px 5px;border-radius:3px;background:var(--c-ac);color:#fff;}
.szc-lf .lf-ct{font-size:14px;line-height:1.6;margin-top:2px;}
.szc-lf .lf-cf{font-size:11px;color:var(--c-sub);margin-top:2px;}
`;

MORE.duanping = K => {
    const { ex, r, note, book, ch, chE, cms, has, nAll } = K;
    const ps = plines(ex.text);
    const st = {};
    const one = (c, i) => `<div class="dp-c">${cAv(c.nick, '', 'dp-cav')}<div class="dp-cb"><div class="dp-cn"><b>${esc(c.nick)}</b><span class="dp-lv">Lv.${3 + (hash(c.nick) % 9)}</span>${i < 2 && c.likes ? '<span class="dp-hot">神评</span>' : ''}</div><div class="dp-ct">${esc(c.text)}</div>${c.replies.length ? `<div class="dp-rs">${c.replies.map(x => `<p><b>${esc(x.nick)}</b>：${esc(x.text)}</p>`).join('')}</div>` : ''}<div class="dp-cf"><span>${fmt(cmWhen(ex, r, st), 'md')}</span><span>${SVG.thumb}${c.likes ? kNum(c.likes) : '赞'}</span></div></div></div>`;
    const qShort = Array.from(String(ex.text).replace(/\s+/g, '')).slice(0, 36).join('') + (Array.from(ex.text).length > 36 ? '…' : '');
    return `<div class="szc szc-dp">
<div class="dp-bar"><span>${esc(book)}</span><span>${chE}</span></div>
<div class="dp-page">
${ch ? `<div class="dp-chap">${chE}</div>` : ''}
<div class="dp-text k-text" style="font-size:${fz(ex.text, 17, 15, 220, 60)}px">${ps.map((x, i) => `<p><span class="dp-ul">${esc(x)}</span><span class="dp-bub">${i === 0 && has ? nAll + Math.round(r() * 60) : Math.round(3 + r() * 300)}</span></p>`).join('')}</div>
${note ? `<div class="dp-note">${SVG.pen}${esc(note)}</div>` : ''}
<div class="dp-who">—— ${esc(K.nm)}</div>
</div>
${has ? `<div class="dp-panel"><div class="dp-ph"><b>段评</b><span>${nAll} 条</span><span class="dp-tab"><i class="on">最热</i><i>最新</i></span></div><div class="dp-q">${esc(qShort)}</div>${cms.map(one).join('')}</div>` : ''}
</div>`;
};
CSS_MORE += `
.szc-dp{background:var(--c-pa);}
.szc-dp .dp-bar{display:flex;justify-content:space-between;gap:10px;padding:10px 20px 0;font-size:11.5px;color:var(--c-sub);}
.szc-dp .dp-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-dp .dp-page{padding:14px 22px 16px;}
.szc-dp .dp-chap{font-size:21px;font-weight:700;margin-bottom:14px;}
.szc-dp .dp-text{line-height:2;font-family:${F_SERIF};}
.szc-dp .dp-text p{text-indent:2em;margin-bottom:8px;}
.szc-dp .dp-ul{border-bottom:1.5px dashed var(--c-ac);padding-bottom:1px;}
.szc-dp .dp-bub{display:inline-block;text-indent:0;margin-left:4px;padding:0 6px;min-width:20px;height:17px;line-height:17px;font-size:10.5px;font-family:-apple-system,"PingFang SC",sans-serif;text-align:center;color:#fff;background:var(--c-ac);border-radius:9px 9px 9px 2px;vertical-align:3px;}
.szc-dp .dp-note{display:flex;gap:6px;margin-top:6px;padding:8px 10px;background:var(--c-ac06);border-radius:6px;font-size:13px;color:var(--c-tx2);}
.szc-dp .dp-note svg{width:14px;height:14px;margin-top:3px;color:var(--c-acT);}
.szc-dp .dp-who{text-align:right;font-size:12.5px;color:var(--c-sub);margin-top:8px;}
.szc-dp .dp-panel{background:var(--c-cm);border-radius:16px 16px 0 0;box-shadow:0 -4px 14px rgba(0,0,0,.06);padding:12px 16px 10px;}
.szc-dp .dp-ph{display:flex;align-items:center;gap:6px;}
.szc-dp .dp-ph b{font-size:16px;}
.szc-dp .dp-ph>span{font-size:12px;color:var(--c-sub);}
.szc-dp .dp-tab{margin-left:auto;display:flex;gap:10px;font-size:12px;}
.szc-dp .dp-tab i{font-style:normal;color:var(--c-sub);}
.szc-dp .dp-tab i.on{color:var(--c-acT);font-weight:700;}
.szc-dp .dp-q{margin:8px 0 4px;padding:6px 10px;border-left:3px solid var(--c-ac);background:var(--c-ac06);font-size:12.5px;color:var(--c-tx2);}
.szc-dp .dp-c{display:flex;gap:10px;padding:11px 0;border-bottom:1px solid var(--c-cline);}
.szc-dp .dp-c:last-child{border-bottom:0;}
.szc-dp .dp-cav{width:32px;height:32px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-dp .dp-cav i{font-size:13px;}
.szc-dp .dp-cb{flex:1;min-width:0;}
.szc-dp .dp-cn{display:flex;align-items:center;gap:5px;font-size:12.5px;}
.szc-dp .dp-cn b{font-weight:600;color:var(--c-tx2);}
.szc-dp .dp-lv{font-size:9.5px;padding:0 4px;border-radius:3px;background:var(--c-ac12);color:var(--c-acT);}
.szc-dp .dp-hot{font-size:9.5px;padding:0 4px;border-radius:3px;border:1px solid var(--c-ac45);color:var(--c-acT);}
.szc-dp .dp-ct{font-size:14px;line-height:1.6;margin-top:3px;}
.szc-dp .dp-rs{margin-top:6px;padding:6px 9px;background:var(--c-csoft);border-radius:6px;font-size:12.5px;color:var(--c-tx2);}
.szc-dp .dp-rs b{font-weight:600;}
.szc-dp .dp-cf{display:flex;justify-content:space-between;font-size:11px;color:var(--c-sub);margin-top:4px;}
.szc-dp .dp-cf span{display:flex;align-items:center;gap:3px;}
.szc-dp .dp-cf svg{width:13px;height:13px;}
`;

MORE.kindle = K => {
    const { ex, note, book, ch, chE, nm } = K;
    const loc = 120 + (hash(ex.id) % 6800); const pct = 3 + (hash(ex.id + 'p') % 94);
    const d = new Date(ex.saidAt);
    return `<div class="szc szc-kd">
<div class="kd-top"><span>${esc(book)}</span><span>${pad(d.getHours())}:${pad(d.getMinutes())}</span></div>
<div class="kd-page">
${ch ? `<div class="kd-chap">${chE}</div>` : ''}
<div class="kd-text k-text" style="font-size:${fz(ex.text, 17, 15, 260, 70)}px">${plines(ex.text).map(x => `<p><mark>${esc(x)}</mark></p>`).join('')}</div>
<div class="kd-note"><div class="kd-nh"><b>注释</b><small>位置 ${loc} · ${fmt(ex.savedAt || ex.saidAt, 'cn')}</small></div><div class="kd-nt">${note ? esc(note) : `${esc(nm)}，${fmt(ex.saidAt, 'cnt')}`}</div></div>
</div>
<div class="kd-foot"><span>位置 ${loc}</span><span class="kd-prog"><i style="width:${pct}%"></i></span><span>${pct}%</span></div>
</div>`;
};
CSS_MORE += `
.szc-kd{background:var(--c-pa);font-family:"Bookerly",${F_SERIF};color:var(--c-tx);}
.szc-kd .kd-top{display:flex;justify-content:space-between;gap:10px;padding:12px 22px 0;font-size:11px;color:var(--c-sub);font-family:-apple-system,"PingFang SC",sans-serif;}
.szc-kd .kd-top span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-kd .kd-page{padding:18px 26px 14px;}
.szc-kd .kd-chap{font-size:16px;font-weight:700;text-align:center;margin-bottom:16px;letter-spacing:1px;}
.szc-kd .kd-text{line-height:1.95;}
.szc-kd .kd-text p{text-indent:2em;margin-bottom:6px;}
.szc-kd mark{background:var(--c-ac);color:inherit;padding:1px 0;-webkit-box-decoration-break:clone;box-decoration-break:clone;}
.szc-kd .kd-note{margin-top:16px;border:1px solid var(--c-line2);border-radius:4px;background:var(--c-pa);}
.szc-kd .kd-nh{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-bottom:1px solid var(--c-line2);font-family:-apple-system,"PingFang SC",sans-serif;}
.szc-kd .kd-nh b{font-size:13px;}
.szc-kd .kd-nh small{font-size:10.5px;color:var(--c-sub);}
.szc-kd .kd-nt{padding:8px 10px;font-size:13.5px;line-height:1.7;color:var(--c-tx2);}
.szc-kd .kd-foot{display:flex;align-items:center;gap:10px;padding:8px 22px 14px;font-size:10.5px;color:var(--c-sub);font-family:-apple-system,"PingFang SC",sans-serif;}
.szc-kd .kd-prog{flex:1;height:3px;background:var(--c-line2);border-radius:2px;overflow:hidden;}
.szc-kd .kd-prog i{display:block;height:100%;background:var(--c-tx);}
`;

MORE.wechat = K => {
    const { ex, note, avS, nm, un } = K;
    const d = new Date(ex.saidAt);
    const ps = plines(ex.text); const bubs = ps.length <= 6 ? ps : [ex.text];
    const other = ex.isUser ? charNameFallback() : nm;
    const msg = (txt, me, name, src) => `<div class="wc-m${me ? ' me' : ''}">${cAv(name, src, 'wc-av')}<div class="wc-b k-text">${paras(txt)}</div></div>`;
    const main = bubs.map(x => msg(x, ex.isUser, nm, avS)).join('');
    const reply = note ? msg(note, !ex.isUser, ex.isUser ? other : un, '') : '';
    return `<div class="szc szc-wc">
<div class="wc-bar"><span class="wc-back">${SVG.nBack}</span><b>${esc(other)}</b><span class="wc-more">···</span></div>
<div class="wc-chat">
<div class="wc-time">${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}</div>
${main}${reply}
</div>
<div class="wc-in"><span class="wc-ic">${SVG.mic}</span><span class="wc-box"></span><span class="wc-ic">☺</span><span class="wc-ic">${SVG.plus}</span></div>
</div>`;
};
CSS_MORE += `
.szc-wc{background:var(--c-bg);}
.szc-wc .wc-bar{display:flex;align-items:center;justify-content:space-between;padding:13px 16px;background:var(--c-bg);border-bottom:1px solid var(--c-bgline);}
.szc-wc .wc-bar b{font-size:16px;font-weight:600;}
.szc-wc .wc-back svg{width:10px;height:17px;}
.szc-wc .wc-more{font-weight:700;letter-spacing:1px;}
.szc-wc .wc-chat{padding:12px 12px 18px;}
.szc-wc .wc-time{text-align:center;font-size:12px;color:var(--c-sub);margin:4px 0 12px;}
.szc-wc .wc-m{display:flex;align-items:flex-start;gap:9px;margin-bottom:12px;}
.szc-wc .wc-m.me{flex-direction:row-reverse;}
.szc-wc .wc-av{width:40px;height:40px;border-radius:5px;overflow:hidden;flex:none;display:block;}
.szc-wc .wc-av i{font-size:16px;}
.szc-wc .wc-b{position:relative;max-width:74%;padding:9px 12px;border-radius:5px;background:var(--c-pa);font-size:16px;line-height:1.55;}
.szc-wc .wc-b::before{content:"";position:absolute;top:13px;left:-5px;border:6px solid transparent;border-left:0;border-right-color:var(--c-pa);}
.szc-wc .wc-m.me .wc-b{background:var(--c-ac);color:#111;}
.szc-wc .wc-m.me .wc-b::before{left:auto;right:-5px;border-right:0;border-left:6px solid var(--c-ac);}
.szc-wc .wc-b p+p{margin-top:6px;}
.szc-wc .wc-in{display:flex;align-items:center;gap:9px;padding:9px 12px 14px;background:var(--c-bgl);border-top:1px solid var(--c-bgline);}
.szc-wc .wc-ic{width:27px;height:27px;flex:none;display:flex;align-items:center;justify-content:center;border:1.5px solid var(--c-tx);border-radius:50%;font-size:16px;line-height:1;}
.szc-wc .wc-ic svg{width:17px;height:17px;}
.szc-wc .wc-ic:last-child{border:0;}
.szc-wc .wc-ic:last-child svg{width:28px;height:28px;}
.szc-wc .wc-box{flex:1;height:36px;background:var(--c-pa);border-radius:5px;}
`;
MORE.imsg = K => {
    const { ex, note, avS, nm, un } = K;
    const d = new Date(ex.saidAt);
    const other = ex.isUser ? charNameFallback() : nm;
    const ps = plines(ex.text); const bubs = ps.length <= 6 ? ps : [ex.text];
    const msg = (txt, me, last) => `<div class="im-m${me ? ' me' : ''}${last ? ' tail' : ''}"><div class="im-b k-text">${paras(txt)}</div></div>`;
    const main = bubs.map((x, i) => msg(x, ex.isUser, i === bubs.length - 1)).join('');
    const wk = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()];
    return `<div class="szc szc-im">
<div class="im-top"><span class="im-back">${SVG.nBack}</span><div class="im-who">${cAv(other, ex.isUser ? '' : avS, 'im-av')}<b>${esc(other)} ›</b></div><span class="im-vid">${SVG.nCam}</span></div>
<div class="im-chat">
<div class="im-time"><b>iMessage</b><br>${wk} ${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}</div>
${main}
${note ? msg(note, !ex.isUser, true) : ''}
${(note ? !ex.isUser : ex.isUser) ? '<div class="im-read">已送达</div>' : ''}
</div>
<div class="im-in"><span class="im-plus">+</span><span class="im-box">iMessage</span></div>
</div>`;
};
CSS_MORE += `
.szc-im{background:var(--c-pa);}
.szc-im .im-top{display:flex;align-items:flex-start;justify-content:space-between;padding:12px 16px 10px;background:var(--c-pa);border-bottom:1px solid var(--c-line);color:var(--c-acT);}
.szc-im .im-back svg{width:11px;height:19px;margin-top:14px;color:var(--c-ac);}
.szc-im .im-vid svg{width:24px;height:24px;margin-top:12px;color:var(--c-ac);}
.szc-im .im-who{display:flex;flex-direction:column;align-items:center;gap:4px;}
.szc-im .im-av{width:52px;height:52px;border-radius:50%;overflow:hidden;display:block;}
.szc-im .im-av i{font-size:20px;}
.szc-im .im-who b{font-size:12px;font-weight:500;color:var(--c-tx);}
.szc-im .im-chat{padding:10px 14px 18px;}
.szc-im .im-time{text-align:center;font-size:11px;color:var(--c-sub);margin:4px 0 12px;line-height:1.4;}
.szc-im .im-time b{font-weight:600;}
.szc-im .im-m{display:flex;margin-bottom:3px;}
.szc-im .im-m.tail{margin-bottom:10px;}
.szc-im .im-m.me{justify-content:flex-end;}
.szc-im .im-b{position:relative;max-width:76%;padding:8px 13px;border-radius:18px;background:var(--c-cm);color:var(--c-tx);font-size:16px;line-height:1.45;}
.szc-im .im-m.me .im-b{background:var(--c-ac);color:#fff;}
.szc-im .im-m.tail .im-b{border-bottom-left-radius:5px;}
.szc-im .im-m.me.tail .im-b{border-bottom-left-radius:18px;border-bottom-right-radius:5px;}
.szc-im .im-b p+p{margin-top:5px;}
.szc-im .im-read{text-align:right;font-size:11px;color:var(--c-sub);margin-top:-6px;}
.szc-im .im-in{display:flex;align-items:center;gap:9px;padding:8px 12px 14px;}
.szc-im .im-plus{width:32px;height:32px;border-radius:50%;background:var(--c-cm);display:flex;align-items:center;justify-content:center;font-size:22px;color:var(--c-sub);line-height:1;}
.szc-im .im-box{flex:1;height:34px;line-height:32px;border:1px solid var(--c-line2);border-radius:17px;padding:0 13px;font-size:15px;color:var(--c-sub);}
`;

MORE.weibo = K => {
    const { ex, r, note, cdata, cms, has, nAll, avS, nm } = K;
    const hot = cdata?.hot || `${nm}深夜发文`;
    const sumL = cms.reduce((a, c) => a + c.likes, 0);
    const likes = Math.max(sumL * (2 + r() * 3), 2000 + r() * 90000), rts = likes * (.1 + r() * .2), heat = Math.round(likes * (30 + r() * 40));
    const d = new Date(ex.saidAt);
    const st = {};
    const one = c => { const who = c.author ? nm : c.nick; return `<div class="wb-c">${cAv(who, c.author ? avS : '', 'wb-cav')}<div class="wb-cb"><div class="wb-cn"><b>${esc(who)}</b>${c.author ? '<em>博主</em>' : ''}</div><div class="wb-ct">${esc(c.text)}</div>${c.replies.length ? `<div class="wb-rs">${c.replies.slice(0, 2).map(x => `<p><b>${esc(x.author ? nm : x.nick)}</b>${x.author ? '<em>博主</em>' : ''}：${esc(x.text)}</p>`).join('')}${c.replies.length > 2 ? `<span>共${c.replies.length}条回复 ›</span>` : ''}</div>` : ''}<div class="wb-cf"><span>${fmt(cmWhen(ex, r, st), 'md')} 来自${REGIONS[(hash(who) >>> 3) % REGIONS.length]}</span><span>${SVG.thumb}${c.likes ? kNum(c.likes) : '赞'}</span></div></div></div>`; };
    return `<div class="szc szc-wb">
<div class="wb-hot"><div class="wb-hh"><b>微博热搜</b><small>实时上升热点</small></div><div class="wb-row"><i>1</i><span>#${esc(hot)}#</span><small>${kNum(heat)}</small><em>爆</em></div></div>
<div class="wb-post">
<div class="wb-head">${cAv(nm, avS, 'wb-av')}<span class="wb-v">V</span><div class="wb-id"><b>${esc(nm)}</b><small>${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())} 来自 iPhone客户端</small></div><span class="wb-fo">+ 关注</span></div>
<div class="wb-text k-text"><span class="wb-tp">#${esc(hot)}#</span>${paras(ex.text)}</div>
${note ? `<div class="wb-note">${esc(note)}</div>` : ''}
<div class="wb-acts"><span>${SVG.xRt}${kNum(rts)}</span><span>${SVG.bubble}${has ? kNum(nAll * 37 + 12) : '评论'}</span><span>${SVG.thumb}${kNum(likes)}</span></div>
</div>
${has ? `<div class="wb-cmh"><b>评论 ${kNum(nAll * 37 + 12)}</b><span>按热度</span></div><div class="wb-cms">${cms.map(one).join('')}</div>` : ''}
</div>`;
};
CSS_MORE += `
.szc-wb{background:var(--c-bg);}
.szc-wb .wb-hot{background:var(--c-pa);padding:12px 16px 10px;margin-bottom:8px;}
.szc-wb .wb-hh{display:flex;align-items:baseline;gap:8px;margin-bottom:8px;}
.szc-wb .wb-hh b{font-size:16px;color:var(--c-acT);}
.szc-wb .wb-hh small{font-size:11px;color:var(--c-sub);}
.szc-wb .wb-row{display:flex;align-items:center;gap:8px;font-size:15px;}
.szc-wb .wb-row i{font-style:normal;font-weight:800;color:#ff3852;width:14px;text-align:center;}
.szc-wb .wb-row span{flex:1;min-width:0;}
.szc-wb .wb-row small{font-size:11.5px;color:var(--c-sub);}
.szc-wb .wb-row em{font-style:normal;font-size:11px;line-height:1;padding:3px 4px;border-radius:4px;background:#ff3852;color:#fff;font-weight:700;}
.szc-wb .wb-post{background:var(--c-pa);padding:14px 16px 4px;}
.szc-wb .wb-head{position:relative;display:flex;align-items:center;gap:10px;}
.szc-wb .wb-av{width:42px;height:42px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-wb .wb-v{position:absolute;left:29px;top:29px;width:15px;height:15px;border-radius:50%;background:var(--c-ac);color:#fff;font-size:10px;line-height:15px;text-align:center;font-weight:800;font-style:italic;border:1.5px solid #fff;box-sizing:content-box;}
.szc-wb .wb-id{flex:1;min-width:0;line-height:1.35;}
.szc-wb .wb-id b{font-size:15px;color:var(--c-link);}
.szc-wb .wb-id small{display:block;font-size:11px;color:var(--c-sub);}
.szc-wb .wb-fo{font-size:12.5px;color:var(--c-acT);border:1px solid var(--c-ac);border-radius:99px;padding:2px 11px;}
.szc-wb .wb-text{margin:10px 0 8px;font-size:16px;line-height:1.7;}
.szc-wb .wb-text p+p{margin-top:6px;}
.szc-wb .wb-tp{color:#507daf;}
.szc-wb .wb-note{margin:0 0 8px;padding:8px 10px;background:var(--c-bg);border-radius:4px;font-size:13.5px;color:var(--c-tx2);}
.szc-wb .wb-acts{display:flex;justify-content:space-around;padding:10px 0 8px;border-top:1px solid var(--c-line);font-size:13px;color:var(--c-sub);}
.szc-wb .wb-acts span{display:flex;align-items:center;gap:5px;}
.szc-wb .wb-acts svg{width:17px;height:17px;}
.szc-wb .wb-cmh{display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding:11px 16px 6px;background:var(--c-cm);font-size:14px;}
.szc-wb .wb-cmh span{font-size:12px;color:var(--c-sub);}
.szc-wb .wb-cms{background:var(--c-cm);padding:0 16px 8px;}
.szc-wb .wb-c{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--c-cline);}
.szc-wb .wb-c:last-child{border-bottom:0;}
.szc-wb .wb-cav{width:34px;height:34px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-wb .wb-cav i{font-size:14px;}
.szc-wb .wb-cb{flex:1;min-width:0;}
.szc-wb .wb-cn{font-size:13px;color:var(--c-link);font-weight:600;}
.szc-wb .wb-cn b{font-weight:600;}
.szc-wb em{font-style:normal;font-size:10px;padding:1px 4px;margin-left:4px;border-radius:3px;background:var(--c-ac12);color:var(--c-acT);font-weight:600;}
.szc-wb .wb-ct{font-size:14px;line-height:1.6;margin-top:2px;}
.szc-wb .wb-rs{margin-top:6px;padding:6px 9px;background:var(--c-bg);border-radius:4px;font-size:13px;line-height:1.6;}
.szc-wb .wb-rs b{color:var(--c-link);font-weight:600;}
.szc-wb .wb-rs span{display:block;color:var(--c-link);font-size:12px;}
.szc-wb .wb-cf{display:flex;justify-content:space-between;font-size:11px;color:var(--c-sub);margin-top:4px;}
.szc-wb .wb-cf span{display:flex;align-items:center;gap:3px;}
.szc-wb .wb-cf svg{width:13px;height:13px;}
`;

MORE.douban = K => {
    const { ex, r, note, book, cdata, cms, has, nAll, avS, nm } = K;
    const lines = plines(ex.text);
    const title = cdata?.title || (Array.from(lines[0] || '').length > 22 ? Array.from(lines[0]).slice(0, 20).join('') + '……' : lines[0] || '无题');
    const group = cdata?.group || `${book}小组`;
    const st = {};
    const one = c => `<div class="dbn-c"><div class="dbn-ch">${cAv(c.author ? nm : c.nick, c.author ? avS : '', 'dbn-cav')}<b>${esc(c.author ? nm : c.nick)}</b>${c.author ? '<em>楼主</em>' : ''}<small>${fmt(cmWhen(ex, r, st), 'full')}</small></div><div class="dbn-ct">${esc(c.text)}</div>${c.replies.map(x => `<div class="dbn-rp"><div class="dbn-qt">${esc(c.author ? nm : c.nick)}：${esc(Array.from(c.text).slice(0, 30).join(''))}${Array.from(c.text).length > 30 ? '…' : ''}</div><div class="dbn-ch">${cAv(x.author ? nm : x.nick, x.author ? avS : '', 'dbn-cav')}<b>${esc(x.author ? nm : x.nick)}</b>${x.author ? '<em>楼主</em>' : ''}</div><div class="dbn-ct">${esc(x.text)}</div></div>`).join('')}<div class="dbn-cf">${c.likes ? `赞 (${kNum(c.likes)})` : '赞'} · 回应</div></div>`;
    return `<div class="szc szc-dbn">
<div class="dbn-top"><b class="dbn-logo">豆瓣</b><span>小组</span></div>
<div class="dbn-grp"><span class="dbn-gi">${esc(Array.from(group)[0] || '组')}</span><b>${esc(group)}</b><small>${kNum(3000 + (hash(group) % 90000))} 个成员</small></div>
<div class="dbn-post">
<div class="dbn-title">${esc(title)}</div>
<div class="dbn-au">${cAv(nm, avS, 'dbn-av')}<b>${esc(nm)}</b><em>楼主</em><small>${fmt(ex.saidAt, 'full')}</small></div>
<div class="dbn-text k-text">${paras(ex.text)}</div>
${note ? `<div class="dbn-note">${esc(note)}</div>` : ''}
<div class="dbn-acts"><span>赞 ${Math.round(20 + r() * 400)}</span><span>收藏 ${Math.round(10 + r() * 200)}</span><span>转发</span></div>
</div>
${has ? `<div class="dbn-cmh">回应 · ${nAll}</div><div class="dbn-cms">${cms.map(one).join('')}</div>` : ''}
</div>`;
};
CSS_MORE += `
.szc-dbn{background:var(--c-pa);font-size:14px;}
.szc-dbn .dbn-top{display:flex;align-items:baseline;gap:6px;padding:12px 16px;border-bottom:1px solid var(--c-line);}
.szc-dbn .dbn-logo{font-size:19px;color:var(--c-acT);letter-spacing:1px;}
.szc-dbn .dbn-top span{font-size:13px;color:var(--c-sub);}
.szc-dbn .dbn-grp{display:flex;align-items:center;gap:8px;padding:10px 16px;background:var(--c-ac06);}
.szc-dbn .dbn-gi{width:30px;height:30px;border-radius:4px;background:var(--c-ac);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;}
.szc-dbn .dbn-grp b{font-size:14px;color:var(--c-acT);}
.szc-dbn .dbn-grp small{margin-left:auto;font-size:11px;color:var(--c-sub);}
.szc-dbn .dbn-post{padding:14px 18px 10px;}
.szc-dbn .dbn-title{font-size:19px;font-weight:700;line-height:1.45;margin-bottom:10px;}
.szc-dbn .dbn-au{display:flex;align-items:center;gap:7px;font-size:13px;margin-bottom:12px;}
.szc-dbn .dbn-au b{color:var(--c-link);font-weight:500;}
.szc-dbn .dbn-au small{margin-left:auto;font-size:11px;color:var(--c-sub);}
.szc-dbn .dbn-av{width:28px;height:28px;border-radius:3px;overflow:hidden;flex:none;display:block;}
.szc-dbn em{font-style:normal;font-size:10px;padding:1px 4px;border-radius:2px;background:var(--c-ac12);color:var(--c-acT);}
.szc-dbn .dbn-text{font-size:15.5px;line-height:1.85;}
.szc-dbn .dbn-text p{margin-bottom:10px;}
.szc-dbn .dbn-note{padding:8px 10px;background:var(--c-bg);border:1px dashed var(--c-line2);font-size:13px;color:var(--c-tx2);margin-bottom:8px;}
.szc-dbn .dbn-acts{display:flex;gap:16px;font-size:12px;color:var(--c-sub);padding-top:6px;}
.szc-dbn .dbn-cmh{padding:10px 18px;font-size:14px;font-weight:700;color:var(--c-acT);border-top:1px solid var(--c-line);background:var(--c-ac06);}
.szc-dbn .dbn-cms{padding:0 18px 10px;background:var(--c-cm);}
.szc-dbn .dbn-c{padding:11px 0;border-bottom:1px dashed var(--c-cline);}
.szc-dbn .dbn-c:last-child{border-bottom:0;}
.szc-dbn .dbn-ch{display:flex;align-items:center;gap:6px;font-size:12.5px;}
.szc-dbn .dbn-ch b{color:var(--c-link);font-weight:500;}
.szc-dbn .dbn-ch small{margin-left:auto;font-size:10.5px;color:var(--c-sub);}
.szc-dbn .dbn-cav{width:24px;height:24px;border-radius:3px;overflow:hidden;flex:none;display:block;}
.szc-dbn .dbn-cav i{font-size:11px;}
.szc-dbn .dbn-ct{font-size:14px;line-height:1.65;margin:5px 0 0 30px;}
.szc-dbn .dbn-rp{margin:8px 0 0 30px;}
.szc-dbn .dbn-qt{padding:5px 8px;background:var(--c-bg);font-size:12px;color:var(--c-sub);margin-bottom:6px;border-left:2px solid var(--c-line2);}
.szc-dbn .dbn-rp .dbn-ct{margin-left:30px;}
.szc-dbn .dbn-cf{text-align:right;font-size:11px;color:var(--c-sub);margin-top:4px;}
`;

MORE.zhihu = K => {
    const { ex, r, note, cdata, cms, has, nAll, avS, nm } = K;
    const title = cdata?.title || `${nm}说过最让你心动的一句话是什么？`;
    const sumL = cms.reduce((a, c) => a + c.likes, 0);
    const up = Math.round(Math.max(sumL * (1.5 + r()), 800 + r() * 20000));
    const st = {};
    const one = (c, sub) => { const who = c.author ? nm : c.nick; return `<div class="zh-c${sub ? ' sub' : ''}">${cAv(who, c.author ? avS : '', 'zh-cav')}<div class="zh-cb"><div class="zh-cn"><b>${esc(who)}</b>${c.author ? '<em>作者</em>' : ''}</div><div class="zh-ct">${esc(c.text)}</div><div class="zh-cf"><span>${fmt(cmWhen(ex, r, st), 'md')} · IP 属地${REGIONS[(hash(who) >>> 3) % REGIONS.length]}</span><span>${SVG.thumb}${c.likes ? kNum(c.likes) : ''}</span></div></div></div>`; };
    return `<div class="szc szc-zh">
<div class="zh-q"><div class="zh-qt">${esc(title)}</div><small>${Math.round(40 + r() * 900)} 个回答 · ${kNum(up * (6 + r() * 10))} 浏览</small></div>
<div class="zh-ans">
<div class="zh-au">${cAv(nm, avS, 'zh-av')}<div class="zh-id"><b>${esc(nm)}</b><small>${esc(K.book)}</small></div><span class="zh-fo">+ 关注</span></div>
<div class="zh-up">${kNum(up)} 人赞同了该回答</div>
<div class="zh-text k-text">${paras(ex.text)}</div>
${note ? `<div class="zh-note">${esc(note)}</div>` : ''}
<div class="zh-date">发布于 ${fmt(ex.saidAt, 'default')}</div>
<div class="zh-acts"><span class="zh-vote">▲ 赞同 ${kNum(up)}</span><span class="zh-vote">▼</span><span>${SVG.bubble}${has ? nAll + ' 条评论' : '评论'}</span><span>${SVG.star}收藏</span></div>
</div>
${has ? `<div class="zh-cmh">评论 ${nAll}</div><div class="zh-cms">${cms.map(c => one(c, false) + c.replies.map(x => one(x, true)).join('')).join('')}</div>` : ''}
</div>`;
};
CSS_MORE += `
.szc-zh{background:var(--c-bg);}
.szc-zh .zh-q{background:var(--c-pa);padding:16px 18px 12px;margin-bottom:8px;}
.szc-zh .zh-qt{font-size:19px;font-weight:700;line-height:1.45;}
.szc-zh .zh-q small{display:block;margin-top:6px;font-size:12px;color:var(--c-sub);}
.szc-zh .zh-ans{background:var(--c-pa);padding:14px 18px 6px;}
.szc-zh .zh-au{display:flex;align-items:center;gap:10px;}
.szc-zh .zh-av{width:38px;height:38px;border-radius:4px;overflow:hidden;flex:none;display:block;}
.szc-zh .zh-id{flex:1;min-width:0;line-height:1.35;}
.szc-zh .zh-id b{font-size:15px;}
.szc-zh .zh-id small{display:block;font-size:12px;color:var(--c-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-zh .zh-fo{font-size:13px;color:var(--c-acT);background:var(--c-ac12);border-radius:4px;padding:3px 11px;}
.szc-zh .zh-up{font-size:13px;color:var(--c-sub);margin:12px 0 8px;}
.szc-zh .zh-text{font-size:16px;line-height:1.8;}
.szc-zh .zh-text p{margin-bottom:12px;}
.szc-zh .zh-note{padding:8px 12px;border-left:3px solid var(--c-line2);color:var(--c-tx2);font-size:14px;margin-bottom:10px;}
.szc-zh .zh-date{font-size:12px;color:var(--c-sub);margin-bottom:10px;}
.szc-zh .zh-acts{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid var(--c-line);font-size:13px;color:var(--c-sub);}
.szc-zh .zh-acts span{display:flex;align-items:center;gap:4px;}
.szc-zh .zh-acts span:nth-child(3){margin-left:auto;}
.szc-zh .zh-acts svg{width:16px;height:16px;}
.szc-zh .zh-vote{background:var(--c-ac12);color:var(--c-acT);border-radius:4px;padding:4px 10px;font-weight:600;}
.szc-zh .zh-cmh{margin-top:8px;padding:12px 18px 4px;background:var(--c-cm);font-size:15px;font-weight:700;}
.szc-zh .zh-cms{background:var(--c-cm);padding:0 18px 10px;}
.szc-zh .zh-c{display:flex;gap:10px;padding:11px 0;border-bottom:1px solid var(--c-cline);}
.szc-zh .zh-c.sub{margin-left:40px;padding-top:4px;}
.szc-zh .zh-c:last-child{border-bottom:0;}
.szc-zh .zh-cav{width:30px;height:30px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-zh .zh-c.sub .zh-cav{width:24px;height:24px;}
.szc-zh .zh-cav i{font-size:12px;}
.szc-zh .zh-cb{flex:1;min-width:0;}
.szc-zh .zh-cn{font-size:13px;color:var(--c-tx2);}
.szc-zh .zh-cn b{font-weight:600;}
.szc-zh em{font-style:normal;font-size:10px;padding:1px 4px;margin-left:4px;border-radius:3px;background:var(--c-ac12);color:var(--c-acT);}
.szc-zh .zh-ct{font-size:14.5px;line-height:1.6;margin-top:2px;}
.szc-zh .zh-cf{display:flex;justify-content:space-between;font-size:11.5px;color:var(--c-sub);margin-top:4px;}
.szc-zh .zh-cf span{display:flex;align-items:center;gap:3px;}
.szc-zh .zh-cf svg{width:13px;height:13px;}
`;

MORE.qzone = K => {
    const { ex, r, note, cms, has, nAll, avS, nm, un } = K;
    const d = new Date(ex.saidAt);
    const nameOf = c => c.author ? nm : c.nick;
    const likers = [...new Set([...cms.map(nameOf), ...FRIENDS.filter(() => r() < .4)])].filter(x => x !== nm).slice(0, 4);
    const nLike = Math.max(likers.length, Math.round(8 + r() * 200));
    const rows = [];
    if (note) rows.push(`<p><b>${esc(un)}</b>：${esc(note)}</p>`);
    cms.forEach(c => { rows.push(`<p><b>${esc(nameOf(c))}</b>：${esc(c.text)}</p>`); c.replies.forEach(x => rows.push(`<p class="qz-r"><b>${esc(nameOf(x))}</b> 回复 <b>${esc(nameOf(c))}</b>：${esc(x.text)}</p>`)); });
    return `<div class="szc szc-qz">
<div class="qz-bar"><span class="qz-back">${SVG.nBack}</span><b>好友动态</b><span>···</span></div>
<div class="qz-post">
<div class="qz-head">${cAv(nm, avS, 'qz-av')}<div class="qz-id"><b>${esc(nm)}</b><small>${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}  来自 iPhone</small></div></div>
<div class="qz-text k-text">${paras(ex.text)}</div>
<div class="qz-view">浏览 ${Math.round(nLike * (3 + r() * 6))} 次</div>
<div class="qz-acts"><span class="on">${SVG.thumb}赞</span><span>${SVG.bubble}评论</span><span>${SVG.xRt}转发</span></div>
${has || note ? `<div class="qz-box"><div class="qz-likes">${SVG.thumb}<span>${likers.map(esc).join('、')}${nLike > likers.length ? ` 等 ${nLike} 人` : ''}觉得很赞</span></div>${rows.length ? `<div class="qz-cms">${rows.join('')}</div>` : ''}</div>` : ''}
</div>
</div>`;
};
CSS_MORE += `
.szc-qz{background:var(--c-bg);}
.szc-qz .qz-bar{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:linear-gradient(90deg,var(--c-ac),#3fd3ff);color:#fff;}
.szc-qz .qz-bar b{font-size:16px;color:#fff;}
.szc-qz .qz-bar span{color:#fff;font-weight:700;}
.szc-qz .qz-back svg{width:10px;height:17px;}
.szc-qz .qz-post{background:var(--c-pa);margin:8px 0;padding:14px 16px 12px;}
.szc-qz .qz-head{display:flex;align-items:center;gap:10px;}
.szc-qz .qz-av{width:42px;height:42px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-qz .qz-id{line-height:1.35;min-width:0;}
.szc-qz .qz-id b{font-size:15px;color:#e8533a;}
.szc-qz .qz-id small{display:block;font-size:11.5px;color:var(--c-sub);}
.szc-qz .qz-text{margin:12px 0 8px;font-size:16px;line-height:1.7;}
.szc-qz .qz-text p+p{margin-top:6px;}
.szc-qz .qz-view{font-size:11.5px;color:var(--c-sub);}
.szc-qz .qz-acts{display:flex;justify-content:flex-end;gap:20px;padding:8px 0 6px;font-size:13px;color:var(--c-sub);}
.szc-qz .qz-acts span{display:flex;align-items:center;gap:4px;}
.szc-qz .qz-acts span.on{color:var(--c-acT);}
.szc-qz .qz-acts svg{width:16px;height:16px;}
.szc-qz .qz-box{background:var(--c-cm);border-radius:4px;padding:8px 10px;font-size:13.5px;line-height:1.65;}
.szc-qz .qz-likes{display:flex;gap:5px;align-items:flex-start;color:var(--c-link);padding-bottom:6px;}
.szc-qz .qz-likes svg{width:14px;height:14px;margin-top:3px;color:var(--c-acT);}
.szc-qz .qz-cms{border-top:1px solid var(--c-cline);padding-top:6px;}
.szc-qz .qz-cms p{margin-bottom:4px;}
.szc-qz .qz-cms b{color:var(--c-link);font-weight:500;}
`;
function barcode(seed, n = 46) { const r = rng(seed); let h = ''; for (let i = 0; i < n; i++) h += `<i style="width:${1 + Math.floor(r() * 3)}px;margin-right:${1 + Math.floor(r() * 2)}px"></i>`; return `<span class="k-bar">${h}</span>`; }
function photoBox(K, cls) { return K.photo ? `<span class="${cls}"><img class="szc-photo" src="${esc(K.photo)}" alt=""></span>` : `<span class="${cls} k-ph"><i style="${avColor(K.nm)}">${esc(Array.from(K.nm)[0] || '?')}</i></span>`; }
CSS_MORE += `
.szc .k-bar{display:flex;align-items:stretch;height:100%;}
.szc .k-bar i{display:block;background:var(--c-tx);flex:none;}
.szc .k-ph{display:block;}
.szc .k-ph i{display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-style:normal;font-size:64px;font-weight:600;}
`;

MORE.polaroid = K => {
    const { ex, note, nm } = K;
    const fs = fz(ex.text, 19, 14, 40, 22);
    return `<div class="szc szc-pl"><div class="pl-frame">
<i class="pl-tape"></i>
${photoBox(K, 'pl-photo')}
<div class="pl-text k-text" style="font-size:${fs}px">${paras(ex.text)}</div>
${note ? `<div class="pl-note">${esc(note)}</div>` : ''}
<div class="pl-sign">${esc(nm)} · ${fmt(ex.saidAt, 'dot')}</div>
</div></div>`;
};
CSS_MORE += `
.szc-pl{background:var(--c-bg);padding:34px 26px 30px;}
.szc-pl .pl-frame{position:relative;background:var(--c-pa);padding:14px 14px 18px;box-shadow:0 6px 18px rgba(0,0,0,.13),0 1px 3px rgba(0,0,0,.08);transform:rotate(-1.2deg);}
.szc-pl .pl-tape{position:absolute;left:50%;top:-12px;width:92px;height:24px;margin-left:-46px;background:var(--c-ac);opacity:.55;transform:rotate(2deg);}
.szc-pl .pl-photo{display:block;width:100%;height:280px;overflow:hidden;background:#222;}
.szc-pl .pl-photo img{filter:saturate(.92) contrast(.98);}
.szc-pl .pl-text{margin-top:14px;padding:0 4px;font-family:${F_HAND};line-height:1.7;color:var(--c-tx);}
.szc-pl .pl-text p+p{margin-top:4px;}
.szc-pl .pl-note{margin-top:8px;padding:0 4px;font-family:${F_HAND};font-size:13.5px;color:var(--c-sub);}
.szc-pl .pl-sign{margin-top:10px;text-align:right;font-family:${F_HAND};font-size:13px;color:var(--c-sub);}
`;

MORE.ticket = K => {
    const { ex, r, note, book, ch, nm } = K;
    const d = new Date(ex.saidAt);
    const row = 3 + (hash(ex.id) % 12), seat = 1 + (hash(ex.id + 's') % 24);
    const no = String(hash(ex.id + 'no')).padStart(10, '0').slice(0, 10);
    return `<div class="szc szc-tk"><div class="tk-card">
<div class="tk-main">
<div class="tk-top"><span>ADMIT ONE</span><span>电影票 · CINEMA</span></div>
<div class="tk-title">${esc(book)}</div>
<div class="tk-sub k-text" style="font-size:${fz(ex.text, 15.5, 12.5, 60, 28)}px">${plines(ex.text).map((x, i, a) => `<p class="szp">${i ? '' : '“'}${esc(x)}${i === a.length - 1 ? '”' : ''}</p>`).join('')}</div>
${note ? `<div class="tk-note">${esc(note)}</div>` : ''}
<div class="tk-grid">
<div><small>影厅 HALL</small><b>${ch ? esc(ch) : (1 + (hash(ex.id) % 9)) + '号厅'}</b></div>
<div><small>座位 SEAT</small><b>${row}排${seat}座</b></div>
<div><small>日期 DATE</small><b>${fmt(ex.saidAt, 'dot')}</b></div>
<div><small>场次 TIME</small><b>${pad(d.getHours())}:${pad(d.getMinutes())}</b></div>
<div><small>主演 STARRING</small><b>${esc(nm)}</b></div>
<div><small>票价 PRICE</small><b>¥${(35 + Math.floor(r() * 50))}.00</b></div>
</div>
</div>
<div class="tk-cut"></div>
<div class="tk-stub"><div class="tk-bc">${barcode(ex.id, 40)}</div><div class="tk-no"><span>NO.${no}</span><span>副券 · 检票后有效</span></div></div>
</div></div>`;
};
CSS_MORE += `
.szc-tk{background:var(--c-bg);padding:30px 22px;}
.szc-tk .tk-card{background:var(--c-pa);border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.09);overflow:hidden;}
.szc-tk .tk-main{padding:18px 20px 16px;border-top:6px solid var(--c-ac);}
.szc-tk .tk-top{display:flex;justify-content:space-between;font-size:10.5px;letter-spacing:2px;color:var(--c-acT);font-weight:700;}
.szc-tk .tk-title{margin-top:12px;font-family:${F_SERIF};font-size:24px;font-weight:800;line-height:1.3;}
.szc-tk .tk-sub{margin-top:8px;font-family:${F_SERIF};line-height:1.7;color:var(--c-tx2);}
.szc-tk .tk-note{margin-top:8px;font-size:12.5px;color:var(--c-sub);}
.szc-tk .tk-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;margin-top:16px;padding-top:12px;border-top:1px solid var(--c-line);}
.szc-tk .tk-grid small{display:block;font-size:9.5px;letter-spacing:1px;color:var(--c-sub);}
.szc-tk .tk-grid b{font-size:14px;font-weight:700;}
.szc-tk .tk-cut{position:relative;height:0;border-top:2px dashed var(--c-line2);margin:0 16px;}
.szc-tk .tk-cut::before,.szc-tk .tk-cut::after{content:"";position:absolute;top:-12px;width:22px;height:22px;border-radius:50%;background:var(--c-bg);}
.szc-tk .tk-cut::before{left:-28px;}
.szc-tk .tk-cut::after{right:-28px;}
.szc-tk .tk-stub{display:flex;align-items:center;gap:14px;padding:14px 20px 16px;}
.szc-tk .tk-bc{height:44px;flex:1;min-width:0;overflow:hidden;}
.szc-tk .tk-no{flex:none;display:flex;flex-direction:column;gap:2px;font-size:10.5px;color:var(--c-sub);font-family:${F_MONO};white-space:nowrap;text-align:right;}
`;

MORE.bookmark = K => {
    const { ex, note, book, nm } = K;
    return `<div class="szc szc-bm"><div class="bm-wrap">
<i class="bm-cord"></i><i class="bm-tassel"></i>
<div class="bm-strip">
<i class="bm-hole"></i>
<div class="bm-orn">❦</div>
<div class="bm-text k-text" style="font-size:${fz(ex.text, 16, 12, 60, 28)}px">${paras(ex.text)}</div>
${note ? `<div class="bm-note">${esc(note)}</div>` : ''}
<div class="bm-line"></div>
<div class="bm-sign">${esc(nm)}</div>
<div class="bm-book">《${esc(book)}》· ${fmt(ex.saidAt, 'dot')}</div>
</div></div></div>`;
};
CSS_MORE += `
.szc-bm{background:var(--c-bg);padding:30px 0 34px;}
.szc-bm .bm-wrap{position:relative;width:210px;margin:0 auto;padding-top:64px;}
.szc-bm .bm-strip{position:relative;background:var(--c-pa);border-radius:8px 8px 3px 3px;padding:40px 20px 22px;box-shadow:0 5px 16px rgba(0,0,0,.1);border-top:8px solid var(--c-ac);text-align:center;}
.szc-bm .bm-hole{position:absolute;left:50%;top:14px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:var(--c-bg);box-shadow:inset 0 1px 2px rgba(0,0,0,.2);}
.szc-bm .bm-cord{position:absolute;left:50%;top:6px;width:2px;height:80px;margin-left:-1px;background:var(--c-ac);}
.szc-bm .bm-tassel{position:absolute;left:50%;top:-6px;width:14px;height:44px;margin-left:-7px;border-radius:6px 6px 3px 3px;background:repeating-linear-gradient(90deg,var(--c-ac) 0 2px,var(--c-ac70) 2px 3px);}
.szc-bm .bm-orn{color:var(--c-acT);font-size:18px;margin-bottom:10px;}
.szc-bm .bm-text{font-family:${F_HAND};line-height:1.85;text-align:left;}
.szc-bm .bm-text p+p{margin-top:6px;}
.szc-bm .bm-note{margin-top:10px;font-size:12px;color:var(--c-sub);text-align:left;font-family:${F_HAND};}
.szc-bm .bm-line{width:40px;height:1px;background:var(--c-ac);margin:16px auto 10px;}
.szc-bm .bm-sign{font-family:${F_HAND};font-size:14px;}
.szc-bm .bm-book{margin-top:3px;font-size:10.5px;color:var(--c-sub);letter-spacing:.5px;}
`;

MORE.postcard = K => {
    const { ex, note, book, nm, un } = K;
    const city = REGIONS[hash(ex.id) % REGIONS.length];
    const zip = String(100000 + hash(ex.id + 'z') % 899999);
    return `<div class="szc szc-pc"><div class="pc-card">
<div class="pc-front">${photoBox(K, 'pc-photo')}<span class="pc-cap">Greetings from 《${esc(book)}》</span></div>
<div class="pc-back">
<div class="pc-head"><div class="pc-zip">${Array.from(zip).map(x => `<i>${x}</i>`).join('')}</div><div class="pc-stamp"><span>${photoBox(K, 'pc-sp')}<small>80分</small></span></div><div class="pc-mark"><b>${esc(city)}</b><span>${fmt(ex.saidAt, 'dot')}</span><small>${pad(new Date(ex.saidAt).getHours())}</small></div><i class="pc-wave"></i></div>
<div class="pc-label">POST CARD · 明信片</div>
<div class="pc-text k-text" style="font-size:${fz(ex.text, 16.5, 13, 60, 30)}px"><p class="pc-to">亲爱的${esc(un)}：</p>${paras(ex.text)}${note ? `<p class="pc-ps">P.S. ${esc(note)}</p>` : ''}</div>
<div class="pc-from">—— ${esc(nm)}<br><small>${fmt(ex.saidAt, 'cn')}</small></div>
</div>
</div></div>`;
};
CSS_MORE += `
.szc-pc{background:var(--c-bg);padding:24px 16px;}
.szc-pc .pc-card{background:var(--c-pa);border-radius:4px;box-shadow:0 5px 18px rgba(0,0,0,.12);overflow:hidden;}
.szc-pc .pc-front{position:relative;margin:10px 10px 0;}
.szc-pc .pc-photo{display:block;width:100%;height:200px;overflow:hidden;background:#333;}
.szc-pc .pc-cap{position:absolute;left:10px;bottom:9px;right:10px;font-family:Georgia,${F_SERIF};font-style:italic;font-size:15px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.55);}
.szc-pc .pc-back{position:relative;margin-top:10px;padding:14px 16px 18px;border-top:2px dashed var(--c-line2);}
.szc-pc .pc-head{position:relative;display:flex;align-items:flex-start;justify-content:space-between;height:84px;}
.szc-pc .pc-zip{display:flex;gap:4px;}
.szc-pc .pc-zip i{width:19px;height:23px;border:1.5px solid var(--c-ac);font-style:normal;font-size:13px;line-height:20px;text-align:center;color:var(--c-acT);font-family:${F_HAND};}
.szc-pc .pc-stamp{width:62px;height:76px;padding:5px;background-color:var(--c-pa);background-image:radial-gradient(circle,var(--c-bg) 2.4px,transparent 2.8px);background-size:8px 8px;background-position:-4px -4px;box-shadow:0 1px 3px rgba(0,0,0,.18);}
.szc-pc .pc-stamp>span{position:relative;display:block;width:100%;height:100%;background:var(--c-pa);padding:3px;}
.szc-pc .pc-sp{display:block;width:100%;height:100%;overflow:hidden;}
.szc-pc .pc-sp.k-ph i{font-size:20px;}
.szc-pc .pc-stamp small{position:absolute;right:4px;bottom:3px;font-size:8px;color:#fff;text-shadow:0 0 2px rgba(0,0,0,.8);}
.szc-pc .pc-mark{position:absolute;right:46px;top:26px;width:70px;height:70px;border:2px solid var(--c-ac);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--c-acT);opacity:.75;transform:rotate(-14deg);line-height:1.15;}
.szc-pc .pc-mark b{font-size:12px;}
.szc-pc .pc-mark span{font-size:9.5px;border-top:1px solid var(--c-ac);border-bottom:1px solid var(--c-ac);padding:0 2px;}
.szc-pc .pc-mark small{font-size:9px;}
.szc-pc .pc-wave{position:absolute;right:112px;top:44px;width:60px;height:22px;background:repeating-linear-gradient(180deg,transparent 0 4px,var(--c-ac45) 4px 5.5px);opacity:.8;}
.szc-pc .pc-label{font-size:10.5px;letter-spacing:3px;color:var(--c-sub);margin:2px 0 8px;}
.szc-pc .pc-text{font-family:${F_HAND};line-height:2;background-image:repeating-linear-gradient(180deg,transparent 0,transparent calc(2em - 1px),var(--c-line2) calc(2em - 1px),var(--c-line2) 2em);}
.szc-pc .pc-text p{text-indent:2em;}
.szc-pc .pc-text p.pc-to{text-indent:0;}
.szc-pc .pc-ps{color:var(--c-tx2);}
.szc-pc .pc-from{margin-top:8px;text-align:right;font-family:${F_HAND};font-size:15px;line-height:1.5;}
.szc-pc .pc-from small{font-size:12px;color:var(--c-sub);}
`;

MORE.sticky = K => {
    const { ex, note, nm } = K;
    const L = Array.from(String(ex.text)).length;
    const parts = chunks(ex.text, Math.max(22, Math.ceil(L / 7)));
    const cols = ['var(--c-pa)', '#dff3e4', '#dde9fb', '#ece4fb', '#ffe8d6', '#e6f4f1'];
    const notes = parts.map((x, i) => ({ html: `<div class="st-t k-text" style="font-size:${fz(x, 17, 13.5, 30, 14)}px">${esc(x)}</div>`, c: cols[i % cols.length] }));
    if (note) notes.push({ html: `<div class="st-t" style="font-size:14px">${esc(note)}</div>`, c: '#f1f1ee' });
    notes.push({ html: `<div class="st-sign"><b>${esc(nm)}</b><small>${fmt(ex.saidAt, 'cnt')}</small></div>`, c: 'var(--c-ac)', sign: true });
    const colA = [], colB = []; let ha = 0, hb = 0;
    notes.forEach((n, i) => { const h = n.sign ? 60 : 40 + Array.from(n.html).length * .3; const rot = ((hash(ex.id + i) % 7) - 3) * .6; const el2 = `<div class="st-n${n.sign ? ' sg' : ''}" style="background:${n.c};transform:rotate(${rot}deg)"><i class="st-tp"></i>${n.html}</div>`; if (ha <= hb) { colA.push(el2); ha += h; } else { colB.push(el2); hb += h; } });
    return `<div class="szc szc-st"><div class="st-wall"><div class="st-col">${colA.join('')}</div><div class="st-col">${colB.join('')}</div></div></div>`;
};
CSS_MORE += `
.szc-st{background:var(--c-bg);background-image:radial-gradient(var(--c-bgline) 1px,transparent 1.2px);background-size:14px 14px;padding:26px 18px 22px;}
.szc-st .st-wall{display:flex;gap:14px;align-items:flex-start;}
.szc-st .st-col{flex:1;min-width:0;display:flex;flex-direction:column;gap:16px;}
.szc-st .st-n{position:relative;padding:18px 13px 14px;min-height:96px;box-shadow:0 3px 8px rgba(0,0,0,.08),0 1px 2px rgba(0,0,0,.06);border-radius:2px 2px 10px 2px;}
.szc-st .st-tp{position:absolute;left:50%;top:-8px;width:46px;height:16px;margin-left:-23px;background:rgba(255,255,255,.55);box-shadow:0 0 1px rgba(0,0,0,.15);}
.szc-st .st-t{font-family:${F_HAND};line-height:1.65;color:var(--c-tx);}
.szc-st .st-n.sg{min-height:0;}
.szc-st .st-sign b{display:block;font-family:${F_HAND};font-size:17px;}
.szc-st .st-sign small{font-size:11px;opacity:.75;}
`;
function zigzag(w, step = 8, depth = 6) {
    const top = [], bot = [];
    for (let x = 0, i = 0; x <= w; x += step / 2, i++) { top.push(`${x}px ${i % 2 ? depth : 0}px`); bot.unshift(`${x}px calc(100% - ${i % 2 ? depth : 0}px)`); }
    return `polygon(${top.join(',')},${bot.join(',')})`;
}
function jagged(seed, w) {
    const r = rng(seed); const pts = [];
    for (let x = 0; x < w; x += 9) pts.push(`${x}px ${(r() * 5).toFixed(1)}px`);
    for (let y = 0; y <= 100; y += 4) pts.push(`calc(100% - ${(r() * 5).toFixed(1)}px) ${y}%`);
    for (let x = w; x > 0; x -= 9) pts.push(`${x}px calc(100% - ${(r() * 5).toFixed(1)}px)`);
    for (let y = 100; y >= 0; y -= 4) pts.push(`${(r() * 5).toFixed(1)}px ${y}%`);
    return `polygon(${pts.join(',')})`;
}
const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

MORE.receipt = K => {
    const { ex, note, book, ch, nm } = K;
    const d = new Date(ex.saidAt);
    const words = Array.from(String(ex.text).replace(/\s/g, '')).length;
    const no = String(hash(ex.id + 'r')).padStart(10, '0').slice(0, 10);
    const row = (a, b) => `<div class="rc-row"><span>${a}</span><span>${b}</span></div>`;
    return `<div class="szc szc-rc"><div class="rc-sh"><div class="rc-paper" style="clip-path:${zigzag(300)}">
<div class="rc-h">书 摘 小 票</div>
<div class="rc-shop">《${esc(book)}》</div>
<div class="rc-dash"></div>
${row('收银员', esc(nm))}${row('单　号', no)}${row('日　期', `${fmt(ex.saidAt, 'dot')} ${pad(d.getHours())}:${pad(d.getMinutes())}`)}
<div class="rc-dash"></div>
${row('品名', '数量　金额')}
${row(`摘录 · ${ch ? esc(ch) : '本章'}`, '×1　¥5.20')}
<div class="rc-text k-text" style="font-size:${fz(ex.text, 14, 12, 120, 60)}px">${paras(ex.text)}</div>
${row(`字数 ${words}`, '×1　¥0.00')}
${row('心动', '×1　¥13.14')}
<div class="rc-dash"></div>
<div class="rc-row rc-total"><span>合计</span><span>¥18.34</span></div>
${row('支付方式', '心跳')}${row('找　零', '¥0.00')}
${note ? `<div class="rc-dash"></div><div class="rc-note">备注：${esc(note)}</div>` : ''}
<div class="rc-dash"></div>
<div class="rc-bc">${barcode(ex.id + 'r', 44)}</div>
<div class="rc-no">${no}</div>
<div class="rc-bye">谢谢惠顾 · 欢迎再次心动</div>
</div></div></div>`;
};
CSS_MORE += `
.szc-rc{background:var(--c-bg);padding:28px 0 30px;}
.szc-rc .rc-sh{width:300px;margin:0 auto;filter:drop-shadow(0 3px 6px rgba(0,0,0,.12));}
.szc-rc .rc-paper{background:var(--c-pa);padding:26px 20px 26px;font-family:${F_MONO};font-size:12.5px;line-height:1.7;color:var(--c-tx);}
.szc-rc .rc-h{text-align:center;font-size:19px;font-weight:700;letter-spacing:2px;}
.szc-rc .rc-shop{text-align:center;font-size:12px;color:var(--c-sub);margin-top:2px;}
.szc-rc .rc-dash{border-top:1.5px dashed var(--c-sub);margin:9px 0;}
.szc-rc .rc-row{display:flex;justify-content:space-between;gap:10px;}
.szc-rc .rc-row span:first-child{min-width:0;}
.szc-rc .rc-row span:last-child{flex:none;}
.szc-rc .rc-text{margin:6px 0 8px;padding:7px 9px;border:1px dashed var(--c-line2);line-height:1.75;}
.szc-rc .rc-text p+p{margin-top:4px;}
.szc-rc .rc-total{font-size:15px;font-weight:700;}
.szc-rc .rc-note{font-size:12px;color:var(--c-tx2);}
.szc-rc .rc-bc{height:50px;display:flex;justify-content:center;margin-top:4px;}
.szc-rc .rc-no{text-align:center;font-size:11px;letter-spacing:3px;}
.szc-rc .rc-bye{text-align:center;font-size:11.5px;color:var(--c-sub);margin-top:8px;}
`;

MORE.vinyl = K => {
    const { ex, note, book, nm } = K;
    // 曲目直接用原文：按段落、再在 ”“ / 」「 相接处分开，太长的段落才按句拆
    const tr = plines(ex.text).flatMap(x => x.split(/(?<=[”」』])\s*(?=[“「『])/)).map(x => x.trim()).filter(Boolean).flatMap(x => Array.from(x).length > 90 ? chunks(x, 60) : [x]);
    const dur = x => { const s = 60 + Array.from(x).length * 4; return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
    const y = new Date(ex.saidAt).getFullYear();
    return `<div class="szc szc-vn">
<div class="vn-stage"><div class="vn-rec">${photoBox(K, 'vn-lab').replace('<span ', '<span data-szbox="1" ')}<i class="vn-hole"></i></div></div>
<div class="vn-info"><div class="vn-title">${esc(book)}</div><div class="vn-meta">${esc(nm)} · ${y} · ${tr.length} 首</div></div>
<div class="vn-side">SIDE A</div>
<div class="vn-list">${tr.map((x, i) => `<div class="vn-tr"><span class="vn-n">A${i + 1}</span><span class="vn-t k-text">${esc(x)}</span><span class="vn-d">${dur(x)}</span></div>`).join('')}</div>
${note ? `<div class="vn-note"><b>Liner Notes</b>${esc(note)}</div>` : ''}
<div class="vn-foot">℗ ${y} ${esc(nm)} · ${fmt(ex.saidAt, 'dot')}</div>
</div>`;
};
CSS_MORE += `
.szc-vn{background:var(--c-bg);padding:22px 20px 18px;}
.szc-vn .vn-stage{display:flex;justify-content:center;padding:4px 0 2px;}
.szc-vn .vn-rec{position:relative;width:270px;height:270px;flex:none;border-radius:50%;overflow:hidden;background:repeating-radial-gradient(circle,#161616 0,#161616 2px,#2b2b2b 2.6px,#161616 3.4px);box-shadow:0 6px 18px rgba(0,0,0,.28),inset 0 0 0 6px #0e0e0e;display:flex;align-items:center;justify-content:center;}
.szc-vn .vn-rec::after{content:"";position:absolute;inset:0;border-radius:50%;background:linear-gradient(135deg,rgba(255,255,255,.12),transparent 38%,transparent 62%,rgba(255,255,255,.07));pointer-events:none;}
.szc-vn .vn-lab{position:relative;display:block;width:112px;height:112px;flex:none;border-radius:50%;overflow:hidden;box-sizing:border-box;border:2.5px solid #fff;background:var(--c-ac);}
.szc-vn .vn-lab img{display:block;width:100%;height:100%;object-fit:cover;}
.szc-vn .vn-lab.k-ph i{font-size:44px;color:#fff;}
.szc-vn .vn-hole{position:absolute;z-index:2;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--c-bg);box-shadow:inset 0 0 0 1.5px rgba(0,0,0,.35),0 0 0 1px rgba(255,255,255,.5);}
.szc-vn .vn-info{margin-top:16px;}
.szc-vn .vn-title{font-size:20px;font-weight:800;}
.szc-vn .vn-meta{font-size:12.5px;color:var(--c-sub);margin-top:2px;}
.szc-vn .vn-side{margin-top:14px;font-size:11px;letter-spacing:3px;color:var(--c-acT);font-weight:700;border-bottom:1.5px solid var(--c-tx);padding-bottom:4px;}
.szc-vn .vn-tr{display:flex;gap:10px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--c-bgline);}
.szc-vn .vn-n{flex:none;width:22px;font-size:11px;color:var(--c-sub);font-family:${F_MONO};}
.szc-vn .vn-t{flex:1;min-width:0;font-size:14px;line-height:1.6;}
.szc-vn .vn-d{flex:none;font-size:11px;color:var(--c-sub);font-family:${F_MONO};}
.szc-vn .vn-note{margin-top:12px;font-size:12.5px;color:var(--c-tx2);line-height:1.6;}
.szc-vn .vn-note b{display:block;font-size:10.5px;letter-spacing:2px;color:var(--c-sub);}
.szc-vn .vn-foot{margin-top:12px;font-size:10.5px;color:var(--c-sub);}
`;

MORE.photos = K => {
    const { ex, note, nm } = K;
    const d = new Date(ex.saidAt);
    const day = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    const tm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
    return `<div class="szc szc-ph">
<div class="ph-nav"><span class="ph-back">‹ 相簿</span><span class="ph-tt"><b>${day}</b><small>${tm}</small></span><span class="ph-ed">编辑</span></div>
<div class="ph-stage">${photoBox(K, 'ph-img').replace('<span ', '<span data-szbox="1" ')}</div>
<div class="ph-cap"><div class="ph-cap-h">说明</div><div class="ph-txt k-text" style="font-size:${fz(ex.text, 15, 13, 220, 90)}px">${paras(ex.text)}</div>${note ? `<div class="ph-note">${esc(note)}</div>` : ''}<div class="ph-meta">${esc(nm)} · ${fmt(ex.saidAt, 'dot')}</div></div>
<div class="ph-bar"><span>${I('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>')}</span><span>${I('<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>')}</span><span>${I('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/>')}</span><span>${I('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>')}</span></div>
</div>`;
};
CSS_MORE += `
.szc-ph{background:var(--c-bg);padding:0 0 6px;color:var(--c-tx);}
.szc-ph .ph-nav{display:flex;align-items:center;justify-content:space-between;padding:14px 16px 10px;}
.szc-ph .ph-back,.szc-ph .ph-ed{flex:1;font-size:16px;color:var(--c-ac);}
.szc-ph .ph-ed{text-align:right;}
.szc-ph .ph-tt{flex:none;text-align:center;line-height:1.25;}
.szc-ph .ph-tt b{display:block;font-size:15px;font-weight:600;}
.szc-ph .ph-tt small{font-size:12px;color:var(--c-sub);}
.szc-ph .ph-stage{background:#f2f2f7;padding:0;}
.szc-ph .ph-img{display:block;width:100%;aspect-ratio:4/5;overflow:hidden;background:#e5e5ea;}
.szc-ph .ph-img img{display:block;width:100%;height:100%;object-fit:cover;}
.szc-ph .ph-img.k-ph i{font-size:72px;color:#fff;}
.szc-ph .ph-cap{margin:12px 14px 0;padding:12px 14px;border-radius:14px;background:#f2f2f7;}
.szc-ph .ph-cap-h{font-size:12px;color:var(--c-sub);margin-bottom:4px;}
.szc-ph .ph-txt{line-height:1.7;}
.szc-ph .ph-txt p+p{margin-top:4px;}
.szc-ph .ph-note{margin-top:8px;font-size:12.5px;color:var(--c-sub);}
.szc-ph .ph-meta{margin-top:8px;font-size:11.5px;color:var(--c-sub);}
.szc-ph .ph-bar{display:flex;justify-content:space-between;padding:14px 26px 8px;margin-top:12px;border-top:.5px solid rgba(60,60,67,.18);color:var(--c-ac);}
.szc-ph .ph-bar svg{width:24px;height:24px;display:block;}
`;

MORE.campus = K => {
    const { ex, note, nm, book } = K;
    const no = 'SZ·' + new Date(ex.saidAt).getFullYear() + '·' + String(hash(ex.id) % 10000).padStart(4, '0');
    const sid = String(2000000 + hash(ex.id + 'sid') % 999999);
    const seal = `<svg class="cc-seal" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="50" cy="50" r="33" fill="none" stroke="currentColor" stroke-width="1.2"/><path id="ccs" d="M50 50m-39 0a39 39 0 1 1 78 0a39 39 0 1 1-78 0" fill="none"/><text font-size="10" letter-spacing="3" fill="currentColor"><textPath href="#ccs">书摘学院 · 学生事务处 ·</textPath></text><path d="M50 36l11 5v9c0 7-5 12-11 14-6-2-11-7-11-14v-9z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
    return `<div class="szc szc-cc"><div class="cc-card"><i class="cc-clip"></i>
<div class="cc-hd"><span class="cc-logo">${ICON_BOOKS}</span><span><b>书 摘 学 院</b><small>SHUZHAI ACADEMY</small></span></div>
<div class="cc-mid"><span class="cc-pw">${photoBox(K, 'cc-photo').replace('<span ', '<span data-szbox="1" ')}${seal}</span>
<div class="cc-rows"><div><em>姓名</em><b class="cc-nm">${esc(nm || '角色')}</b></div><div><em>出处</em><span>${esc(book || '书摘')}</span></div><div><em>学号</em><strong>${sid}</strong></div><div><em>日期</em><span>${fmt(ex.saidAt, 'dot')}</span></div></div></div>
<div class="cc-ex"><div class="cc-lb">摘 录</div><div class="cc-txt k-text" style="font-size:${fz(ex.text, 15, 13, 200, 80)}px">${paras(ex.text)}</div>${note ? `<div class="cc-note">${esc(note)}</div>` : ''}</div>
<div class="cc-ft"><small>STUDENT ID</small><small>${no}</small><small class="zh">学生证</small></div>
</div></div>`;
};
CSS_MORE += `
.szc-cc{background:var(--c-bg);padding:34px 16px 20px;}
.szc-cc .cc-card{position:relative;background:var(--c-pa);border-radius:20px;padding:20px 18px 12px;color:var(--c-tx);box-shadow:0 10px 26px rgba(30,36,48,.12),0 0 0 1px rgba(0,0,0,.04),inset 0 0 0 4px #fff;}
.szc-cc .cc-clip{position:absolute;top:-16px;left:50%;width:72px;height:20px;margin-left:-36px;border-radius:7px;background:linear-gradient(#f4f5f7,#c8cbd1);box-shadow:0 2px 5px rgba(0,0,0,.16),inset 0 1px 0 #fff;}
.szc-cc .cc-clip::after{content:'';position:absolute;left:50%;top:17px;width:16px;height:14px;margin-left:-8px;background:linear-gradient(#e6e8eb,#bdc1c8);border-radius:0 0 4px 4px;}
.szc-cc .cc-hd{display:flex;align-items:center;justify-content:center;gap:12px;padding:8px 0 12px;border-bottom:1px solid #e3e5e9;}
.szc-cc .cc-logo{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;color:#7d838c;background:#fff;box-shadow:0 0 0 1px #dfe2e6,0 0 0 4px #f4f5f7,0 0 0 5px #e1e3e7;}
.szc-cc .cc-logo svg{width:19px;height:19px;}
.szc-cc .cc-hd b{display:block;font-family:${F_SERIF};font-size:20px;letter-spacing:5px;color:#2b2f36;}
.szc-cc .cc-hd small{display:block;font-family:${F_SERIF};font-size:9px;letter-spacing:2px;color:#a3a8b0;}
.szc-cc .cc-mid{display:flex;gap:16px;padding:16px 0 12px;}
.szc-cc .cc-pw{position:relative;flex:none;margin:5px 0 0 5px;}
.szc-cc .cc-photo{display:block;width:104px;height:134px;border-radius:6px;overflow:hidden;background:#e4e8ee;box-shadow:0 0 0 4px #fff,0 0 0 5px #dcdfe4,0 4px 12px rgba(0,0,0,.1);}
.szc-cc .cc-photo img{width:100%;height:100%;object-fit:cover;object-position:center 25%;display:block;}
.szc-cc .cc-seal{position:absolute;right:-22px;bottom:-14px;width:58px;height:58px;color:rgba(130,138,150,.38);transform:rotate(-14deg);}
.szc-cc .cc-rows{flex:1;min-width:0;display:flex;flex-direction:column;}
.szc-cc .cc-rows>div{display:flex;align-items:baseline;gap:10px;padding:6px 0;border-bottom:1px dashed #e2e4e8;min-width:0;}
.szc-cc .cc-rows em{font-style:normal;font-family:${F_SERIF};font-size:12.5px;color:#a6abb3;flex:none;letter-spacing:1px;}
.szc-cc .cc-rows span,.szc-cc .cc-rows strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:${F_SERIF};font-size:14px;color:#3f444c;}
.szc-cc .cc-rows strong{letter-spacing:1.5px;font-weight:700;}
.szc-cc .cc-nm{font-family:${F_SERIF};font-size:24px;font-weight:700;letter-spacing:2px;color:#3a3f47;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-cc .cc-ex{margin:2px 0 12px;padding:12px 14px;border-radius:12px;background:#f4f5f7;box-shadow:inset 0 0 0 1px #e8eaee;}
.szc-cc .cc-lb{font-family:${F_SERIF};font-size:11px;letter-spacing:4px;color:#a6abb3;margin-bottom:6px;}
.szc-cc .cc-txt{font-family:${F_SERIF};line-height:1.8;color:#30343b;}
.szc-cc .cc-txt p+p{margin-top:4px;}
.szc-cc .cc-note{margin-top:8px;font-size:12px;color:#8a9099;}
.szc-cc .cc-ft{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #e8eaed;padding-top:9px;}
.szc-cc .cc-ft small{font-family:${F_SERIF};font-size:9.5px;letter-spacing:2.5px;color:#a8adb5;}
.szc-cc .cc-ft small.zh{font-size:13px;letter-spacing:4px;}
`;

MORE.news = K => {
    const { ex, note, ch, nm, d } = K;
    const lines = plines(ex.text);
    const first = String(lines[0] || '').split(/(?<=[。！？!?…])/)[0] || '';
    const head = Array.from(first).length > 24 ? Array.from(first).slice(0, 22).join('') + '……' : first.replace(/[。]$/, '');
    const L = Array.from(String(ex.text)).length;
    const issue = 1000 + (hash(ex.id) % 9000);
    return `<div class="szc szc-nw"><div class="nw-paper" style="clip-path:${jagged(ex.id, 330)}">
<div class="nw-mast">书摘日报</div>
<div class="nw-date"><span>${fmt(ex.saidAt, 'cn')} ${WEEK[d.getDay()]}</span><span>第 ${issue} 期</span><span>今日 4 版</span></div>
<div class="nw-col"><b>副刊</b><span>${ch ? esc(ch) : '文艺 · 摘录'}</span></div>
<div class="nw-head">${esc(head)}</div>
<div class="nw-by">本报记者　${esc(nm)}</div>
${K.photo ? `<div class="nw-photo"><img class="szc-photo" src="${esc(K.photo)}" alt=""></div><div class="nw-cap">▲ 图为${esc(nm)}。</div>` : ''}
<div class="nw-body k-text${L > 150 ? ' two' : ''}${L > 60 ? ' dc' : ''}" style="font-size:${fz(ex.text, 15, 13, 200, 80)}px">${paras(ex.text)}</div>
${note ? `<div class="nw-ed"><b>编者按</b>${esc(note)}</div>` : ''}
<div class="nw-foot">— 剪自《书摘日报》${fmt(ex.savedAt || ex.saidAt, 'dot')} —</div>
</div></div>`;
};
CSS_MORE += `
.szc-nw{background:var(--c-bg);padding:22px 12px;}
.szc-nw .nw-paper{background:var(--c-pa);padding:20px 22px 22px;font-family:${F_SERIF};color:var(--c-tx);transform:rotate(-.6deg);}
.szc-nw .nw-mast{text-align:center;font-size:36px;font-weight:900;letter-spacing:8px;line-height:1.2;padding-bottom:6px;border-bottom:3px double var(--c-ac);}
.szc-nw .nw-date{display:flex;justify-content:space-between;font-size:10.5px;color:var(--c-sub);padding:4px 0;border-bottom:1px solid var(--c-ac);}
.szc-nw .nw-col{display:flex;align-items:center;gap:8px;margin:12px 0 8px;font-size:12px;}
.szc-nw .nw-col b{background:var(--c-ac);color:var(--c-pa);padding:1px 8px;font-weight:700;}
.szc-nw .nw-col span{color:var(--c-sub);}
.szc-nw .nw-head{font-size:22px;font-weight:900;line-height:1.35;}
.szc-nw .nw-by{font-size:12px;color:var(--c-sub);margin:6px 0 10px;}
.szc-nw .nw-photo{height:160px;overflow:hidden;filter:grayscale(1) contrast(1.05);}
.szc-nw .nw-cap{font-size:11px;color:var(--c-sub);margin:4px 0 10px;}
.szc-nw .nw-body{line-height:1.8;text-align:left;}
.szc-nw .nw-body.two{column-count:2;column-gap:16px;column-rule:1px solid var(--c-line2);}
.szc-nw .nw-body p{text-indent:2em;margin-bottom:4px;}
.szc-nw .nw-body.dc p:first-child{text-indent:0;}
.szc-nw .nw-body.dc p:first-child::first-letter{float:left;font-size:2.6em;line-height:1;font-weight:900;margin:2px 5px 0 0;}
.szc-nw .nw-ed{margin-top:12px;padding:8px 10px;border:1px solid var(--c-line2);font-size:12.5px;line-height:1.6;}
.szc-nw .nw-ed b{margin-right:6px;}
.szc-nw .nw-foot{margin-top:14px;text-align:center;font-size:10.5px;color:var(--c-sub);letter-spacing:1px;}
`;

MORE.playlist = K => {
    const { ex, r, note, book, nm, avS } = K;
    const L = Array.from(String(ex.text)).length;
    const tr = chunks(ex.text, Math.max(26, Math.ceil(L / 8)));
    const short = Array.from(String(tr[0] || '').replace(/[“”「」"]/g, '')).slice(0, 26).join('') + (Array.from(tr[0] || '').length > 26 ? '…' : '');
    const plays = 2000 + r() * 400000;
    return `<div class="szc szc-pls">
<div class="pls-top">
<div class="pls-cover">${photoBox(K, 'pls-photo')}<span class="pls-cq">${esc(short)}</span><span class="pls-play">${SVG.play}${kNum(plays)}</span></div>
<div class="pls-info"><div class="pls-title">${esc(nm)}的歌单｜${esc(book)}</div><div class="pls-by">${cAv(nm, avS, 'pls-av')}<span>${esc(nm)}</span></div><div class="pls-desc">${note ? esc(note) : fmt(ex.saidAt, 'cn') + ' 收藏的一句话'}</div></div>
</div>
<div class="pls-all"><span class="pls-pi">${SVG.play}</span><b>播放全部</b><small>(${tr.length})</small></div>
<div class="pls-list">${tr.map((x, i) => `<div class="pls-tr"><span class="pls-n">${i + 1}</span><div class="pls-t"><b class="k-text">${esc(x)}</b><small>${esc(nm)} - ${esc(book)}</small></div></div>`).join('')}</div>
</div>`;
};
CSS_MORE += `
.szc-pls{background:var(--c-pa);}
.szc-pls .pls-top{display:flex;gap:14px;padding:18px 16px 14px;background:linear-gradient(180deg,var(--c-ac25),var(--c-pa));}
.szc-pls .pls-cover{position:relative;flex:none;width:132px;height:132px;border-radius:10px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,.18);}
.szc-pls .pls-photo{display:block;width:100%;height:100%;}
.szc-pls .pls-photo.k-ph i{font-size:42px;}
.szc-pls .pls-cq{position:absolute;left:0;right:0;bottom:0;padding:22px 8px 8px;background:linear-gradient(180deg,transparent,rgba(0,0,0,.6));color:#fff;font-size:12px;line-height:1.4;font-weight:600;}
.szc-pls .pls-play{position:absolute;right:6px;top:5px;display:flex;align-items:center;gap:3px;font-size:10.5px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.6);}
.szc-pls .pls-play svg{width:8px;height:9px;}
.szc-pls .pls-info{flex:1;min-width:0;}
.szc-pls .pls-title{font-size:17px;font-weight:700;line-height:1.4;}
.szc-pls .pls-by{display:flex;align-items:center;gap:6px;margin-top:10px;font-size:12.5px;color:var(--c-tx2);}
.szc-pls .pls-av{width:22px;height:22px;border-radius:50%;overflow:hidden;flex:none;display:block;}
.szc-pls .pls-av i{font-size:10px;}
.szc-pls .pls-desc{margin-top:10px;font-size:12px;color:var(--c-sub);line-height:1.5;}
.szc-pls .pls-all{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid var(--c-line);}
.szc-pls .pls-pi{width:24px;height:24px;border-radius:50%;background:var(--c-ac);color:#fff;display:flex;align-items:center;justify-content:center;}
.szc-pls .pls-pi svg{width:9px;height:10px;margin-left:2px;}
.szc-pls .pls-all b{font-size:15px;}
.szc-pls .pls-all small{font-size:12px;color:var(--c-sub);}
.szc-pls .pls-list{padding:4px 16px 14px;}
.szc-pls .pls-tr{display:flex;gap:12px;align-items:center;padding:9px 0;}
.szc-pls .pls-n{flex:none;width:18px;text-align:center;font-size:14px;color:var(--c-sub);}
.szc-pls .pls-t{flex:1;min-width:0;}
.szc-pls .pls-t b{display:block;font-size:14.5px;font-weight:500;line-height:1.5;}
.szc-pls .pls-t small{display:block;font-size:11.5px;color:var(--c-sub);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
`;
/* ---------------- 1.3.0 新模板：磁带 / 弹幕截图 / 游戏对话框 / 签文 / 杂志内页 / 日记本 / 电影海报 ---------------- */
const CN_D = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function cnNum(n) { n = Math.max(1, Math.min(99, Math.round(n))); if (n < 10) return CN_D[n]; const t = Math.floor(n / 10), o = n % 10; return (t > 1 ? CN_D[t] : '') + '十' + (o ? CN_D[o] : ''); }
// 截短到 max 字（按字计），超出加省略号
function cut(t, max) { const a = Array.from(String(t || '').replace(/\s+/g, ' ').trim()); return a.length > max ? a.slice(0, max).join('') + '…' : a.join(''); }
const DM_FALLBACK = ['前方高能', '名场面', '这句台词封神', '啊啊啊啊啊', '泪目', '截图了', '为这句来的', '二刷打卡', '救命', 'awsl', '谁懂', '我哭死', '好家伙', '经典永流传', '他好爱', '空降成功'];

MORE.cassette = K => {
    const { ex, note, book, nm } = K;
    const y = new Date(ex.saidAt).getFullYear();
    const tr = plines(ex.text).flatMap(x => x.split(/(?<=[”」』])\s*(?=[“「『])/)).map(x => x.trim()).filter(Boolean).flatMap(x => Array.from(x).length > 60 ? chunks(x, 40) : [x]);
    const half = Math.ceil(tr.length / 2); const A = tr.slice(0, Math.max(1, half)), B = tr.slice(Math.max(1, half));
    const dur = x => { const s = 50 + Array.from(x).length * 4; return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
    const list = (arr, side) => arr.map((x, i) => `<div class="cs-tr"><span class="cs-n">${side}${i + 1}</span><span class="cs-t k-text">${esc(x)}</span><span class="cs-d">${dur(x)}</span></div>`).join('');
    const reel = `<span class="cs-reel"><i></i></span>`;
    return `<div class="szc szc-cs"><div class="cs-jc">
<div class="cs-front">
<div class="cs-stripes"><i></i><i></i><i></i></div>
<div class="cs-cover">${photoBox(K, 'cs-photo').replace('<span ', '<span data-szbox="1" ')}<div class="cs-ct"><b>${esc(book)}</b><small>${esc(nm)} · ${y}</small></div></div>
<div class="cs-shell"><i class="cs-scr a"></i><i class="cs-scr b"></i><i class="cs-scr c"></i><i class="cs-scr d"></i>
<div class="cs-lab"><div class="cs-lt"><span class="cs-side">A</span><b>${esc(cut(book, 14))}</b><em>${esc(nm)}</em></div>
<div class="cs-win">${reel}<span class="cs-tape"></span>${reel}</div>
<div class="cs-lb"><span>NR ☐ ON</span><span>C-60</span><span>TYPE I · NORMAL</span></div></div>
<div class="cs-btm"><i></i><i></i><i></i><i></i></div></div>
</div>
<div class="cs-spine"><b>${esc(cut(book, 12))}</b><span>${esc(nm)}</span><em>A / B · C-60</em></div>
<div class="cs-back">
<div class="cs-sd">SIDE A</div>${list(A, 'A')}
${B.length ? `<div class="cs-sd b">SIDE B</div>${list(B, 'B')}` : ''}
${note ? `<div class="cs-note"><b>Liner Notes</b>${esc(note)}</div>` : ''}
<div class="cs-foot">℗ ${y} ${esc(nm)} · DOLBY B · ${fmt(ex.saidAt, 'dot')}</div>
</div>
</div></div>`;
};
CSS_MORE += `
.szc-cs{background:var(--c-bg);padding:22px 18px;}
.szc-cs .cs-jc{background:var(--c-pa);border-radius:4px;box-shadow:0 6px 18px rgba(0,0,0,.14),0 0 0 1px rgba(0,0,0,.05);overflow:hidden;}
.szc-cs .cs-front{position:relative;padding:14px 14px 16px;}
.szc-cs .cs-stripes{display:flex;flex-direction:column;gap:3px;margin:0 -14px 12px;}
.szc-cs .cs-stripes i{display:block;height:5px;background:var(--c-ac);}
.szc-cs .cs-stripes i:nth-child(2){background:var(--c-ac70);height:4px;}
.szc-cs .cs-stripes i:nth-child(3){background:var(--c-ac45);height:3px;}
.szc-cs .cs-cover{display:flex;gap:12px;align-items:center;margin-bottom:14px;}
.szc-cs .cs-photo{display:block;flex:none;width:74px;height:74px;border-radius:3px;overflow:hidden;background:var(--c-ac25);}
.szc-cs .cs-photo.k-ph i{font-size:30px;}
.szc-cs .cs-ct{min-width:0;}
.szc-cs .cs-ct b{display:block;font-size:19px;font-weight:800;line-height:1.3;letter-spacing:.5px;}
.szc-cs .cs-ct small{display:block;margin-top:3px;font-size:12px;color:var(--c-sub);font-family:${F_MONO};}
.szc-cs .cs-shell{position:relative;height:186px;border-radius:12px;background:linear-gradient(180deg,#3a3a3e,#232326);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 3px 8px rgba(0,0,0,.25);padding:12px 16px 0;}
.szc-cs .cs-scr{position:absolute;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle,#8d8d92 30%,#55555a 32%,#6d6d72 60%);}
.szc-cs .cs-scr.a{left:6px;top:6px}.szc-cs .cs-scr.b{right:6px;top:6px}.szc-cs .cs-scr.c{left:6px;bottom:6px}.szc-cs .cs-scr.d{right:6px;bottom:6px}
.szc-cs .cs-lab{height:126px;border-radius:6px;background:var(--c-pa);padding:7px 10px 0;position:relative;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);}
.szc-cs .cs-lt{display:flex;align-items:baseline;gap:8px;border-bottom:1.5px solid var(--c-ac);padding-bottom:4px;min-width:0;}
.szc-cs .cs-side{flex:none;width:20px;height:20px;border-radius:4px;background:var(--c-ac);color:var(--c-onac);font-weight:800;font-size:13px;display:grid;place-items:center;align-self:center;}
.szc-cs .cs-lt b{font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
.szc-cs .cs-lt em{margin-left:auto;font-style:normal;font-size:11px;color:var(--c-sub);white-space:nowrap;}
.szc-cs .cs-win{display:flex;align-items:center;justify-content:space-between;margin:9px auto 0;width:200px;height:52px;padding:0 14px;border-radius:26px;background:#161618;box-shadow:inset 0 2px 5px rgba(0,0,0,.6),0 0 0 3px var(--c-ac25);position:relative;}
.szc-cs .cs-tape{position:absolute;left:48px;right:48px;top:14px;bottom:14px;background:linear-gradient(180deg,#4a3328,#2e1f18);border-radius:3px;opacity:.95;}
.szc-cs .cs-reel{position:relative;z-index:1;width:38px;height:38px;border-radius:50%;background:repeating-conic-gradient(#f2f2f2 0 18deg,#cfcfcf 18deg 30deg);box-shadow:0 0 0 5px #3b2a22;display:grid;place-items:center;}
.szc-cs .cs-reel i{display:block;width:14px;height:14px;border-radius:50%;background:#161618;box-shadow:0 0 0 2px #fff;}
.szc-cs .cs-lb{display:flex;justify-content:space-between;margin-top:8px;font-size:8.5px;letter-spacing:1px;color:var(--c-sub);font-family:${F_MONO};}
.szc-cs .cs-btm{position:absolute;left:50%;bottom:0;width:190px;height:30px;margin-left:-95px;background:linear-gradient(180deg,#2c2c30,#1d1d20);clip-path:polygon(9% 0,91% 0,100% 100%,0 100%);display:flex;justify-content:space-around;align-items:center;padding:0 30px;}
.szc-cs .cs-btm i{display:block;width:9px;height:9px;border-radius:50%;background:#0c0c0d;box-shadow:inset 0 1px 2px #000;}
.szc-cs .cs-spine{display:flex;align-items:center;gap:10px;padding:9px 14px;background:var(--c-ac);color:var(--c-onac);min-width:0;}
.szc-cs .cs-spine b{font-size:13.5px;font-weight:800;letter-spacing:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
.szc-cs .cs-spine span{font-size:12px;opacity:.9;white-space:nowrap;}
.szc-cs .cs-spine em{margin-left:auto;font-style:normal;font-size:10px;letter-spacing:1px;font-family:${F_MONO};white-space:nowrap;opacity:.85;}
.szc-cs .cs-back{padding:12px 16px 14px;}
.szc-cs .cs-sd{font-size:10.5px;letter-spacing:3px;font-weight:800;color:var(--c-acT);border-bottom:1.5px solid var(--c-tx);padding-bottom:3px;margin-bottom:2px;}
.szc-cs .cs-sd.b{margin-top:12px;}
.szc-cs .cs-tr{display:flex;gap:10px;align-items:baseline;padding:6px 0;border-bottom:1px dashed var(--c-line2);}
.szc-cs .cs-n{flex:none;width:22px;font-size:10.5px;color:var(--c-sub);font-family:${F_MONO};}
.szc-cs .cs-t{flex:1;min-width:0;font-size:13.5px;line-height:1.6;}
.szc-cs .cs-d{flex:none;font-size:10.5px;color:var(--c-sub);font-family:${F_MONO};}
.szc-cs .cs-note{margin-top:10px;font-size:12px;color:var(--c-tx2);line-height:1.6;}
.szc-cs .cs-note b{display:block;font-size:10px;letter-spacing:2px;color:var(--c-sub);}
.szc-cs .cs-foot{margin-top:10px;font-size:9.5px;letter-spacing:.5px;color:var(--c-sub);font-family:${F_MONO};}
`;

MORE.danmaku = K => {
    const { ex, r, cms, book, ch, nm, avS, opt } = K;
    const real = cms.map(c => c.text).filter(Boolean);
    const fallback = !real.length && !opt?.noCm;
    const pool = real.length ? real : fallback ? DM_FALLBACK : [];
    const subs = splitSubs(ex.text, 18, 4);
    const fH = 236 + Math.max(0, subs.length - 2) * 26;
    const lanes = Math.max(5, Math.floor((fH - 30 - subs.length * 26) / 24));
    const COLS = ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#fe0302', '#ffe133', '#89d5ff', '#fb7299', '#9cff7a'];
    let dm = ''; let k = 0;
    if (pool.length) for (let l = 0; l < lanes; l++) {
        let x = -20 + r() * 60;
        while (x < 340) {
            const txt = pool[k++ % pool.length]; const w = Math.min(220, Array.from(txt).length * 14 + 8);
            const col = COLS[Math.floor(r() * COLS.length)]; const me = real.length && k === 3;
            dm += `<span class="dm-b${me ? ' me' : ''}${fallback ? ' fb' : ''}" style="top:${8 + l * 24}px;left:${x.toFixed(0)}px;color:${col}">${esc(cut(txt, 15))}</span>`;
            x += w + 26 + r() * 70;
        }
    }
    const n = real.length || 0;
    const plays = 12000 + r() * 2e6;
    const len = 60 + Array.from(ex.text).length * 3; const at = Math.floor(len * (.3 + r() * .4));
    const tm = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
    return `<div class="szc szc-dmk">
<div class="dmk-top"><span>${SVG.nBack}</span><b>${esc(cut(book + (ch ? ' ' + ch : ''), 20))}</b><span>${SVG.nMore}</span></div>
<div class="dmk-frame" style="height:${fH}px">${photoBox(K, 'dmk-img').replace('<span ', '<span data-szbox="1" ')}<i class="dmk-shade"></i>
<div class="dmk-dms">${dm}</div>
<div class="dmk-subs">${subs.map(x => `<p>${esc(x)}</p>`).join('')}</div>
<span class="dmk-live">${kNum(200 + r() * 9000)} 人正在看</span>
</div>
<div class="dmk-ctl"><span class="dmk-play">${SVG.play}</span><span class="dmk-tm">${tm(at)} / ${tm(len)}</span><span class="dmk-bar"><i style="width:${(at / len * 100).toFixed(0)}%"></i></span><span class="dmk-dan on">弹</span></div>
<div class="dmk-send"><span>发个友善的弹幕见证当下</span><em>发送</em></div>
<div class="dmk-info">
<div class="dmk-up">${cAv(nm, avS, 'dmk-av')}<div><b>${esc(nm)}</b><small>${kNum(3000 + r() * 90000)} 粉丝 · ${kNum(10 + r() * 300)} 视频</small></div><span class="dmk-fo">+ 关注</span></div>
<div class="dmk-tt">${esc(cut(ex.text.replace(/\n+/g, ' '), 30))}</div>
<div class="dmk-st"><span>${SVG.play}${kNum(plays)}</span><span>弹幕 ${n ? kNum(n * 37 + r() * 900) : '—'}</span><span>${fmt(ex.saidAt, 'full').slice(0, 16)}</span></div>
${fallback ? '<div class="dmk-tip">示意弹幕 · 在「读者评论」选「弹幕」可让 AI 生成贴合这句话的弹幕</div>' : ''}
</div>
</div>`;
};
CSS_MORE += `
.szc-dmk{background:var(--c-pa);color:var(--c-tx);}
.szc-dmk .dmk-top{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#000;color:#fff;}
.szc-dmk .dmk-top svg{width:16px;height:16px;display:block;}
.szc-dmk .dmk-top b{flex:1;min-width:0;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.szc-dmk .dmk-frame{position:relative;overflow:hidden;background:#111;}
.szc-dmk .dmk-img{display:block;position:absolute;inset:0;width:100%;height:100%;}
.szc-dmk .dmk-img img{width:100%;height:100%;object-fit:cover;object-position:center 30%;}
.szc-dmk .dmk-img.k-ph i{font-size:80px;opacity:.5;}
.szc-dmk .dmk-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.25),transparent 30%,transparent 55%,rgba(0,0,0,.55));}
.szc-dmk .dmk-dms{position:absolute;inset:0;}
.szc-dmk .dm-b{position:absolute;white-space:nowrap;font-size:14px;font-weight:600;line-height:20px;text-shadow:0 0 2px #000,0 0 2px #000,1px 1px 1px #000;}
.szc-dmk .dm-b.me{padding:0 5px;border:1.5px solid #fff;border-radius:3px;}
.szc-dmk .dm-b.fb{opacity:.82;}
.szc-dmk .dmk-subs{position:absolute;left:10px;right:10px;bottom:12px;text-align:center;}
.szc-dmk .dmk-subs p{font-size:17px;font-weight:600;line-height:26px;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000,1px 1px 2px #000;}
.szc-dmk .dmk-live{position:absolute;right:8px;top:6px;font-size:10.5px;color:#fff;background:rgba(0,0,0,.45);border-radius:10px;padding:1px 8px;}
.szc-dmk .dmk-ctl{display:flex;align-items:center;gap:10px;padding:8px 12px;background:#000;color:#ddd;font-size:11px;}
.szc-dmk .dmk-play svg{width:11px;height:13px;display:block;color:#fff;}
.szc-dmk .dmk-tm{font-family:${F_MONO};white-space:nowrap;}
.szc-dmk .dmk-bar{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.3);overflow:hidden;}
.szc-dmk .dmk-bar i{display:block;height:100%;background:var(--c-ac);}
.szc-dmk .dmk-dan{width:22px;height:18px;border-radius:4px;border:1.5px solid #fff;color:#fff;font-size:11px;display:grid;place-items:center;font-weight:700;}
.szc-dmk .dmk-dan.on{background:var(--c-ac);border-color:var(--c-ac);}
.szc-dmk .dmk-send{display:flex;align-items:center;gap:8px;margin:10px 12px 0;padding:0 4px 0 12px;height:34px;border-radius:17px;background:var(--c-ac06);border:1px solid var(--c-line2);font-size:12.5px;color:var(--c-sub);}
.szc-dmk .dmk-send span{flex:1;}
.szc-dmk .dmk-send em{font-style:normal;padding:4px 12px;border-radius:13px;background:var(--c-ac);color:var(--c-onac);font-size:12px;}
.szc-dmk .dmk-info{padding:12px 12px 14px;}
.szc-dmk .dmk-up{display:flex;align-items:center;gap:10px;}
.szc-dmk .dmk-av{display:block;width:38px;height:38px;border-radius:50%;overflow:hidden;flex:none;box-shadow:0 0 0 2px var(--c-ac);}
.szc-dmk .dmk-av i{font-size:15px;}
.szc-dmk .dmk-up>div{flex:1;min-width:0;}
.szc-dmk .dmk-up b{display:block;font-size:14px;color:var(--c-acT);}
.szc-dmk .dmk-up small{display:block;font-size:11px;color:var(--c-sub);}
.szc-dmk .dmk-fo{flex:none;padding:5px 12px;border-radius:14px;background:var(--c-ac);color:var(--c-onac);font-size:12px;}
.szc-dmk .dmk-tt{margin-top:10px;font-size:15px;font-weight:600;line-height:1.5;}
.szc-dmk .dmk-st{display:flex;gap:14px;margin-top:6px;font-size:11.5px;color:var(--c-sub);}
.szc-dmk .dmk-st span{display:flex;align-items:center;gap:3px;}
.szc-dmk .dmk-st svg{width:9px;height:10px;}
.szc-dmk .dmk-tip{margin-top:8px;font-size:11px;color:var(--c-sub);opacity:.85;}
`;

MORE.galgame = K => {
    const { ex, note, ch, nm } = K;
    const fs = fz(ex.text, 16, 13, 70, 30);
    const btns = ['存档', '读档', '自动', '跳过', '回想', '设置'];
    return `<div class="szc szc-gg">
<div class="gg-stage">
<i class="gg-sky"></i><i class="gg-win"></i><i class="gg-glow"></i>
${photoBox(K, 'gg-char').replace('<span ', '<span data-szbox="1" ')}
<div class="gg-hud"><span>${esc(ch || 'Chapter')}</span><span>${fmt(ex.saidAt, 'dot')}</span></div>
<div class="gg-quick"><span>Q.SAVE</span><span>Q.LOAD</span><span>LOG</span></div>
<div class="gg-box">
<div class="gg-name">${esc(nm)}</div>
<div class="gg-text k-text" style="font-size:${fs}px">${paras(ex.text)}</div>
<i class="gg-next">▼</i>
</div>
${note ? `<div class="gg-choice"><span>▶ ${esc(cut(note, 26))}</span></div>` : ''}
<div class="gg-menu">${btns.map(b => `<span>${b}</span>`).join('')}</div>
</div>
</div>`;
};
CSS_MORE += `
.szc-gg{background:var(--c-bg);}
.szc-gg .gg-stage{position:relative;overflow:hidden;padding:318px 12px 12px;min-height:520px;}
.szc-gg .gg-sky{position:absolute;inset:0;background:linear-gradient(180deg,var(--c-ac70) 0%,var(--c-ac25) 46%,var(--c-bg) 100%);}
.szc-gg .gg-win{position:absolute;left:24px;right:24px;top:30px;height:230px;border-radius:6px;background:linear-gradient(90deg,transparent 49.4%,rgba(255,255,255,.55) 49.5% 50.5%,transparent 50.6%),linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.06));box-shadow:inset 0 0 0 4px rgba(255,255,255,.45);}
.szc-gg .gg-glow{position:absolute;left:50%;top:60px;width:300px;height:300px;margin-left:-150px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.55),transparent 65%);}
.szc-gg .gg-char{position:absolute;left:50%;top:44px;width:250px;height:360px;margin-left:-125px;overflow:hidden;border-radius:120px 120px 0 0;-webkit-mask-image:linear-gradient(180deg,#000 72%,transparent 98%);mask-image:linear-gradient(180deg,#000 72%,transparent 98%);}
.szc-gg .gg-char img{width:100%;height:100%;object-fit:cover;object-position:center 20%;}
.szc-gg .gg-char.k-ph i{font-size:96px;color:#fff;background:transparent !important;}
.szc-gg .gg-hud{position:absolute;left:12px;right:12px;top:10px;display:flex;justify-content:space-between;font-size:11px;letter-spacing:1px;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.5);}
.szc-gg .gg-quick{position:absolute;right:10px;top:34px;display:flex;flex-direction:column;gap:5px;}
.szc-gg .gg-quick span{font-size:9px;letter-spacing:1px;color:#fff;background:rgba(20,22,40,.38);border:1px solid rgba(255,255,255,.5);border-radius:3px;padding:2px 6px;text-align:center;}
.szc-gg .gg-box{position:relative;z-index:2;isolation:isolate;margin-top:28px;padding:24px 18px 26px;border-radius:14px;border:2px solid var(--c-ac);box-shadow:0 0 0 4px rgba(255,255,255,.35),0 8px 22px rgba(0,0,0,.22);}
.szc-gg .gg-box::before,.szc-gg .gg-choice::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;background:var(--c-pa);opacity:.92;}
.szc-gg .gg-name{position:absolute;left:14px;top:-17px;padding:4px 18px;border-radius:8px 8px 8px 2px;background:var(--c-ac);color:var(--c-onac);font-size:15px;font-weight:700;letter-spacing:2px;box-shadow:0 2px 6px rgba(0,0,0,.2);}
.szc-gg .gg-text{line-height:1.85;color:var(--c-tx);}
.szc-gg .gg-text p+p{margin-top:4px;}
.szc-gg .gg-next{position:absolute;right:16px;bottom:6px;font-style:normal;font-size:12px;color:var(--c-acT);}
.szc-gg .gg-choice{position:relative;z-index:2;isolation:isolate;margin:10px 28px 0;padding:8px 14px;border-radius:20px;border:1px solid var(--c-ac45);font-size:13px;color:var(--c-tx);text-align:center;}
.szc-gg .gg-menu{position:relative;z-index:2;display:flex;justify-content:space-around;margin-top:12px;padding:7px 4px;border-radius:8px;background:rgba(20,22,40,.55);}
.szc-gg .gg-menu span{font-size:12px;letter-spacing:1px;color:#fff;}
`;

MORE.qian = K => {
    const { ex, r, cms, cdata, note, book, nm, opt } = K;
    const LV = ['上上签', '上签', '中签', '中平签', '上吉签'];
    const lvl = String(cdata?.level || '').trim() || LV[hash(ex.id + 'lv') % LV.length];
    const no = 1 + hash(ex.id + 'no') % 99;
    const jie = cms[0]?.text || '';
    const L = Array.from(String(ex.text).replace(/\s/g, '')).length;
    const vert = L <= 72;
    const poem = vert ? chunks(ex.text, 12).slice(0, 8) : [];
    const pfs = vert ? fz(ex.text, 20, 15, 30, 6) : fz(ex.text, 16, 13.5, 120, 50);
    const lvC = Array.from(lvl);
    return `<div class="szc szc-qn"><div class="qn-paper">
<div class="qn-frame">
<div class="qn-hd"><span class="qn-tm">${esc(cut(book, 10))} · 灵签</span><span class="qn-no">第${cnNum(no)}签</span></div>
<div class="qn-mid">
<div class="qn-stick"><i></i><b>${cnNum(no)}</b></div>
<div class="qn-poem${vert ? ' v' : ''}" style="font-size:${pfs}px">${vert ? poem.map(x => `<p>${esc(x)}</p>`).join('') : paras(ex.text)}</div>
<div class="qn-lv">${lvC.map(c => `<b>${esc(c)}</b>`).join('')}</div>
</div>
<div class="qn-sec"><span class="qn-st">签诗</span><span class="qn-who">${esc(nm)} 曰</span></div>
<div class="qn-jie"><span class="qn-st">解签</span>${jie ? `<div class="qn-jt">${paras(jie)}</div><div class="qn-sign">—— ${esc(nm)} 亲解</div>` : `<div class="qn-jt dim">${opt?.noCm ? '心诚则灵，签意自在句中。' : '心诚则灵，签意自在句中。<small>在「读者评论」选「解签」，让 TA 亲自为你解这支签。</small>'}</div>`}</div>
${note ? `<div class="qn-note"><span class="qn-st">所求</span>${esc(note)}</div>` : ''}
<div class="qn-ft"><span>${fmt(ex.saidAt, 'cn')}</span><span class="qn-seal">${esc(Array.from(nm || '签').slice(0, 2).join(''))}<br>之印</span></div>
</div></div></div>`;
};
CSS_MORE += `
.szc-qn{background:var(--c-bg);padding:22px 18px;}
.szc-qn .qn-paper{background:var(--c-pa);padding:8px;box-shadow:0 6px 18px rgba(80,50,20,.16);}
.szc-qn .qn-frame{border:2px solid var(--c-ac);box-shadow:inset 0 0 0 3px var(--c-pa),inset 0 0 0 4px var(--c-ac);padding:14px 16px 12px;font-family:${F_SERIF};color:var(--c-tx);}
.szc-qn .qn-hd{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--c-ac45);padding-bottom:8px;}
.szc-qn .qn-tm{font-size:12.5px;letter-spacing:2px;color:var(--c-sub);}
.szc-qn .qn-no{font-size:22px;font-weight:800;letter-spacing:4px;color:var(--c-acT);}
.szc-qn .qn-mid{display:flex;gap:12px;align-items:stretch;padding:16px 0 8px;min-height:240px;}
.szc-qn .qn-stick{flex:none;width:20px;border-radius:3px 3px 6px 6px;background:linear-gradient(90deg,#c8a46a,#e6c88e 45%,#b48d52);position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;}
.szc-qn .qn-stick i{position:absolute;top:0;left:0;right:0;height:26px;border-radius:3px 3px 0 0;background:var(--c-ac);}
.szc-qn .qn-stick b{writing-mode:vertical-rl;font-size:12px;color:#5a3d1c;letter-spacing:2px;margin-top:20px;}
.szc-qn .qn-poem{flex:1;min-width:0;line-height:1.9;}
.szc-qn .qn-poem.v{writing-mode:vertical-rl;display:flex;flex-direction:row;align-items:flex-start;justify-content:center;gap:0 10px;max-height:300px;letter-spacing:3px;}
.szc-qn .qn-poem.v p{margin:0;}
.szc-qn .qn-poem:not(.v) p+p{margin-top:6px;}
.szc-qn .qn-lv{flex:none;align-self:flex-start;display:flex;flex-direction:column;align-items:center;padding:8px 6px;border:2px solid var(--c-ac);border-radius:4px;color:var(--c-acT);}
.szc-qn .qn-lv b{font-size:22px;font-weight:900;line-height:1.25;}
.szc-qn .qn-sec{display:flex;justify-content:space-between;align-items:center;margin-top:6px;}
.szc-qn .qn-st{display:inline-block;font-size:11px;letter-spacing:3px;color:var(--c-onac);background:var(--c-ac);padding:1px 8px;border-radius:2px;margin-right:8px;}
.szc-qn .qn-who{font-size:12px;color:var(--c-sub);}
.szc-qn .qn-jie{margin-top:12px;padding-top:10px;border-top:1px dashed var(--c-ac45);}
.szc-qn .qn-jt{margin-top:6px;font-size:14px;line-height:1.85;}
.szc-qn .qn-jt.dim{color:var(--c-tx2);}
.szc-qn .qn-jt small{display:block;margin-top:4px;font-size:11px;color:var(--c-sub);}
.szc-qn .qn-jt p+p{margin-top:4px;}
.szc-qn .qn-sign{margin-top:6px;text-align:right;font-size:12.5px;color:var(--c-sub);}
.szc-qn .qn-note{margin-top:10px;font-size:13px;line-height:1.7;color:var(--c-tx2);}
.szc-qn .qn-ft{display:flex;justify-content:space-between;align-items:flex-end;margin-top:12px;font-size:12px;color:var(--c-sub);}
.szc-qn .qn-seal{width:44px;height:44px;border:2px solid var(--c-ac);color:var(--c-acT);font-size:11px;line-height:1.25;display:grid;place-items:center;text-align:center;transform:rotate(-8deg);border-radius:3px;font-weight:700;}
`;

MORE.magazine = K => {
    const { ex, r, note, book, ch, nm } = K;
    const d = new Date(ex.saidAt);
    const parts = chunks(ex.text, 13);
    const pull = parts.slice(0, 2).join('');
    const pq = Array.from(pull).length > 28 ? cut(pull, 27) : pull;
    const issue = 1 + hash(ex.id) % 240;
    const title = cut(String(parts[0] || book).replace(/[“”「」"『』，。！？…]/g, ''), 12);
    return `<div class="szc szc-mg">
<div class="mg-mast"><b>SHUZHAI</b><span>${d.getFullYear()}.${pad(d.getMonth() + 1)} · No.${issue}</span></div>
<div class="mg-kick">INTERVIEW · 专访　${esc(nm)}</div>
<div class="mg-title">${esc(title)}</div>
<div class="mg-deck">${esc(book)}${ch ? ' · ' + esc(ch) : ''}　|　文 / 书摘编辑部</div>
<div class="mg-spread">
<figure class="mg-fig">${photoBox(K, 'mg-photo').replace('<span ', '<span data-szbox="1" ')}<figcaption>${esc(nm)}，摄于 ${fmt(ex.saidAt, 'dot')}</figcaption></figure>
<div class="mg-pull" style="width:${Math.ceil(Array.from(pq).length / 11) * 34 + 14}px"><i></i><b>${esc(pq)}</b></div>
</div>
<div class="mg-body k-text">${paras(ex.text)}</div>
${note ? `<div class="mg-ed"><b>编者按</b>${esc(note)}</div>` : ''}
<div class="mg-foot"><span>${pad(12 + hash(ex.id + 'p') % 80)}</span><span>SHUZHAI MAGAZINE</span></div>
</div>`;
};
CSS_MORE += `
.szc-mg{background:var(--c-pa);padding:18px 18px 14px;color:var(--c-tx);}
.szc-mg .mg-mast{display:flex;justify-content:space-between;align-items:baseline;border-bottom:3px solid var(--c-tx);padding-bottom:4px;}
.szc-mg .mg-mast b{font-family:Didot,"Bodoni 72","Playfair Display",Georgia,serif;font-size:30px;font-weight:900;letter-spacing:3px;line-height:1;}
.szc-mg .mg-mast span{font-size:10.5px;letter-spacing:1px;color:var(--c-sub);font-family:${F_MONO};}
.szc-mg .mg-kick{margin-top:12px;font-size:10.5px;letter-spacing:3px;font-weight:700;color:var(--c-acT);}
.szc-mg .mg-title{margin-top:4px;font-family:${F_SERIF};font-size:32px;font-weight:900;line-height:1.2;letter-spacing:1px;}
.szc-mg .mg-deck{margin-top:6px;font-size:11.5px;color:var(--c-sub);padding-bottom:10px;border-bottom:1px solid var(--c-line2);}
.szc-mg .mg-spread{display:flex;gap:12px;margin-top:12px;align-items:stretch;}
.szc-mg .mg-fig{flex:1;min-width:0;margin:0;}
.szc-mg .mg-photo{display:block;width:100%;height:284px;overflow:hidden;background:var(--c-ac12);}
.szc-mg .mg-photo img{object-position:center 22%;filter:contrast(1.04);}
.szc-mg .mg-photo.k-ph i{font-size:70px;}
.szc-mg figcaption{margin-top:5px;font-size:10px;color:var(--c-sub);letter-spacing:.5px;}
.szc-mg .mg-pull{flex:none;display:flex;gap:8px;align-items:stretch;height:300px;overflow:hidden;}
.szc-mg .mg-pull i{display:block;flex:none;width:3px;background:var(--c-ac);}
.szc-mg .mg-pull b{display:block;flex:1;min-width:0;height:300px;writing-mode:vertical-rl;font-family:${F_SERIF};font-size:21px;font-weight:800;line-height:1.5;letter-spacing:4px;color:var(--c-acT);}
.szc-mg .mg-body{margin-top:14px;font-family:${F_SERIF};font-size:14px;line-height:1.9;text-align:left;column-count:2;column-gap:16px;column-rule:1px solid var(--c-line);}
.szc-mg .mg-body p{text-indent:2em;}
.szc-mg .mg-body p:first-child{text-indent:0;}
.szc-mg .mg-body p:first-child::first-letter{float:left;font-size:42px;line-height:1;font-weight:900;margin:3px 6px 0 0;color:var(--c-acT);}
.szc-mg .mg-ed{margin-top:12px;padding:8px 10px;border-left:3px solid var(--c-ac);background:var(--c-ac06);font-size:12.5px;line-height:1.6;}
.szc-mg .mg-ed b{margin-right:6px;color:var(--c-acT);}
.szc-mg .mg-foot{display:flex;justify-content:space-between;margin-top:14px;padding-top:6px;border-top:1px solid var(--c-line2);font-size:10px;letter-spacing:2px;color:var(--c-sub);font-family:${F_MONO};}
`;

MORE.diary = K => {
    const { ex, note, nm } = K;
    const d = new Date(ex.saidAt);
    const W = [
        ['晴', '<circle cx="12" cy="12" r="4.5" fill="#f6c343"/><g stroke="#f6c343" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g>'],
        ['多云', '<circle cx="9" cy="9" r="3.6" fill="#f6c343"/><path d="M7 19h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.3A2.9 2.9 0 0 0 7 19z" fill="#cfd8e3"/>'],
        ['小雨', '<path d="M6.5 14h11a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 6.5 14z" fill="#b9c6d6"/><g stroke="#6ea8dc" stroke-width="2" stroke-linecap="round"><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></g>'],
        ['雪', '<path d="M6.5 13h11a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 6.5 13z" fill="#cfd8e3"/><g fill="#8fb8e6"><circle cx="8" cy="18" r="1.4"/><circle cx="12" cy="20" r="1.4"/><circle cx="16" cy="18" r="1.4"/></g>'],
    ];
    const m = d.getMonth() + 1; const wi = (m === 12 || m <= 2) && hash(ex.id) % 3 === 0 ? 3 : hash(ex.id + 'w') % 3; const w = W[wi];
    const mood = ['开心', '想念', '平静', '心动', '有点难过'][hash(ex.id + 'm') % 5];
    const fs = fz(ex.text, 17, 14, 90, 40);
    return `<div class="szc szc-dy"><div class="dy-page">
<i class="dy-tape t1"></i><i class="dy-tape t2"></i>
<div class="dy-hd"><div class="dy-date"><b>${pad(d.getDate())}</b><span>${d.getFullYear()}.${pad(m)}<br>${WEEK[d.getDay()]}</span></div>
<div class="dy-w"><svg viewBox="0 0 24 24">${w[1]}</svg><small>${w[0]}</small></div><div class="dy-mood">心情 · ${mood}</div></div>
<div class="dy-pol">${photoBox(K, 'dy-photo').replace('<span ', '<span data-szbox="1" ')}<i class="dy-tape t3"></i><small>${esc(nm)}</small></div>
<div class="dy-who">${esc(nm)} 今天说：</div>
<div class="dy-text k-text" style="font-size:${fs}px">${paras(ex.text)}</div>
${note ? `<div class="dy-note"><b>今日碎碎念</b>${esc(note)}</div>` : ''}
<div class="dy-stk"><span class="s1">♥</span><span class="s2">★</span><span class="s3">✿</span></div>
</div></div>`;
};
CSS_MORE += `
.szc-dy{background:var(--c-bg);padding:22px 16px;}
.szc-dy .dy-page{position:relative;background-color:var(--c-pa);background-image:radial-gradient(circle,var(--c-line2) 1px,transparent 1.2px);background-size:16px 16px;background-position:8px 8px;padding:26px 18px 22px;border-radius:6px;box-shadow:0 6px 16px rgba(0,0,0,.12);font-family:${F_HAND};color:var(--c-tx);}
.szc-dy .dy-tape{position:absolute;display:block;width:86px;height:22px;background:repeating-linear-gradient(45deg,var(--c-ac) 0 6px,var(--c-ac70) 6px 12px);opacity:.75;}
.szc-dy .dy-tape.t1{left:-14px;top:12px;transform:rotate(-24deg);}
.szc-dy .dy-tape.t2{right:-16px;bottom:22px;transform:rotate(-30deg);background:repeating-linear-gradient(90deg,#a9d3c4 0 8px,#cfe8de 8px 16px);}
.szc-dy .dy-hd{display:flex;align-items:center;gap:12px;padding-bottom:10px;border-bottom:1.5px dashed var(--c-ac45);}
.szc-dy .dy-date{display:flex;align-items:center;gap:6px;}
.szc-dy .dy-date b{font-size:40px;font-weight:700;line-height:1;color:var(--c-acT);}
.szc-dy .dy-date span{font-size:12px;line-height:1.35;color:var(--c-tx2);}
.szc-dy .dy-w{display:flex;flex-direction:column;align-items:center;margin-left:auto;}
.szc-dy .dy-w svg{width:30px;height:30px;}
.szc-dy .dy-w small{font-size:11px;color:var(--c-sub);}
.szc-dy .dy-mood{font-size:12px;padding:3px 10px;border-radius:12px;background:var(--c-ac25);color:var(--c-tx);}
.szc-dy .dy-pol{position:relative;float:right;width:116px;margin:14px 0 6px 12px;padding:6px 6px 4px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.15);transform:rotate(4deg);}
.szc-dy .dy-photo{display:block;width:104px;height:110px;overflow:hidden;background:var(--c-ac12);}
.szc-dy .dy-photo.k-ph i{font-size:40px;}
.szc-dy .dy-pol small{display:block;text-align:center;font-size:11px;color:#777;margin-top:2px;}
.szc-dy .dy-tape.t3{left:50%;top:-10px;width:56px;height:16px;margin-left:-28px;transform:rotate(-6deg);background:repeating-linear-gradient(90deg,#f6d38a 0 7px,#fbe7b8 7px 14px);}
.szc-dy .dy-who{margin-top:16px;font-size:14px;color:var(--c-sub);}
.szc-dy .dy-text{margin-top:6px;line-height:32px;background-image:linear-gradient(transparent 31px,var(--c-ac45) 31px,var(--c-ac45) 32px);background-size:100% 32px;}
.szc-dy .dy-text p{margin:0;}
.szc-dy .dy-note{clear:both;margin-top:14px;padding:8px 12px;border-radius:10px;background:var(--c-ac12);font-size:13.5px;line-height:1.7;}
.szc-dy .dy-note b{display:block;font-size:12px;color:var(--c-acT);}
.szc-dy .dy-stk{clear:both;display:flex;justify-content:flex-end;gap:8px;margin-top:10px;}
.szc-dy .dy-stk span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:15px;color:#fff;box-shadow:0 2px 4px rgba(0,0,0,.15);font-family:sans-serif;}
.szc-dy .dy-stk .s1{background:#f28b9a;transform:rotate(-10deg);}
.szc-dy .dy-stk .s2{background:#f6c343;}
.szc-dy .dy-stk .s3{background:#8fc7b5;transform:rotate(12deg);}
`;

MORE.poster = K => {
    const { ex, note, book, nm, un } = K;
    const d = new Date(ex.saidAt + 30 * 864e5);
    const fs = fz(ex.text, 19, 13, 30, 14);
    return `<div class="szc szc-ps">
<div class="ps-art">${photoBox(K, 'ps-photo').replace('<span ', '<span data-szbox="1" ')}<i class="ps-grad"></i>
<div class="ps-top"><span>${esc(nm)}</span><span>${esc(un)}</span></div>
<div class="ps-fest">★ 书摘电影节 · 官方入围 ★</div>
</div>
<div class="ps-low">
<div class="ps-tag k-text" style="font-size:${fs}px">${paras(ex.text)}</div>
<div class="ps-title">${esc(cut(book, 10))}</div>
<div class="ps-en">A ${esc(asciiHandle(nm, ex.id).toUpperCase())} FILM</div>
<div class="ps-credits">
<p>${esc(nm)} 　${esc(un)} 　领衔主演</p>
<p><small>导演</small>${esc(un)} <small>编剧</small>${esc(nm)} <small>摄影</small>书摘 <small>剪辑</small>拾句 <small>原声</small>${esc(book)}</p>
<p><small>出品</small>书摘影业 · 一句话工作室 ${note ? `<small>台词注</small>${esc(cut(note, 18))}` : ''}</p>
</div>
<div class="ps-rel"><b>${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}</b><span>全国上映 · 一句话，记一辈子</span></div>
</div>
</div>`;
};
CSS_MORE += `
.szc-ps{background:var(--c-pa);color:var(--c-tx);}
.szc-ps .ps-art{position:relative;height:420px;overflow:hidden;background:#111;}
.szc-ps .ps-photo{display:block;position:absolute;inset:0;width:100%;height:100%;}
.szc-ps .ps-photo img{object-position:center 22%;filter:contrast(1.05) saturate(.9);}
.szc-ps .ps-photo.k-ph i{font-size:110px;}
.szc-ps .ps-grad{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.45),transparent 26%,transparent 60%,var(--c-pa) 99%);}
.szc-ps .ps-top{position:absolute;left:0;right:0;top:14px;display:flex;justify-content:center;gap:34px;font-size:13px;letter-spacing:5px;color:#fff;font-weight:600;}
.szc-ps .ps-fest{position:absolute;left:0;right:0;top:40px;text-align:center;font-size:9.5px;letter-spacing:2px;color:rgba(255,255,255,.8);}
.szc-ps .ps-low{position:relative;margin-top:-80px;padding:0 22px 18px;text-align:center;}
.szc-ps .ps-tag{font-family:${F_SERIF};line-height:1.75;font-style:italic;color:var(--c-tx);}
.szc-ps .ps-tag p+p{margin-top:2px;}
.szc-ps .ps-title{margin-top:12px;font-family:${F_SERIF};font-size:40px;font-weight:900;letter-spacing:8px;line-height:1.15;color:var(--c-acT);}
.szc-ps .ps-en{margin-top:2px;font-size:10px;letter-spacing:6px;color:var(--c-sub);}
.szc-ps .ps-credits{margin-top:14px;font-size:10px;line-height:1.35;color:var(--c-tx2);letter-spacing:.5px;transform:scaleY(1.25);transform-origin:top center;padding-bottom:4px;}
.szc-ps .ps-credits p+p{margin-top:2px;}
.szc-ps .ps-credits small{font-size:7.5px;letter-spacing:1px;margin:0 3px 0 6px;color:var(--c-sub);}
.szc-ps .ps-rel{margin-top:12px;padding-top:10px;border-top:1px solid var(--c-line2);}
.szc-ps .ps-rel b{display:block;font-size:22px;font-weight:800;letter-spacing:3px;color:var(--c-acT);font-family:${F_MONO};}
.szc-ps .ps-rel span{font-size:11px;letter-spacing:3px;color:var(--c-sub);}
`;
CSS_MORE += `
.szc .szc-rp{margin:14px 14px 16px;padding:12px 14px 10px;border-radius:12px;background:var(--c-pa);color:var(--c-tx);border:1px dashed var(--c-ac45);box-shadow:0 2px 8px rgba(0,0,0,.06);position:relative;z-index:3;font-family:${F_HAND};}
.szc .szc-rp .rp-h{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--c-acT);margin-bottom:6px;}
.szc .szc-rp .rp-h svg{width:14px;height:14px;}
.szc .szc-rp .rp-h b{font-weight:700;}
.szc .szc-rp .rp-t{font-size:14px;line-height:1.8;}
.szc .szc-rp .rp-t p+p{margin-top:4px;}
.szc .szc-rp .rp-s{margin-top:6px;text-align:right;font-size:12px;color:var(--c-sub);}
`;
/* MORE-TPL-END */

/* 卡片样式：预览注入到页面，导出时原样嵌进 SVG */
const CARD_CSS0 = `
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
.szc-db .db-logo i{display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-style:normal;font-weight:700;color:#fff;background:#4e7cf6;}
.szc-db .db-qn{margin:0 0 2px;font-size:12px;opacity:.75;}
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
` + CSS_MORE;
// 1.3.9：名字打码色块；摘录正文的段落之间一律留空（所有模板）
const CARD_CSS_139 = `
.szc .szm{display:inline-block;height:.9em;min-width:.6em;vertical-align:-.1em;margin:0 .06em;border-radius:.32em;background:currentColor;opacity:.62;box-shadow:0 0 .18em currentColor;}
.szc p.szp+p.szp{margin-top:.55em;}
.szc-dy .dy-text p.szp+p.szp{margin-top:0;}
.szc-dy .dy-text p.szp{text-indent:2em;}
`;
const CARD_CSS = szScaleCss(CARD_CSS0) + CARD_FONT_CSS + CARD_CSS_139;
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
const INLINE_CACHE = new Map(); // 图片地址 -> dataURL，连续导出（一起生成 / 批量）时不重复转换
const FONT_CACHE = new Map();
async function inlineImages(node) {
    for (const img of node.querySelectorAll('img')) {
        const s = img.getAttribute('src') || '';
        if (s && !s.startsWith('data:')) {
            const k = (img.classList.contains('szc-photo') ? 'p:' : 'a:') + s;
            let d = INLINE_CACHE.get(k);
            if (d === undefined) { d = img.classList.contains('szc-photo') ? await toPhotoDataUrl(s, 900) : await toDataUrl(s, 200); if (INLINE_CACHE.size > 60) INLINE_CACHE.clear(); INLINE_CACHE.set(k, d); }
            if (d) img.setAttribute('src', d); else img.remove();
        }
    }
}
async function cardToPng(ex, tplId, out = {}) {
    injectCardCss();
    const host = el(`<div style="position:fixed;left:-99999px;top:0;width:${CARD_W}px;pointer-events:none;opacity:1"></div>`);
    host.innerHTML = renderCard(ex, tplId, { noCm: !!out.noCm });
    const card = host.firstElementChild; card.setAttribute('style', cardStyle(tplId));
    document.body.appendChild(host);
    try {
        applyImgAdj(card, tplId);
        await inlineImages(card);
        await Promise.all(Array.from(card.querySelectorAll('img')).map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
        try { await document.fonts.ready; } catch (e) { /* */ }
        const h = Math.ceil(card.getBoundingClientRect().height);
        const stack = getComputedStyle(card.querySelector('.ht-text,.jj-text,.x-text,.nt-body,.bk-text,.wy-ct,.pq-text,.xh-desc,.wd-text,.mv-subs,.lt-lines,.db-ab,.db-ub,.cu-text,.k-text') || card).fontFamily;
        if (!FONT_CACHE.has(stack)) FONT_CACHE.set(stack, fontFaceCss(stack).catch(() => ''));
        const fonts = await FONT_CACHE.get(stack);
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
    let url = '', cur = null; // cur = { blob, name, onDelete }
    const close = () => { ov.classList.remove('open'); setTimeout(() => { ov.remove(); if (url) URL.revokeObjectURL(url); }, 220); };
    ov.addEventListener('click', async e => {
        if (e.target === ov) { close(); return; }
        const b = e.target.closest('[data-x]'); if (!b || !cur) return;
        const { blob, name, onDelete } = cur;
        if (b.dataset.x === 'close') close();
        if (b.dataset.x === 'del') { if (!await askConfirm('从书摘里删除这张图片？')) return; await onDelete(); close(); }
        if (b.dataset.x === 'save') { downloadBlob(blob, name); toast('已保存：' + name, 'mini'); }
        if (b.dataset.x === 'share') { try { if (!await shareBlob(blob, name)) { downloadBlob(blob, name); toast('当前环境不支持分享，已改为保存', 'mini'); } } catch (err) { if (err?.name !== 'AbortError') toast('分享失败，可长按图片保存', 'mini'); } }
    });
    const show = (blob, name, { tip = '长按图片也可以保存 / 分享', onDelete } = {}) => {
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob); cur = { blob, name, onDelete };
        ov.querySelector('.sz-img-body').innerHTML = `
<div class="sz-img-scroll"><img class="sz-img" src="${url}" alt="书摘卡片"></div>
<div class="sz-img-tip">${esc(tip)}</div>
<div class="sz-img-acts">
  ${onDelete ? `<button class="sz-btn sz-btn-danger" data-x="del">${ICON.trash}删除</button>` : `<button class="sz-btn" data-x="close">关闭</button>`}
  <button class="sz-btn" data-x="share">${ICON.share}分享</button>
  <button class="sz-btn sz-btn-primary" data-x="save">${ICON.down}保存</button>
</div>`;
    };
    return { ov, close, show };
}
async function exportImage(ex, tplId, o = {}) {
    const v = imageViewer(tplOf(tplId).name);
    let blob; const out = { noCm: !!o.noCm };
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
const V = { q: '', folder: null, who: '*', fav: false, select: false, sel: new Set(), cur: null, page: 'list', voice: 'haitang', tune: false };
function openBook() {
    injectCardCss();
    if (sheet) { sheet.classList.add('open'); loadAll().then(renderList); return; }
    sheet = el(`
<div id="sz-overlay" class="sz-root">
  <div class="sz-sheet" role="dialog" aria-label="书摘本">
    <div class="sz-grab"></div>
    <div class="sz-pages">
      <section class="sz-page sz-p-list">
        <header class="sz-head sz-shelf-head">
          <button class="sz-shelf-back" data-act="shelf" aria-label="返回书架">${ICON.back}<span>书架</span></button>
          <span class="sz-grow"></span>
          <div class="sz-head-acts">
            <button class="sz-stylebtn sz-qbbtn" data-act="quotebook" aria-label="语录本">语录本</button>
            <button class="sz-stylebtn" data-act="shelfstyle" aria-label="风格">风格</button>
            <button class="sz-icon-btn sz-viewmode" data-act="viewmode" aria-label="网格 / 列表"></button>
            <button class="sz-icon-btn sz-selmode" data-act="selmode" aria-label="多选">${ICON.select}</button>
            <button class="sz-icon-btn" data-act="settings" aria-label="设置">${ICON.gear}</button>
            <button class="sz-icon-btn" data-act="close" aria-label="关闭">${ICON.close}</button>
          </div>
        </header>
        <div class="sz-bigtitle"><h2 class="sz-bt">书架</h2><small class="sz-sum"></small></div>
        <div class="sz-tools">
          <div class="sz-search"><span>${ICON.search}</span><input class="sz-input sz-q" type="search" placeholder="搜索摘录、批注、标签"></div>
          <button class="sz-icon-btn sz-sort" data-act="sort" aria-label="排序">${ICON.sort}</button>
          <button class="sz-sortsel" data-act="shelfsort" aria-label="排序"></button>
        </div>
        <div class="sz-chips"></div>
        <div class="sz-body sz-list"></div>
        <footer class="sz-foot sz-foot-sel">
          <span class="sz-selcount">已选 0</span>
          <button class="sz-btn" data-act="selall">全选</button>
          <button class="sz-btn" data-act="selexp">${ICON.img}导出</button>
          <button class="sz-btn sz-btn-danger" data-act="seldel">${ICON.trash}删除</button>
        </footer>
      </section>
      <section class="sz-page sz-p-detail"></section>
      <section class="sz-page sz-p-settings"></section>
      <section class="sz-page sz-p-changelog"></section>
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
    if ((what === 'img' || what === 'both') && pick) { S().tpl = pick; save(); }
    openDetail(id);
    const p = sheet.querySelector('.sz-p-detail');
    if (what === 'gen') {
        if (pick) { V.voice = pick; renderDetailBits(); }
        setTimeout(() => p.querySelector('.sz-cm-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350); setTimeout(szFixX, 800);
        onDetailAct('gen', p.querySelector('.sz-gen'));
    }
    else if (what === 'img') {
        const tp = p.querySelector('.sz-dtpl'); setTimeout(() => tp?.scrollIntoView({ block: 'start', inline: 'start', behavior: 'smooth' }), 350); setTimeout(szFixX, 800);
        setTimeout(() => runGen(curEx(), pick || S().tpl), 450);
    }
    else if (what === 'both') {
        // 1.3.4：摘录弹窗「一起生成」——固定图片+评论同时生成（模板不含评论时只出图），不改设置里的生成方式
        const tp = p.querySelector('.sz-dtpl'); setTimeout(() => tp?.scrollIntoView({ block: 'start', inline: 'start', behavior: 'smooth' }), 350); setTimeout(szFixX, 800);
        setTimeout(() => runGen(curEx(), pick || S().tpl, 'both'), 450);
    }
    else if (what === 'cfirst') setTimeout(() => commentsFirst(curEx(), pick || S().tpl), 380);
}
function go(page) {
    V.page = page;
    sheet.querySelectorAll('.sz-page').forEach(p => p.classList.toggle('on', p.classList.contains('sz-p-' + page)));
    sheet.querySelector('.sz-pages').dataset.page = page;
}
function filtered() {
    let a = (CACHE || []).slice();
    if (V.who !== '*') a = a.filter(x => groupKey(x) === V.who);
    if (V.fav) a = a.filter(x => x.fav);
    if (V.q) { const q = V.q.toLowerCase(); a = a.filter(x => [x.text, x.note, x.charName, bookTitle(x), ...(x.tags || [])].join('\n').toLowerCase().includes(q)); }
    const k = x => x.saidAt || x.savedAt;
    a.sort((p, q) => S().sort === 'old' ? k(p) - k(q) : k(q) - k(p));
    return a;
}
function groupKey(x) { return String(x?._nm0 ?? x?.charName ?? '').trim() || '未分类'; }
function folderAvatar(list) { const c = list[0] && avCropOf(list[0]); if (c) return c; for (const x of list) { const u = x.charPhoto || fullAvatarUrl(x); if (u) return u; } for (const x of list) if (x.charAvatar) return x.charAvatar; return ''; }
function shelfGroups() {
    const m = new Map();
    for (const x of CACHE || []) { const k = groupKey(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    const t = x => x.savedAt || x.saidAt || 0;
    let g = [...m.entries()].map(([name, list]) => { list.sort((a, b) => t(b) - t(a)); return { name, list, n: list.length, last: t(list[0]) }; });
    if (V.q) { const q = V.q.toLowerCase(); g = g.map(f => f.name.toLowerCase().includes(q) ? f : { ...f, hit: f.list.filter(x => [x.text, x.note, bookTitle(x), ...(x.tags || [])].join('\n').toLowerCase().includes(q)).length }).filter(f => f.hit !== 0); }
    const so = S().shelfSort;
    g.sort((a, b) => so === 'name' ? a.name.localeCompare(b.name, 'zh-Hans-CN') : so === 'count' ? (b.n - a.n || b.last - a.last) : (b.last - a.last));
    const un = g.findIndex(f => f.name === '未分类'); if (un >= 0 && so !== 'count') g.push(g.splice(un, 1)[0]);
    return g;
}
const SHELF_SORT = { recent: '最近', name: '名称', count: '数量' };
const FOLDER_SVG = '<svg class="sz-fd-svg" viewBox="0 0 120 92" aria-hidden="true"><path d="M8 14a8 8 0 0 1 8-8h28.5a8 8 0 0 1 6.2 2.9L57 16h47a8 8 0 0 1 8 8v4H8z" fill="#3f97e6"/><rect x="4" y="22" width="112" height="66" rx="9" fill="#5eb0f3"/><path d="M4 31a9 9 0 0 1 9-9h94a9 9 0 0 1 9 9v2H4z" fill="#7cc0f6"/></svg>';
const ICON_GRID = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg>';
const ICON_LIST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1" fill="currentColor"/><circle cx="4.8" cy="12" r="1" fill="currentColor"/><circle cx="4.8" cy="17.5" r="1" fill="currentColor"/></svg>';
const ICON_CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
function folderIcon() { return `<span class="sz-fd-ic">${FOLDER_SVG}</span>`; }
const SHELF_STYLES = { ios: 'iOS 文件夹', album: 'iOS 相册', wood: '实木书架', archive: '档案盒', record: '唱片架', polaroid: '拍立得墙', campus: '校园卡片' };
const SPINE_COLORS = ['#c9d6c3', '#d8c9b4', '#b9c9d6', '#d6c2c2', '#cfc6dc', '#e2d6b0', '#bfd3cf', '#d3cbbf'];
function nameHash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; }
const ICON_BOOKS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v14.5M9 8h4M9 19.5V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v12.5M14.5 7.8l3-.8a1 1 0 0 1 1.2.7l2.8 11"/><path d="M3 20h18"/></svg>';
function styleFace(f, kind, cls) {
    if (f.av) return `<span class="${cls}" style="background-image:url('${esc(f.av)}')"></span>`;
    const inner = kind === 'all' ? ICON_BOOKS : kind === 'un' ? '?' : esc([...f.name][0] || '?');
    return `<span class="${cls} sz-face-tx">${inner}</span>`;
}
function renderShelf(box) {
    const all = CACHE || [];
    const g = shelfGroups(); const grid = S().shelfView !== 'list';
    const allF = { name: '全部', n: all.length, list: all, last: all.reduce((m, x) => Math.max(m, x.savedAt || x.saidAt || 0), 0) };
    const st = SHELF_STYLES[S().shelfStyle] ? S().shelfStyle : 'ios';
    const showAll = !V.q || '全部'.includes(V.q);
    if (!g.length && !showAll) { box.innerHTML = `<div class="sz-empty"><b>没有符合条件的文件夹</b></div>`; return; }
    const items = [...(showAll ? [[allF, true]] : []), ...g.map(f => [f, false])];
    if (st === 'ios') {
        const cell = (f, isAll) => {
            const day = f.last ? fmt(f.last, 'dot') : '';
            const sub = `${f.hit ? `${f.hit} 条匹配` : `${f.n} 条`}${day ? ` · ${day}` : ''}`;
            return grid
                ? `<button class="sz-fd" data-folder="${isAll ? '*' : esc(f.name)}">${folderIcon(f, isAll)}<b class="sz-fd-name">${esc(f.name)}</b><small class="sz-fd-sub">${f.hit ? `${f.hit} 条匹配` : `${f.n} 条`}</small>${day ? `<small class="sz-fd-sub">${day}</small>` : ''}</button>`
                : `<button class="sz-fr" data-folder="${isAll ? '*' : esc(f.name)}">${folderIcon(f, isAll)}<span class="sz-fr-main"><b>${esc(f.name)}</b><small>${sub}</small></span><span class="sz-fr-chev">${ICON_CHEV}</span></button>`;
        };
        box.innerHTML = `<div class="${grid ? 'sz-shelf-grid' : 'sz-shelf-rows'}">${items.map(([f, a]) => cell(f, a)).join('')}</div>`;
        return;
    }
    const cell = ([f, isAll], i) => {
        const kind = isAll ? 'all' : f.name === '未分类' ? 'un' : 'char';
        const F = { ...f, av: kind === 'char' ? folderAvatar(f.list || []) : '' };
        const key = isAll ? '*' : esc(f.name), nm = esc(f.name);
        const cnt = f.hit ? `${f.hit} 条匹配` : `${f.n} 条`;
        const day = f.last ? fmt(f.last, 'dot') : '';
        const tilt = ((nameHash(f.name) % 7) - 3) * .6;
        if (st === 'wood') {
            const c = isAll ? '#e9e4da' : SPINE_COLORS[nameHash(f.name) % SPINE_COLORS.length];
            const h = 82 + nameHash(f.name + 'h') % 19;
            return `<button class="sz-fd sz-wd" data-folder="${key}" style="--c:${c};--h:${h}"><i class="sz-wd-band"></i><b class="sz-fd-name">${nm}</b><small>${cnt}</small><i class="sz-wd-band b"></i></button>`;
        }
        if (st === 'archive') return `<button class="sz-fd sz-ar" data-folder="${key}"><span class="sz-ar-tab"><b class="sz-fd-name">${nm}</b></span><span class="sz-ar-body"><i class="sz-ar-str"></i><span class="sz-ar-meta"><em>${cnt}</em><small>${day}</small></span></span></button>`;
        if (st === 'record') return `<button class="sz-fd sz-rc" data-folder="${key}"><span class="sz-rc-disc">${styleFace(F, kind, 'sz-rc-lab')}<i class="sz-rc-hole"></i></span><span class="sz-rc-txt"><b class="sz-fd-name">${nm}</b><small>${cnt}</small></span></button>`;
        if (st === 'album') return `<button class="sz-fd sz-ab" data-folder="${key}">${styleFace(F, kind, 'sz-ab-cover')}<b class="sz-fd-name">${nm}</b><small>${f.hit ? f.hit : f.n}</small></button>`;
        if (st === 'polaroid') return `<button class="sz-fd sz-pl" data-folder="${key}" style="--r:${tilt * 2}deg"><i class="sz-pl-pin"></i>${styleFace(F, kind, 'sz-pl-photo')}<b class="sz-fd-name">${nm}</b><small>${cnt}</small></button>`;
        if (st === 'campus') {
            const fav = (f.list || []).filter(x => x.fav).length;
            const no = 'SZ·' + new Date(f.last || Date.now()).getFullYear() + '·' + String(nameHash(f.name) % 10000).padStart(4, '0');
            return `<button class="sz-fd sz-cp" data-folder="${key}"><i class="sz-cp-clip"></i><span class="sz-cp-hd"><span class="sz-cp-logo">${ICON_BOOKS}</span><span><b>书 摘 档 案</b><small>SHUZHAI READING CARD</small></span></span><span class="sz-cp-mid">${styleFace(F, kind, 'sz-cp-photo')}<span class="sz-cp-rows"><span><em>姓名</em><b class="sz-fd-name">${nm}</b></span><span><em>摘录</em><strong>${cnt}</strong></span><span><em>最近</em><i>${day || '—'}</i></span><span><em>收藏</em><i>${fav} 条</i></span></span></span><span class="sz-cp-ft"><small>READER ID</small><small>${no}</small><small class="zh">借阅证</small></span></button>`;
        }
    };
    let html;
    if (st === 'polaroid') { const per = grid ? 3 : 2, rows = []; for (let i = 0; i < items.length; i += per) rows.push(`<div class="sz-pl-row">${items.slice(i, i + per).map((x, j) => cell(x, i + j)).join('')}</div>`); html = rows.join(''); }
    else html = items.map(cell).join('');
    if (st === 'album') html = `<div class="sz-ab-big">相簿</div><div class="sz-ab-sec"><b>我的相簿</b><small>${items.length}</small></div><div class="sz-ab-grid">${html}</div>`;
    box.innerHTML = `<div class="sz-sv sz-sv-${st}${grid ? '' : ' list'}">${html}</div>`;
}
function renderStyleMenu() {
    let m = sheet.querySelector('.sz-stylemenu');
    if (m) { m.remove(); return; }
    m = el(`<div class="sz-stylemenu">${Object.entries(SHELF_STYLES).map(([k, v]) => `<button data-shelfstyle="${k}" class="${(S().shelfStyle || 'ios') === k ? 'on' : ''}">${v}${(S().shelfStyle || 'ios') === k ? ICON.check : ''}</button>`).join('')}</div>`);
    sheet.querySelector('.sz-p-list').appendChild(m);
}
function renderChips() {
    const box = sheet.querySelector('.sz-chips');
    if (V.folder == null) { box.innerHTML = ''; return; }
    const pool = (CACHE || []).filter(x => V.folder === '*' || groupKey(x) === V.folder);
    const favN = pool.filter(x => x.fav).length;
    box.innerHTML = `<button class="sz-chip${!V.fav ? ' on' : ''}" data-fav="0">全部 <em>${pool.length}</em></button>`
        + `<button class="sz-chip${V.fav ? ' on' : ''}" data-fav="1">${ICON.starF}收藏 <em>${favN}</em></button>`;
}
function openFolder(k) { V.folder = k; V.who = k; V.fav = false; V.select = false; V.sel.clear(); V.q = ''; const q = sheet.querySelector('.sz-q'); if (q) q.value = ''; renderList(); sheet.querySelector('.sz-list').scrollTop = 0; }
function renderList() {
    if (!sheet) { renderPanel(); return; }
    const all = CACHE || [];
    if (V.folder != null && V.folder !== '*' && !all.some(x => groupKey(x) === V.folder)) { V.folder = null; V.who = '*'; }
    const shelf = V.folder == null;
    renderChips(); renderPanel();
    const pg = sheet.querySelector('.sz-p-list');
    pg.classList.toggle('shelf', shelf); pg.classList.toggle('folder', !shelf);
    sheet.querySelector('.sz-bt').textContent = shelf ? '书架' : V.folder === '*' ? '全部' : V.folder;
    const chars = new Set(all.map(groupKey)).size;
    const inF = shelf ? all : all.filter(x => V.folder === '*' || groupKey(x) === V.folder);
    sheet.querySelector('.sz-sum').textContent = !all.length ? '选中聊天里的句子，点「摘录」' : shelf ? `${chars} 个文件夹 · ${all.length} 条摘录` : `${inF.length} 条摘录`;
    sheet.querySelector('.sz-q').placeholder = shelf ? '搜索角色或摘录' : '搜索摘录、批注、标签';
    sheet.querySelector('.sz-viewmode').innerHTML = S().shelfView === 'list' ? ICON_GRID : ICON_LIST;
    sheet.querySelector('.sz-viewmode').title = S().shelfView === 'list' ? '网格' : '列表';
    sheet.querySelector('.sz-sortsel').innerHTML = `${ICON.sort}<span>${SHELF_SORT[S().shelfSort] || '最近'}</span>`;
    sheet.querySelector('.sz-sort').classList.toggle('flip', S().sort === 'old');
    sheet.querySelector('.sz-sort').title = S().sort === 'old' ? '最早在前' : '最新在前';
    sheet.querySelector('.sz-selmode').classList.toggle('on', V.select);
    pg.classList.toggle('selecting', V.select && !shelf);
    pg.classList.toggle('inview', !shelf && IN_VIEW.includes(inStyle())); pg.dataset.st = shelf ? '' : inStyle();
    sheet.querySelector('.sz-selcount').textContent = `已选 ${V.sel.size}`;
    const box = sheet.querySelector('.sz-list');
    if (!all.length) {
        box.innerHTML = `<div class="sz-empty"><div class="sz-empty-ic">${ICON.quote}</div><b>书摘本还是空的</b><p>在聊天里长按选中一句话，点浮出的「摘录」；<br>或点消息工具栏里的 <i class="fa-solid fa-bookmark"></i> 摘下整条。</p></div>`;
        return;
    }
    if (shelf) { renderShelf(box); return; }
    const list = filtered();
    if (!list.length) { box.innerHTML = `<div class="sz-empty"><b>没有符合条件的摘录</b></div>`; return; }
    renderInner(box, list);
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
        if (chip) { V.fav = chip.dataset.fav === '1'; renderList(); return; }
        const ssb = e.target.closest('[data-shelfstyle]');
        if (ssb) { S().shelfStyle = ssb.dataset.shelfstyle; save(); sheet.querySelector('.sz-stylemenu')?.remove(); renderList(); sheet.querySelector('.sz-list').scrollTop = 0; return; }
        if (!e.target.closest('[data-act="shelfstyle"]')) sheet.querySelector('.sz-stylemenu')?.remove();
        const fd = e.target.closest('[data-folder]');
        if (fd) { openFolder(fd.dataset.folder); return; }
        const im = e.target.closest('[data-img]');
        if (im) { const ex = curEx(); const m = ex?.images?.find(x => x.id === im.dataset.img); if (m) viewSavedImage(ex, m); return; }
        const b = e.target.closest('[data-act]');
        const item = e.target.closest('.sz-item');
        if (b) {
            const act = b.dataset.act;
            if (act === 'close') closeBook();
            else if (act === 'settings') { renderSettings(); go('settings'); }
            else if (act === 'changelog') openChangelog();
            else if (act === 'clback') closeChangelog();
            else if (act === 'back') { if (V.direct && V.page === 'detail') { closeBook(); return; } go('list'); renderList(); }
            else if (act === 'shelf') { V.folder = null; V.who = '*'; V.fav = false; V.select = false; V.sel.clear(); V.q = ''; sheet.querySelector('.sz-q').value = ''; renderList(); }
            else if (act === 'shelfstyle') renderStyleMenu();
            else if (act === 'quotebook') openQuoteBook();
            else if (act === 'viewmode') { S().shelfView = S().shelfView === 'list' ? 'grid' : 'list'; save(); renderList(); }
            else if (act === 'shelfsort') { const ks = Object.keys(SHELF_SORT); S().shelfSort = ks[(ks.indexOf(S().shelfSort) + 1) % ks.length]; save(); renderList(); toast('按' + SHELF_SORT[S().shelfSort] + '排序', 'mini'); }
            else if (act === 'sort') { S().sort = S().sort === 'old' ? 'new' : 'old'; save(); renderList(); toast(S().sort === 'old' ? '最早的在前' : '最新的在前', 'mini'); }
            else if (act === 'selmode') { V.select = !V.select; V.sel.clear(); renderList(); }
            else if (act === 'selall') { const l = filtered(); if (V.sel.size === l.length) V.sel.clear(); else l.forEach(x => V.sel.add(x.id)); renderList(); }
            else if (act === 'selexp') openBatchExport();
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
            if (inStyle() === 'album' && V.folder != null) { openPhotoViewer(item.dataset.id); return; }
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
    if (V.cur !== id) V.pendingImg = null;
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
      <span class="sz-av sz-av-40">${avatarInner(avCropOf(ex) || ex.charAvatar, ex.charName)}</span>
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
  <section class="sz-card sz-rp-card">
    <div class="sz-sec-head"><div class="sz-sec-title">TA的回信</div><label class="sz-rp-inc" hidden><input type="checkbox" data-act="rpinc">导出时附上</label></div>
    <div class="sz-rp-body"></div>
    <button class="sz-btn sz-wide sz-rp-btn" data-act="reply">${ICON.mail}<span>TA的回信</span></button>
  </section>
  <section class="sz-card sz-cm-card">
    <div class="sz-sec-title">读者评论 <small class="sz-sec-sub">生成后自动存在这条书摘里</small></div>
    <div class="sz-seg sz-voice sz-seg-scroll">${Object.entries(VOICES).map(([k, v]) => `<button data-act="voice" data-v="${k}">${v}</button>`).join('')}</div>
    <div class="sz-cm-status"></div>
    <div class="sz-cm-list"></div>
    <button class="sz-btn sz-btn-primary sz-wide sz-gen" data-act="gen">${ICON.spark}<span>生成评论</span></button>
    <div class="sz-pend-box"></div>
  </section>
  <section class="sz-card sz-imgs-card" hidden>
    <div class="sz-sec-title">已生成图片 <small class="sz-sec-sub sz-imgs-n"></small></div>
    <div class="sz-imgs"></div>
  </section>
  <section class="sz-card">
    <div class="sz-sec-title">卡片模板 <small class="sz-sec-sub">点名字切换，点预览看大图</small></div>
    <div class="sz-seg sz-seg-scroll sz-dtpl">${TPLS.map(t => `<button type="button" data-act="tpl" data-t="${t.id}">${esc(t.short)}</button>`).join('')}</div>
    <div class="sz-preview" data-act="pvbig" role="button" aria-label="看大图"><div class="sz-preview-in"></div></div>
    <div class="sz-tpl-name"></div>
    <div class="sz-dtn-bar"><button class="sz-tune-btn" data-act="tune" type="button">${ICON.palette}<span>调整颜色 / 字体</span></button><button class="sz-tune-btn sz-mask-btn${maskOn() ? ' tuned' : ''}" data-act="mask" type="button">${ICON_MASK}<span>${esc(maskSummary())}</span></button></div>
    <div class="sz-mask-wrap" hidden></div>
    <div class="sz-gm-row"></div>
    <div class="sz-tune" hidden></div>
    <div class="sz-ia" hidden></div>
  </section>
  <div class="sz-foot-space"></div>
</div>
<footer class="sz-foot sz-dfoot">
  <button class="sz-btn sz-wide sz-png" data-act="png">${ICON.img}<span>导出图片</span></button>
  <button class="sz-btn sz-btn-primary sz-wide sz-cmx" data-act="cmx">${ICON.spark}<span>生成评论并导出</span></button>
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
    // 1.3.7：卡片模板改成一排名字（同读者评论），下面只画当前模板一张小预览
    renderDetailBits();
}
function renderDetailBits() { setTimeout(szFixX, 0);
    const p = sheet.querySelector('.sz-p-detail'); const ex = curEx(); if (!ex) return;
    p.querySelector('.sz-dfav').innerHTML = ex.fav ? ICON.starF : ICON.star;
    p.querySelector('.sz-dfav').classList.toggle('fav', !!ex.fav);
    p.querySelectorAll('.sz-voice button').forEach(b => { b.classList.toggle('on', b.dataset.v === V.voice); const n = commentsOf(ex, b.dataset.v).length; b.innerHTML = `${VOICES[b.dataset.v]}${n ? `<sup>${n}</sup>` : ''}`; });
    renderChapUi(); renderImages();
    { const tn = tplOf(S().tpl); const pb = p.querySelector('.sz-png span'); if (pb) pb.textContent = dfootPngText(S().tpl); renderCmx();
      const gr = p.querySelector('.sz-gm-row'); if (gr) gr.innerHTML = tn.voice ? `<div class="sz-seg sz-gm-seg">${Object.keys(GEN_MODES).map(k => `<button type="button" data-act="gmode" data-gm="${k}" class="${genMode() === k ? 'on' : ''}">${GEN_SHORT[k]}</button>`).join('')}</div><p class="sz-hint sz-gm-hint">${esc(GEN_HINT[genMode()])}</p>` : ''; }
    renderReply();
    p.querySelectorAll('.sz-dtpl button').forEach(b => b.classList.toggle('on', b.dataset.t === S().tpl));
    for (const sel of ['.sz-voice', '.sz-dtpl']) { const vb = p.querySelector(sel + ' button.on'), vs = vb?.parentElement; if (vb && vs) vs.scrollLeft = Math.max(0, vb.offsetLeft - (vs.clientWidth - vb.offsetWidth) / 2); }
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
/* 1.3.1：颜色 / 字体调整（详情页「调整」和选模板时共用） */
function colorRowsHtml(id) {
    const c = tplColors(id); const keys = Object.keys(TPL_COLORS[id] || {});
    const palOn = PALETTES.findIndex(x => keys.every(k => !x.c[k] || x.c[k] === c[k]) && keys.some(k => x.c[k]));
    return `<div class="sz-pals">${PALETTES.map((x, i) => `<button type="button" class="sz-pal${i === palOn ? ' on' : ''}" data-pal="${i}"><i style="background:${x.c.paper};box-shadow:inset 0 0 0 9px ${x.c.bg}"><s style="background:${x.c.accent}"></s></i><span>${x.n}</span></button>`).join('')}</div>
<div class="sz-tn-grid">${keys.map(k => `<label class="sz-tn-f"><span class="sz-tn-sw" style="background:${c[k]}"><input type="color" value="${c[k]}" data-ck="${k}" aria-label="${CFIELDS[k]}"></span><span class="sz-tn-l">${CFIELDS[k]}</span><input class="sz-tn-hex" type="text" value="${c[k]}" maxlength="7" spellcheck="false" autocomplete="off" data-hk="${k}"></label>`).join('')}</div>`;
}
function fontRowsHtml(id) {
    const { f, k } = tplFontOf(id); const pc = Math.round(k * 100);
    return `<div class="sz-tn-opts sz-tn-font">
  <div class="sz-tn-row sz-tn-top"><span>字体</span><div class="sz-tn-tg sz-tn-fonts">${Object.entries(TPL_FONTS).map(([key, v]) => `<button type="button" data-tf="${key}" class="${f === key ? 'on' : ''}"${v.st ? ` style="font-family:${esc(v.st)}"` : ''}>${v.n}</button>`).join('')}</div></div>
  ${id === 'custom' ? '' : `<div class="sz-tn-row"><span>整体字号</span><input class="sz-tn-range" type="range" min="${TF_K[0] * 100}" max="${TF_K[1] * 100}" step="5" value="${pc}" data-tk="1" aria-label="整体字号"><em class="sz-tn-rv sz-tn-rv-w">${pc}%</em></div>`}
</div>`;
}
function bindTplTune(box, id, live, rerender) {
    const keys = Object.keys(TPL_COLORS[id] || {});
    const syncF = (k, v) => { box.querySelector(`[data-ck="${k}"]`).value = v; box.querySelector(`[data-hk="${k}"]`).value = v; box.querySelector(`[data-ck="${k}"]`).parentElement.style.background = v; };
    box.querySelectorAll('[data-ck]').forEach(inp => inp.addEventListener('input', () => { const v = hex6(inp.value); if (!v) return; setColor(id, inp.dataset.ck, v); syncF(inp.dataset.ck, v); live(); }));
    box.querySelectorAll('[data-hk]').forEach(inp => {
        inp.addEventListener('input', () => { const v = hex6(inp.value); inp.classList.toggle('bad', !v && inp.value.length > 0); if (!v || inp.value.replace('#', '').length < 6) return; setColor(id, inp.dataset.hk, v); box.querySelector(`[data-ck="${inp.dataset.hk}"]`).value = v; box.querySelector(`[data-ck="${inp.dataset.hk}"]`).parentElement.style.background = v; live(); });
        inp.addEventListener('change', () => { const v = hex6(inp.value) || tplColors(id)[inp.dataset.hk]; setColor(id, inp.dataset.hk, v); syncF(inp.dataset.hk, v); inp.classList.remove('bad'); live(); });
    });
    box.querySelectorAll('[data-pal]').forEach(b => b.addEventListener('click', () => {
        const pc = PALETTES[+b.dataset.pal].c; const s = S(); s.colors = s.colors || {}; const cur = { ...(s.colors[id] || {}) };
        keys.forEach(k => { if (pc[k]) cur[k] = pc[k]; });
        if (keys.includes('link') && !pc.link) cur.link = mix(pc.accent, pc.text, .55);
        s.colors[id] = cur; save(); rerender();
    }));
    box.querySelectorAll('button[data-tf]').forEach(b => b.addEventListener('click', () => { setTplFont(id, 'f', b.dataset.tf); box.querySelectorAll('button[data-tf]').forEach(x => x.classList.toggle('on', x === b)); live(); }));
    const rk = box.querySelector('input[data-tk]');
    rk?.addEventListener('input', () => { setTplFont(id, 'k', +rk.value / 100); rk.parentElement.querySelector('.sz-tn-rv').textContent = rk.value + '%'; live(); });
}
function setColor(id, k, v) { const s = S(); s.colors = s.colors || {}; s.colors[id] = s.colors[id] || {}; s.colors[id][k] = v; save(); }
function setCust(k, v) { const s = S(); s.custom = { ...(s.custom || {}), [k]: v }; save(); }
let tuneRaf = 0;
function tuneLive() { cancelAnimationFrame(tuneRaf); tuneRaf = requestAnimationFrame(() => { renderPreview(); const p = sheet?.querySelector('.sz-p-detail'); p?.querySelectorAll('.sz-pal').forEach(x => x.classList.remove('on')); }); }
function renderTune() {
    const p = sheet?.querySelector('.sz-p-detail'); if (!p) return;
    const box = p.querySelector('.sz-tune'); const btn = p.querySelector('.sz-tune-btn');
    btn?.classList.toggle('on', !!V.tune); if (!box) return;
    box.hidden = !V.tune; if (!V.tune) { box.innerHTML = ''; return; }
    const id = S().tpl; const t = tplOf(id);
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
${colorRowsHtml(id)}${fontRowsHtml(id)}${cust}`;
    bindTplTune(box, id, tuneLive, renderDetailBits);
    box.querySelector('[data-tn="reset"]').addEventListener('click', () => {
        const s = S(); if (s.colors) delete s.colors[id]; if (s.tplFonts) delete s.tplFonts[id]; if (id === 'custom') { const v = custOpt().voice; s.custom = { voice: v }; } if (id === 'notes') { s.ntTitle = 'none'; s.ntTitleText = ''; } save(); renderDetailBits(); toast('已恢复默认', 'mini');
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
/* ---------------- 模板图片调整（大小 / 图内缩放 / 拖动位置，按模板全局保存） ---------------- */
const IA_NAMES = { 'ht-av': '头像', 'x-av': '头像', 'wy-cover': '封面', 'wy-av': '头像', 'pq-av': '头像', 'xh-cover': '封面图', 'mv-img': '画面', 'db-av': '顶部头像', 'db-aav': '对话头像', 'cu-av': '头像', 'cu-cav': '评论头像', 'pl-photo': '照片', 'pc-photo': '正面照片', 'pc-sp': '邮票', 'vn-lab': '唱片圆标头像', 'nw-photo': '新闻配图', 'pls-photo': '歌单封面', 'cs-photo': '封套照片', 'dmk-img': '视频画面', 'dmk-av': 'UP 主头像', 'gg-char': '立绘', 'mg-photo': '杂志照片', 'dy-photo': '日记照片', 'ps-photo': '海报剧照' };
const IA_D = { s: 1, z: 1 };
function iaSlots(card) {
    const m = new Map();
    card.querySelectorAll('img').forEach(img => {
        const par = img.parentElement; if (!par) return;
        const el = par !== card && par.children.length === 1 && !par.classList.contains('szc') ? par : img;
        const key = (el.getAttribute('class') || 'img').split(/\s+/).filter(c => c && c !== 'szc-photo').join('.') || 'img';
        if (!m.has(key)) m.set(key, { key, els: [] });
        m.get(key).els.push({ el, img });
    });
    const list = [...m.values()]; const seen = {};
    list.forEach(x => {
        const parts = x.key.split('.'); let n = IA_NAMES[parts[0]] || (/cover/.test(x.key) ? '封面' : /photo|img/.test(x.key) ? '照片' : '头像');
        if (parts.length > 1 && IA_NAMES[parts[0]] && list.some(y => y !== x && y.key.split('.')[0] === parts[0])) n += parts.slice(1).some(c => /-r$|-s$|c?av-?r/.test(c)) ? '（回复）' : '（小）';
        seen[n] = (seen[n] || 0) + 1; if (seen[n] > 1) n += ' ' + seen[n];
        x.name = n;
    });
    return list;
}
function iaGet(tplId, key) { const a = (S().imgAdj || {})[tplId]?.[key]; return { ...IA_D, ...(a || {}) }; }
function iaSet(tplId, key, v) {
    const s = S(); s.imgAdj = s.imgAdj || {}; const t = s.imgAdj[tplId] = s.imgAdj[tplId] || {};
    const a = { ...(t[key] || {}), ...v };
    if (a.s === 1) delete a.s; if (a.z === 1) delete a.z; if (a.x == null || a.y == null) { delete a.x; delete a.y; }
    if (Object.keys(a).length) t[key] = a; else delete t[key];
    if (!Object.keys(t).length) delete s.imgAdj[tplId];
    save();
}
function iaInner(img, el, a) {
    const has = a.x != null && a.y != null;
    if (a.z !== 1 || has) {
        const x = has ? a.x : 50, y = has ? a.y : 50;
        img.style.objectFit = 'cover';
        if (has) img.style.objectPosition = `${x}% ${y}%`;
        img.style.transformOrigin = `${x}% ${y}%`;
        img.style.transform = a.z !== 1 ? `scale(${a.z})` : '';
        (el === img ? img.parentElement : el).style.overflow = 'hidden';
    } else { img.style.transform = ''; img.style.transformOrigin = ''; img.style.objectPosition = ''; }
}
function applyImgAdj(card, tplId) {
    if (!card) return [];
    const slots = iaSlots(card);
    for (const sl of slots) {
        const a = iaGet(tplId, sl.key);
        for (const { el, img } of sl.els) {
            const box = el.closest('[data-szbox]') || el;
            if (a.s !== 1 && !box.dataset.iaw) {
                const w = box.offsetWidth, h = box.offsetHeight;
                if (w > 2) {
                    box.dataset.iaw = w;
                    const nw = Math.min(w * a.s, CARD_W - 16), k = nw / w;
                    Object.assign(box.style, { width: nw.toFixed(1) + 'px', minWidth: '0', maxWidth: 'none', flex: 'none' });
                    if (h > 2) box.style.height = (h * k).toFixed(1) + 'px';
                    const cs = getComputedStyle(box), pd = box.parentElement && getComputedStyle(box.parentElement).display;
                    if (cs.display === 'block' && /static|relative/.test(cs.position) && !/flex|grid/.test(pd || '')) { box.style.marginLeft = 'auto'; box.style.marginRight = 'auto'; }
                }
            }
        }
    }
    return slots;
}
/* ---------------- 头像手动截取（裁剪框固定，手指拖动图片定位，双指 / 按钮缩放；按角色保存，所有模板和书架共用） ---------------- */
const CROP_B = 240, CROP_OUT = 480;
let CR = null; // { k, img, nw, nh, x, y, z }
function crClamp(c) {
    c.z = Math.max(1, Math.min(5, c.z));
    const sc = CROP_B / Math.min(c.nw, c.nh) * c.z, w = c.nw * sc, h = c.nh * sc;
    const hx = CROP_B / 2 / w, hy = CROP_B / 2 / h;
    c.x = Math.max(hx, Math.min(1 - hx, c.x)); c.y = Math.max(hy, Math.min(1 - hy, c.y));
    return { sc, w, h };
}
function crDraw() {
    const im = sheet?.querySelector('.sz-crop img'); if (!im || !CR) return;
    const { w, h } = crClamp(CR);
    im.style.width = w + 'px'; im.style.height = h + 'px';
    im.style.transform = `translate(${(CROP_B / 2 - CR.x * w).toFixed(2)}px,${(CROP_B / 2 - CR.y * h).toFixed(2)}px)`;
}
let CR_T = 0;
function crSave(now) {
    clearTimeout(CR_T);
    const go = () => {
        if (!CR) return; const c = CR;
        try {
            const cv = document.createElement('canvas'); cv.width = cv.height = CROP_OUT;
            const side = Math.min(c.nw, c.nh) / c.z;
            cv.getContext('2d').drawImage(c.img, c.x * c.nw - side / 2, c.y * c.nh - side / 2, side, side, 0, 0, CROP_OUT, CROP_OUT);
            const s = S(); s.avCrop = s.avCrop || {};
            s.avCrop[c.k] = { url: cv.toDataURL('image/jpeg', .9), x: +c.x.toFixed(4), y: +c.y.toFixed(4), z: +c.z.toFixed(3), src: c.src };
            save();
            const sm = sheet?.querySelector('.sz-ia-head small'); if (sm) sm.textContent = '已保存 · 所有模板和书架同步';
            renderPreview(); crHead();
        } catch (e) { console.warn('[书摘] 头像截取失败', e); toast('这张头像没法截取（图片跨域？）', 'error'); }
    };
    if (now) go(); else CR_T = setTimeout(go, 250);
}
function crHead() { const ex = curEx(); const a = sheet?.querySelector('.sz-p-detail .sz-av-40'); if (ex && a) a.innerHTML = avatarInner(avCropOf(ex) || ex.charAvatar, ex.charName); }
function renderImgAdj(card) {
    const p = sheet?.querySelector('.sz-p-detail'); const box = p?.querySelector('.sz-ia'); if (!box) return;
    const ex = curEx(); const src = ex ? (fullAvatarUrl(ex) || ex.charPhoto || ex.charAvatar || '') : '';
    if (!ex || !src) { box.hidden = true; box.innerHTML = ''; CR = null; return; }
    const k = groupKey(ex); const open = !!V.iaOpen; const saved = (S().avCrop || {})[k];
    if (box.dataset.k === k && box.dataset.open === String(open) && box.innerHTML) return; // 已在编辑，不打断
    box.hidden = false; box.dataset.k = k; box.dataset.open = String(open);
    box.innerHTML = `<button type="button" class="sz-ia-head" data-ia="toggle"><b>截取头像</b><small>${open ? '拖动图片选择要显示的部分' : saved ? '已截取' : '手动选择头像显示区域'}</small><i class="sz-ia-chev${open ? ' on' : ''}">${ICON_CHEV}</i></button>
${open ? `<div class="sz-ia-body"><div class="sz-crop" style="width:${CROP_B}px;height:${CROP_B}px"><img alt="" draggable="false"><i class="sz-crop-grid"></i></div>
<div class="sz-crop-bar"><button type="button" class="sz-crop-z" data-cz="-1" aria-label="缩小">−</button><button type="button" class="sz-crop-z" data-cz="1" aria-label="放大">+</button><span class="sz-grow"></span><button type="button" class="sz-tn-reset" data-ia="reset">恢复原图</button></div>
<div class="sz-ia-foot"><span>单指拖动图片定位，双指捏合或 +/− 缩放。松手自动保存，「${esc(k)}」的所有模板和书架都会用这张截图</span></div></div>` : ''}`;
    box.querySelector('[data-ia="toggle"]').onclick = () => { V.iaOpen = !V.iaOpen; renderImgAdj(); };
    if (!open) { CR = null; return; }
    box.querySelector('[data-ia="reset"]').onclick = () => { const s = S(); if (s.avCrop) delete s.avCrop[k]; save(); CR = null; box.innerHTML = ''; renderPreview(); crHead(); };
    box.querySelectorAll('[data-cz]').forEach(b => b.onclick = () => { if (!CR) return; CR.z *= +b.dataset.cz > 0 ? 1.15 : 1 / 1.15; crDraw(); crSave(); });
    const stage = box.querySelector('.sz-crop'), im = stage.querySelector('img');
    const ld = new Image();
    ld.onload = () => {
        const sv = saved && saved.src === src ? saved : null;
        CR = { k, src, img: ld, nw: ld.naturalWidth, nh: ld.naturalHeight, x: sv ? sv.x : .5, y: sv ? sv.y : (ld.naturalHeight > ld.naturalWidth ? .35 : .5), z: sv ? sv.z : 1 };
        im.src = src; crDraw();
    };
    ld.onerror = () => { stage.classList.add('err'); };
    ld.src = src;
    // 手势：只在裁剪框上 touch-action:none（见 CSS），不影响页面滑动
    const pts = new Map(); let g0 = null;
    const snap = () => { const a = [...pts.values()]; g0 = { x: CR.x, y: CR.y, z: CR.z, p: a.map(q => ({ ...q })), d: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 }; };
    stage.addEventListener('pointerdown', e => {
        if (!CR) return; e.preventDefault();
        try { stage.setPointerCapture(e.pointerId); } catch (er) { /* */ }
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); snap(); stage.classList.add('drag');
    });
    stage.addEventListener('pointermove', e => {
        if (!CR || !pts.has(e.pointerId) || !g0) return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const a = [...pts.values()]; const k2 = CROP_B / stage.getBoundingClientRect().width || 1;
        if (a.length > 1 && g0.d) { CR.z = g0.z * Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / g0.d; }
        const cx = a.reduce((m, q) => m + q.x, 0) / a.length, cy = a.reduce((m, q) => m + q.y, 0) / a.length;
        const c0x = g0.p.reduce((m, q) => m + q.x, 0) / g0.p.length, c0y = g0.p.reduce((m, q) => m + q.y, 0) / g0.p.length;
        const { w, h } = crClamp({ ...CR });
        CR.x = g0.x - (cx - c0x) * k2 / w; CR.y = g0.y - (cy - c0y) * k2 / h;
        crDraw();
    });
    const end = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) snap(); else { g0 = null; stage.classList.remove('drag'); crSave(); } };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', e => { if (!CR) return; e.preventDefault(); CR.z *= e.deltaY < 0 ? 1.08 : 1 / 1.08; crDraw(); crSave(); }, { passive: false });
}
function renderComments() {
    const p = sheet?.querySelector('.sz-p-detail'); const ex = curEx(); if (!p || !ex || V.page !== 'detail') return;
    const key = ex.id + ':' + V.voice; const busy = BUSY.get(key);
    const data = ex.comments?.[V.voice]; const list = data?.list || [];
    p.querySelector('.sz-cm-status').innerHTML = busy ? `<i class="sz-spin"></i>${esc(busy)}` : (list.length ? `${list.length} 条 · ${fmt(data.at, 'md')} 生成` : `还没有${VOICES[V.voice]}评论`);
    p.querySelector('.sz-cm-status').classList.toggle('busy', !!busy);
    p.querySelector('.sz-cm-list').innerHTML = list.map(c => `<div class="sz-cm"><div class="sz-cm-h"><b>${esc(c.nick)}</b>${c.author ? `<em>${c.self ? '角色自评' : '作者'}</em>` : ''}${c.tag && V.voice === 'jj' ? `<span class="sz-cm-tag">${esc(c.tag)}</span>` : ''}<span class="sz-grow"></span><small>♡ ${c.likes}</small></div><div class="sz-cm-t">${esc(c.text)}</div>${c.replies.map(r => `<div class="sz-cm-r"><b>${esc(r.nick)}</b>${r.author ? '<em>作者</em>' : ''}：${esc(r.text)}</div>`).join('')}</div>`).join('');
    const g = p.querySelector('.sz-gen'); g.disabled = !!busy;
    g.querySelector('span').textContent = busy ? '生成中…' : (list.length ? `重新生成${VOICES[V.voice]}评论` : `生成${VOICES[V.voice]}评论`);
    g.classList.toggle('sz-btn-primary', !list.length);
    const pb = p.querySelector('.sz-pend-box');
    if (pb) { const pt = V.pendingImg && tplOf(V.pendingImg); pb.innerHTML = pt && pt.voice === V.voice && list.length && !busy ? `<button class="sz-btn sz-btn-primary sz-wide sz-pend" data-act="pendimg">${ICON.img}<span>评论满意了，生成「${esc(pt.short)}」图片</span></button>` : ''; if (pb.innerHTML) g.classList.remove('sz-btn-primary'); }
}
let prevTimer = 0, prevDeb = 0;
// 1.3.7：只画当前模板一张小预览；连续快速点名字时合并成最后一次再画
function renderPreview() { if (prevDeb) return; prevDeb = setTimeout(() => { prevDeb = 0; drawPreview(); }, 60); }
function drawPreview() {
    const p = sheet?.querySelector('.sz-p-detail'); const ex = curEx(); if (!p || !ex) return;
    const wrap = p.querySelector('.sz-preview'), inner = p.querySelector('.sz-preview-in'); if (!wrap || !inner) return;
    inner.innerHTML = renderCard(ex, S().tpl, { preview: true });
    const card = inner.firstElementChild; card.setAttribute('style', cardStyle(S().tpl));
    applyImgAdj(card, S().tpl); renderImgAdj(card);
    card.querySelectorAll('img').forEach(i => { i.draggable = false; });
    const fit = () => {
        const w = wrap.parentElement?.clientWidth || 320; const ch = card.offsetHeight || 1;
        const sc = Math.min(1, w / CARD_W, PV_MAX_H / ch);
        inner.style.transform = `scale(${sc})`; inner.style.width = CARD_W + 'px';
        wrap.style.width = Math.ceil(CARD_W * sc) + 'px'; wrap.style.height = Math.ceil(ch * sc) + 'px';
    };
    fit(); card.querySelectorAll('img').forEach(i => i.addEventListener('load', fit));
    clearTimeout(prevTimer); prevTimer = setTimeout(fit, 300);
}
const PV_MAX_H = 260;
async function previewBig(ex, tplId) {
    const v = imageViewer(tplOf(tplId).name);
    let blob; try { blob = await cardToPng(ex, tplId, {}); }
    catch (e) { console.warn('[书摘] 预览失败', e); v.close(); toast('预览失败：' + errText(e).slice(0, 80), 'error'); return; }
    v.show(blob, imgName(ex, tplId), { tip: '长按图片也可以保存 / 分享' });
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
    else if (act === 'pvbig') previewBig(ex, S().tpl);
    else if (act === 'chaphide') { ex.chapterHide = !ex.chapterHide; if (ex.chapterHide) ex.chapter = ''; await saveEx(ex); renderChapUi(); renderPreview(); }
    else if (act === 'mask') {
        const w = sheet.querySelector('.sz-p-detail .sz-mask-wrap'); if (!w) return;
        w.hidden = !w.hidden; b.classList.toggle('on', !w.hidden);
        if (!w.hidden) {
            w.innerHTML = maskBoxHtml();
            bindMaskBox(w, () => { const mb = sheet.querySelector('.sz-p-detail .sz-mask-btn'); if (mb) { mb.querySelector('span').textContent = maskSummary(); mb.classList.toggle('tuned', maskOn()); } renderPreview(); });
            setTimeout(() => w.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30);
        } else w.innerHTML = '';
        setTimeout(szFixX, 400);
    }
    else if (act === 'tune') { V.tune = !V.tune; renderTune(); if (V.tune) setTimeout(() => sheet.querySelector('.sz-p-detail .sz-tune')?.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'smooth' }), 30); setTimeout(szFixX, 400); }
    else if (act === 'gen') {
        // 只按当前选中的口吻生成，不再自动切换卡片模板（以前会被切成海棠）
        const voice = V.voice; S().lastVoice = voice; save();
        renderDetailBits();
        generateComments(ex, voice, () => { renderComments(); if (!BUSY.has(ex.id + ':' + voice)) renderDetailBits(); });
    }
    else if (act === 'png') runGen(ex, S().tpl, tplOf(S().tpl).voice ? genMode() : 'img');
    else if (act === 'cmx') genCmExport(ex);
    else if (act === 'gmode') { S().genMode = b.dataset.gm; save(); renderDetailBits(); }
    else if (act === 'pendimg') { const t = V.pendingImg || S().tpl; V.pendingImg = null; renderComments(); exportImage(curEx(), t); }
    else if (act === 'reply') genReply(ex, () => { renderReply(); if (!RBUSY.has(ex.id)) renderPreview(); });
    else if (act === 'rpinc') { S().replyExport = !!b.checked; save(); renderPreview(); }
}

/* ---------------- 1.3.8：详情页底部「生成评论并导出」 ---------------- */
// 底栏分成两个按钮，左边沿用原来的导出（按生成方式），文字缩短
function dfootPngText(tplId) { const t = tplOf(tplId); if (!t.voice || genMode() === 'img') return '导出图片'; return genMode() === 'both' ? '图片+评论一起' : '先评论再出图'; }
// 导出用的模板：当前模板能显示这个平台的评论就用当前模板，否则用这个平台自己的模板（只这一次，不改已选模板）
function cmxTpl(voice) {
    const cur = tplOf(S().tpl); if (cur.voice === voice) return S().tpl;
    const m = TPLS.filter(t => t.id !== 'custom' && t.voice === voice);
    return (m.find(t => t.short === VOICES[voice]) || m[0] || cur).id;
}
let CMX = null; // { id, step } 正在进行的「生成评论并导出」
function renderCmx() {
    const b = sheet?.querySelector('.sz-p-detail .sz-cmx'); if (!b) return;
    const on = CMX && CMX.id === V.cur;
    b.disabled = !!on; b.classList.toggle('busy', !!on);
    b.innerHTML = on ? `<i class="sz-spin"></i><span>${CMX.step === 'img' ? '导出中…' : '生成评论中…'}</span>` : `${ICON.spark}<span>生成评论并导出</span>`;
}
// 生成当前选中平台的评论（已有就直接用）→ 用卡片模板导出；评论失败只提示，不导出
async function genCmExport(ex) {
    if (CMX) { toast('正在生成评论并导出，请稍等', 'mini'); return; }
    const voice = V.voice; const key = ex.id + ':' + voice;
    if (BUSY.has(key)) { toast(`${VOICES[voice]}评论正在生成，稍等再点`, 'mini'); return; }
    S().lastVoice = voice; save();
    const tplId = cmxTpl(voice);
    CMX = { id: ex.id, step: 'cm' }; renderCmx();
    try {
        if (!commentsOf((CACHE || []).find(x => x.id === ex.id) || ex, voice).length) {
            const refresh = () => { if (sheet && V.cur === ex.id && V.page === 'detail') { renderComments(); if (!BUSY.has(key)) renderDetailBits(); } };
            const ok = await generateComments(ex, voice, refresh); // 失败时 generateComments 已提示
            if (!ok) return;
        }
        CMX.step = 'img'; renderCmx();
        await exportImage((CACHE || []).find(x => x.id === ex.id) || ex, tplId);
    } finally { CMX = null; renderCmx(); }
}

/* ---------------- 1.3.0：生成方式（图片+评论一起 / 先评论 / 只图片） ---------------- */
const GEN_MODES = { both: '图片+评论一起生成', cfirst: '先生成评论，再生成图片', img: '只生成图片' };
const GEN_HINT = { both: '同时请求评论和渲染图片，先出图，评论到了自动放进图片', cfirst: '先生成评论，满意了（可重新生成）再出图', img: '不调用 AI；已存的评论照常显示，没有就不显示评论区' };
const GEN_SHORT = { both: '一起生成', cfirst: '先评论', img: '只图片' };
function genMode() { return GEN_MODES[S().genMode] ? S().genMode : 'both'; }
const TRACE = []; // 测试 / 排查用：记录评论请求与图片渲染的起止时间
function trace(k) { TRACE.push([k, Math.round(performance.now())]); if (TRACE.length > 300) TRACE.shift(); }
function genModeList() {
    return `<div class="sz-gm">${Object.entries(GEN_MODES).map(([k, v]) => `<button type="button" data-pk="gm" data-gm="${k}" class="${genMode() === k ? 'on' : ''}"><i></i><span><b>${v}</b><small>${GEN_HINT[k]}</small></span></button>`).join('')}</div>`;
}
function genBtnText(tplId, mode = genMode()) {
    const t = tplOf(tplId); if (!t.voice || mode === 'img') return `导出「${t.short}」图片`;
    return mode === 'both' ? `「${t.short}」图片+评论一起生成` : `先生成${VOICES[t.voice]}评论，再出图`;
}
async function runGen(ex, tplId, mode = genMode()) {
    if (!ex) return;
    const voice = tplOf(tplId).voice;
    if (!voice || mode === 'img') return exportImage(ex, tplId, { noCm: mode === 'img' && !!voice });
    if (mode === 'cfirst') return commentsFirst(ex, tplId);
    return genTogether(ex, tplId);
}
// 先评论：切到评论区生成，完成后在评论下面出现「生成图片」按钮
function commentsFirst(ex, tplId) {
    if (!sheet || V.cur !== ex.id || V.page !== 'detail') { openDirect(ex.id, 'cfirst', tplId); return; }
    const p = sheet.querySelector('.sz-p-detail');
    V.voice = tplOf(tplId).voice; V.pendingImg = tplId; S().lastVoice = V.voice; save();
    renderDetailBits();
    setTimeout(() => p.querySelector('.sz-cm-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120);
    onDetailAct('gen', p.querySelector('.sz-gen'));
}
// 一起生成：评论请求和图片渲染同时开始，互不阻塞
async function genTogether(ex, tplId) {
    const t = tplOf(tplId); const voice = t.voice; const vn = VOICES[voice];
    const v = imageViewer(`${t.name} · 图片+评论一起生成`);
    const st = el(`<div class="sz-dual"><span data-k="img"><i class="sz-spin"></i>图片生成中…</span><span data-k="cm"><i class="sz-spin"></i>${vn}评论生成中…</span></div>`);
    v.ov.querySelector('.sz-img-box').insertBefore(st, v.ov.querySelector('.sz-img-body'));
    const set = (k, html, cls = '') => { const s = st.querySelector(`[data-k="${k}"]`); if (s) { s.innerHTML = html; s.className = cls; } };
    const name = imgName(ex, tplId);
    let cmDone = false, shown = false;
    const refresh = () => { if (sheet && V.cur === ex.id && V.page === 'detail') { renderComments(); if (!BUSY.has(ex.id + ':' + voice)) renderDetailBits(); } };
    const imgP = (async () => { trace('img:start'); const out = {}; try { const b = await cardToPng(ex, tplId, out); return { b, out }; } finally { trace('img:end'); } })();
    const cmP = (async () => { trace('cm:start'); try { const ok = await generateComments(ex, voice, () => { refresh(); const s = BUSY.get(ex.id + ':' + voice); if (s && !cmDone) set('cm', `<i class="sz-spin"></i>${vn}评论 · ${esc(s)}`); }); if (!ok) throw new Error('评论生成失败'); return ok; } finally { trace('cm:end'); } })();
    imgP.then(({ b }) => { if (cmDone) return; set('img', '✓ 图片已生成', 'ok'); v.show(b, name, { tip: '评论还在生成，完成后会自动放进这张图' }); shown = true; })
        .catch(e => { console.warn('[书摘] 图片失败', e); set('img', '图片生成失败：' + esc(errText(e).slice(0, 40)), 'bad'); });
    const [ri, rc] = await Promise.allSettled([imgP, cmP]);
    cmDone = true;
    let blob = ri.status === 'fulfilled' ? ri.value.b : null, sig = ri.status === 'fulfilled' ? ri.value.out.sig : '';
    if (rc.status === 'fulfilled') {
        const fresh = (CACHE || []).find(x => x.id === ex.id) || ex;
        set('cm', `✓ ${vn}评论 ${commentsOf(fresh, voice).length} 条`, 'ok');
        set('img', '<i class="sz-spin"></i>把评论放进图片…');
        try { const out = {}; blob = await cardToPng(fresh, tplId, out); sig = out.sig; set('img', '✓ 图片已更新（含评论）', 'ok'); }
        catch (e) { set('img', blob ? '✓ 图片（评论没能放进图里）' : '图片生成失败', blob ? 'ok' : 'bad'); }
    } else set('cm', `${vn}评论生成失败（不影响图片）`, 'bad');
    if (!blob) { if (!shown) v.ov.querySelector('.sz-img-body').innerHTML = `<div class="sz-img-wait">图片没能生成${rc.status === 'fulfilled' ? '，评论已存进书摘' : ''}</div>`; return; }
    window.__szLastPng = blob;
    let tip = '长按图片也可以保存 / 分享';
    if (S().keepImgs) { try { await saveImage(ex, tplId, blob, sig); tip = '已存进这条书摘（详情页「已生成图片」可再看）'; renderImages(); } catch (e) { tip = '图片没能存进书摘，可先保存到相册'; } }
    v.show(blob, name, { tip });
}

/* ---------------- 1.3.0：选模板改成横向滑动 ---------------- */
async function pickTemplate(ex, opt = {}) {
    const fixed = opt.mode && GEN_MODES[opt.mode] ? opt.mode : ''; // 1.3.4：固定生成方式时不显示方式选择
    injectCardCss();
    let cur = TPLS.some(t => t.id === S().tpl) ? S().tpl : TPLS[0].id;
    let tc = null, box = null, tuneOn = false;
    const info = (id, i, n) => {
        cur = id; const t = tplOf(cur);
        box.querySelector('.sz-car-cnt').textContent = `${i + 1} / ${n}`;
        box.querySelector('.sz-pick-name').textContent = t.name + (t.voice ? (commentsOf(ex, t.voice).length ? ` · 已有${VOICES[t.voice]}评论` : ` · 可生成${VOICES[t.voice]}评论`) : ' · 不含评论');
        box.querySelector('.sz-gm-box').innerHTML = !t.voice ? '<p class="sz-hint sz-gm-none">这个模板不含评论，直接生成图片。</p>' : fixed ? `<p class="sz-hint sz-gm-none">${esc(GEN_HINT[fixed])}</p>` : genModeList();
        box.querySelector('.sz-pick-ok span').textContent = t.voice ? ({ both: '一起生成', cfirst: '先生成评论', img: '只生成图片' })[fixed || genMode()] : '生成图片';
        if (!(tuneOn && box.querySelector('.sz-pk-tune').dataset.t === cur)) renderPickTune();
    };
    // 1.3.1：给当前居中的模板调颜色 / 字体，预览实时变
    const redrawCur = () => { tc?.redraw(cur); const tb = box.querySelector('.sz-pk-tnbtn'); tb?.classList.toggle('tuned', isCustomized(cur)); };
    const renderPickTune = () => {
        const tb = box.querySelector('.sz-pk-tnbtn'); const tn = box.querySelector('.sz-pk-tune');
        tb.classList.toggle('on', tuneOn); tb.classList.toggle('tuned', isCustomized(cur)); box.classList.toggle('tuning', tuneOn);
        tn.hidden = !tuneOn; if (!tuneOn) { tn.innerHTML = ''; tn.dataset.t = ''; return; }
        const id = cur; tn.dataset.t = id;
        tn.innerHTML = `<div class="sz-tn-head"><b>${esc(tplOf(id).name)} · 颜色 / 字体</b><button type="button" class="sz-tn-reset" data-tn="reset">恢复默认</button></div>${colorRowsHtml(id)}${fontRowsHtml(id)}`;
        bindTplTune(tn, id, redrawCur, () => { renderPickTune(); redrawCur(); });
        tn.querySelector('[data-tn="reset"]').addEventListener('click', () => { const s = S(); if (s.colors) delete s.colors[id]; if (s.tplFonts) delete s.tplFonts[id]; save(); renderPickTune(); redrawCur(); toast('已恢复默认', 'mini'); });
    };
    return pickModal(`
<div class="sz-modal-head"><b>选择图片模板</b><small class="sz-car-cnt"></small></div>
${tplCarHtml()}
<div class="sz-pick-name"></div>
<div class="sz-pk-tnbar"><button type="button" class="sz-tune-btn sz-pk-tnbtn" data-pk="tune">${ICON.palette}<span>调整颜色 / 字体</span></button><button type="button" class="sz-tune-btn sz-mask-btn${maskOn() ? ' tuned' : ''}" data-pk="mask">${ICON_MASK}<span>${esc(maskSummary())}</span></button></div>
<div class="sz-tune sz-pk-tune" hidden></div>
<div class="sz-mask-wrap sz-pk-mask" hidden></div>
<div class="sz-gm-box"></div>
<div class="sz-modal-foot"><button class="sz-btn" data-pk="cancel" type="button">取消</button><button class="sz-btn sz-btn-primary sz-pick-ok" data-pk="ok" type="button">${ICON.img}<span>生成图片</span></button></div>`, {
        mount: b => {
            box = b.querySelector('.sz-pick'); box.classList.add('sz-pick-car');
            tc = bindTplCar(box, { ex: () => ex, cur, onChange: info });
        },
        click: (x, done) => {
            const pk = x.dataset.pk;
            if (pk === 'gm') { S().genMode = x.dataset.gm; save(); info(cur, tc.index(), tc.count()); return; }
            if (pk === 'mask') {
                const w = box.querySelector('.sz-pk-mask'); w.hidden = !w.hidden; x.classList.toggle('on', !w.hidden);
                if (!w.hidden) {
                    w.innerHTML = maskBoxHtml();
                    bindMaskBox(w, () => { const mb = box.querySelector('.sz-mask-btn'); mb.querySelector('span').textContent = maskSummary(); mb.classList.toggle('tuned', maskOn()); tc.redrawAll(); });
                    requestAnimationFrame(() => w.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
                } else w.innerHTML = '';
                return;
            }
            if (pk === 'tune') { tuneOn = !tuneOn; renderPickTune(); requestAnimationFrame(() => { tc.refit(); if (tuneOn) box.querySelector('.sz-pk-tune')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }); return; }
            if (pk === 'cancel') { tc.destroy(); done(null); }
            if (pk === 'ok') { S().tpl = cur; save(); tc.destroy(); done(cur); }
        },
    });
}

/* ---------------- 1.3.3：左右滑动选模板（选图片模板弹窗 + 摘录详情共用） ----------------
   不再用原生横向滚动（部分安卓浏览器 / WebView 里外层 touch-action、嵌套的竖向滚动预览会把横滑吃掉），
   改成 transform 轨道 + 自己处理 touch / 鼠标拖动：横向手势锁定后 preventDefault + stopPropagation，竖向手势照常滚页面。 */
function tplCarHtml() {
    // 1.3.6：去掉分类，全部模板都在一排里滑
    return `<div class="sz-car-wrap">
<div class="sz-car"><div class="sz-car-track">${TPLS.map(t => `<div class="sz-car-sl" data-t="${t.id}"><div class="sz-car-pv"><div class="sz-car-sz"><div class="sz-car-in"></div></div></div><div class="sz-car-nm"><b>${esc(t.short)}</b>${t.voice ? `<small>${VOICES[t.voice]}</small>` : ''}</div></div>`).join('')}</div></div>
<button type="button" class="sz-car-arr l" data-car="prev" aria-label="上一个">‹</button><button type="button" class="sz-car-arr r" data-car="next" aria-label="下一个">›</button>
</div>
<div class="sz-car-dots"></div>`;
}
function bindTplCar(root, o) {
    const vp = root.querySelector('.sz-car'), tr = vp.querySelector('.sz-car-track');
    let cur = TPLS.some(t => t.id === o.cur) ? o.cur : TPLS[0].id, x = 0, drag = null, lastDrag = 0, dead = false;
    const slides = () => [...tr.querySelectorAll('.sz-car-sl')];
    const slOf = id => tr.querySelector(`.sz-car-sl[data-t="${id}"]`);
    const idx = () => slides().findIndex(s => s.dataset.t === cur);
    const fitSlide = sl => {
        const f = sl._fit; if (f) f();
    };
    const drawSlide = sl => {
        if (!sl || sl.dataset.done) return; sl.dataset.done = '1';
        const id = sl.dataset.t, ex = o.ex(); if (!ex) return;
        const pv = sl.querySelector('.sz-car-pv'), sz = sl.querySelector('.sz-car-sz'), inner = sl.querySelector('.sz-car-in');
        inner.innerHTML = renderCard(ex, id); const card = inner.firstElementChild; card.setAttribute('style', cardStyle(id)); applyImgAdj(card, id);
        card.querySelectorAll('img').forEach(i => { i.draggable = false; i.addEventListener('load', () => sl._fit?.()); });
        // 整张模板按原样缩放到完整显示（宽、高都不超出）；1.3.6：不再套灰底框，滑块宽度就是模板本身的宽度，两边露出的就是旁边的模板
        sl._fit = () => {
            const mw = vp.clientWidth * 0.74, ph = pv.clientHeight; if (!mw || !ph) return;
            const ch = card.offsetHeight || 1; const sc = Math.max(0.05, Math.min(mw / CARD_W, ph / ch));
            const w = CARD_W * sc;
            inner.style.transform = `scale(${sc})`; sz.style.width = w.toFixed(1) + 'px'; sz.style.height = (ch * sc).toFixed(1) + 'px'; sl.style.width = w.toFixed(1) + 'px';
        };
        sl._fit();
    };
    const recenter = smooth => { const sl = slOf(cur); if (sl && !drag) setX(posOf(sl), smooth); };
    const posOf = sl => (vp.clientWidth - sl.offsetWidth) / 2 - sl.offsetLeft;
    const setX = (v, anim) => { x = v; tr.classList.toggle('anim', !!anim); tr.style.transform = `translate3d(${v.toFixed(1)}px,0,0)`; };
    const info = silent => {
        const ss = slides(); const i = ss.findIndex(s => s.dataset.t === cur);
        const dots = root.querySelector('.sz-car-dots');
        if (dots) dots.innerHTML = ss.length <= 16 ? ss.map((s, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('') : `<span class="sz-car-bar"><i style="width:${Math.max(6, (i + 1) / ss.length * 100).toFixed(1)}%"></i></span>`;
        tr.querySelectorAll('.sz-car-sl').forEach(s => s.classList.toggle('on', s.dataset.t === cur));
        ss.slice(Math.max(0, i - 3), i + 4).forEach(drawSlide);
        recenter(tr.classList.contains('anim')); // 新画出来的模板宽度变了，重新对准中间
        if (!silent) o.onChange?.(cur, i, ss.length);
    };
    const goTo = (sl, smooth, quiet) => {
        if (typeof sl === 'string') sl = slOf(sl); if (!sl) return;
        setX(posOf(sl), smooth); const changed = sl.dataset.t !== cur; cur = sl.dataset.t;
        if (quiet && !changed) { tr.querySelectorAll('.sz-car-sl').forEach(s => s.classList.toggle('on', s.dataset.t === cur)); return; }
        info();
    };
    const step = d => { const ss = slides(); const i = idx(); goTo(ss[clamp(i + d, 0, ss.length - 1)], true); };
    // ---- 手势 ----
    const dStart = (cx, cy) => { const t = performance.now(); drag = { x0: cx, y0: cy, bx: x, lx: cx, lt: t, v: 0, dir: 0 }; };
    const dMove = (cx, cy, e) => {
        if (!drag) return false; const dx = cx - drag.x0, dy = cy - drag.y0;
        if (!drag.dir) { if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return false; drag.dir = Math.abs(dx) > Math.abs(dy) * 0.9 ? 1 : 2; if (drag.dir === 1) { setX(x, false); vp.classList.add('dragging'); } }
        if (drag.dir !== 1) return false;
        if (e && e.cancelable) e.preventDefault(); e?.stopPropagation();
        const t = performance.now(); const dt = t - drag.lt; if (dt > 0) { drag.v = drag.v * 0.4 + ((cx - drag.lx) / dt) * 0.6; drag.lx = cx; drag.lt = t; }
        const ss = slides(); if (!ss.length) return true;
        const max = posOf(ss[0]), min = posOf(ss[ss.length - 1]); let nx = drag.bx + dx;
        if (nx > max) nx = max + (nx - max) / 3; if (nx < min) nx = min + (nx - min) / 3;
        setX(nx, false); return true;
    };
    const dEnd = e => {
        if (!drag) return; const d = drag; drag = null; vp.classList.remove('dragging'); if (d.dir !== 1) return;
        e?.stopPropagation(); lastDrag = Date.now();
        if (performance.now() - d.lt > 120) d.v = 0;
        const ss = slides(); const i = idx(); if (i < 0) return;
        const moved = x - d.bx; const w = ss[i].offsetWidth || 1;
        // 松手时停在离中间最近的那张（每张宽度不一样）
        let n = 0, best = Infinity; ss.forEach((s, k) => { const dd = Math.abs(posOf(s) - x); if (dd < best) { best = dd; n = k - i; } });
        if (n === 0 && (Math.abs(d.v) > 0.25 || Math.abs(moved) > w * 0.15)) n = (Math.abs(d.v) > 0.25 ? d.v : moved) < 0 ? 1 : -1;
        goTo(ss[clamp(i + n, 0, ss.length - 1)], true);
    };
    vp.addEventListener('touchstart', e => { if (e.touches.length !== 1) { drag = null; return; } e.stopPropagation(); const t = e.touches[0]; dStart(t.clientX, t.clientY); }, { passive: true });
    vp.addEventListener('touchmove', e => { if (!drag) return; if (e.touches.length !== 1) { dEnd(e); return; } const t = e.touches[0]; dMove(t.clientX, t.clientY, e); }, { passive: false });
    vp.addEventListener('touchend', e => { if (drag?.dir === 1) e.stopPropagation(); dEnd(e); }, { passive: true });
    vp.addEventListener('touchcancel', e => dEnd(e), { passive: true });
    const mm = e => dMove(e.clientX, e.clientY, e), mu = e => { window.removeEventListener('pointermove', mm); window.removeEventListener('pointerup', mu); window.removeEventListener('pointercancel', mu); dEnd(e); };
    vp.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        dStart(e.clientX, e.clientY); window.addEventListener('pointermove', mm); window.addEventListener('pointerup', mu); window.addEventListener('pointercancel', mu);
    });
    vp.addEventListener('dragstart', e => e.preventDefault());
    // 拖完松手时不要把它当成“点了旁边那张”
    vp.addEventListener('click', e => { if (Date.now() - lastDrag < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
    root.addEventListener('click', e => {
        const b = e.target.closest('[data-car]'), sl = e.target.closest('.sz-car-sl');
        if (b && root.contains(b)) {
            e.stopPropagation(); const k = b.dataset.car;
            if (k === 'prev' || k === 'next') step(k === 'next' ? 1 : -1);
            return;
        }
        if (sl && vp.contains(sl)) { e.stopPropagation(); if (sl.dataset.t !== cur) goTo(sl, true); }
    });
    root.addEventListener('keydown', e => { if (e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
    const refit = () => { if (dead) return; tr.querySelectorAll('.sz-car-sl[data-done="1"]').forEach(fitSlide); recenter(false); };
    let ro = null; try { ro = new ResizeObserver(() => requestAnimationFrame(refit)); ro.observe(vp); } catch (e) { window.addEventListener('resize', refit); }
    requestAnimationFrame(() => goTo(cur, false)); setTimeout(refit, 60);
    return {
        cur: () => cur, index: idx, count: () => slides().length, refit, goTo: (id, smooth) => goTo(id, smooth),
        // 外部改了模板（比如别处选中）时同步，不触发 onChange
        sync: id => { if (id && id !== cur) { const sl = slOf(id); if (sl) { cur = id; setX(posOf(sl), false); info(true); } } },
        redraw: id => { const sl = slOf(id || cur); if (!sl) return; sl.dataset.done = ''; drawSlide(sl); },
        redrawAll: () => { tr.querySelectorAll('.sz-car-sl').forEach(s => { s.dataset.done = ''; }); const ss = slides(), i = idx(); ss.slice(Math.max(0, i - 3), i + 4).forEach(drawSlide); recenter(false); },
        destroy: () => { dead = true; ro?.disconnect(); },
    };
}

/* ---------------- 1.3.0：TA的回信 ---------------- */
function charCard(name) {
    try { const c = (ctx().characters || []).find(x => x?.name === name); if (!c) return null; const d = c.data || {}; return { desc: c.description || d.description || '', pers: c.personality || d.personality || '', scen: c.scenario || d.scenario || '' }; } catch (e) { return null; }
}
function chatContext(ex, n = 8) {
    try {
        const c = ctx(); if (!Array.isArray(c.chat) || !Number.isFinite(ex.mesId) || String(chatTitle().id) !== String(ex.chatId)) return '';
        return c.chat.slice(Math.max(0, ex.mesId - n + 1), ex.mesId + 1).filter(m => m && !m.is_system && m.mes).map(m => `${m.name || (m.is_user ? userName() : ex.charName)}：${stripCode(m.mes).slice(0, 300)}`).join('\n');
    } catch (e) { return ''; }
}
function buildReplyPrompt(ex) {
    const card = charCard(ex.charName); const hist = chatContext(ex); const u = userName();
    const setting = card ? [card.desc, card.pers && '性格：' + card.pers, card.scen && '场景：' + card.scen].filter(Boolean).join('\n').slice(0, 2400) : '';
    const system = `你现在是角色「${ex.charName}」本人。写一封回信 / 批注。只输出「${ex.charName}」写下的回信正文，不要解释、前言、标题、引号或 JSON。`;
    const user = `回信任务：${setting ? `【角色设定】\n${setting}\n\n` : ''}${hist ? `【最近的对话】\n${hist.slice(-2400)}\n\n` : ''}【被摘录的话】${u} 把「${ex.charName}」说过的这句话抄进了自己的书摘本：
「${ex.text.slice(0, 1200)}」
${ex.note ? `${u} 在旁边写的批注：${ex.note.slice(0, 300)}\n` : ''}
请以「${ex.charName}」本人的口吻、第一人称，给 ${u} 写一段回信（像在书摘旁边批注）：回应 TA 为什么把这句话抄下来${ex.note ? '、回应 TA 的批注' : ''}，可以说说当时说这句话的心情，或补一句当时没说出口的话。语气、用词、称呼都要符合角色性格和你们的关系。60-180 字，可以分 2-3 小段，不要用 markdown。`;
    return { system, user };
}
function replyClean(t) {
    t = String(t || '').trim();
    if (/^\s*(```|[{[])/.test(t)) { const j = looseJson(t); const v = j && typeof j === 'object' ? (j.reply || j.text || j.content || j.self || j.comments?.[0]?.text) : ''; if (v) t = String(v); }
    return t.replace(/^[「“"]+|[」”"]+$/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
const RBUSY = new Map(); // ex.id -> 状态文字
async function genReply(ex, onStatus) {
    if (RBUSY.has(ex.id)) return false;
    RBUSY.set(ex.id, `${ex.charName} 正在写回信…`); onStatus?.();
    try {
        const { system, user } = buildReplyPrompt(ex);
        const t = replyClean(await llm(system, user, s => { RBUSY.set(ex.id, s); onStatus?.(); }));
        if (!t) throw new Error('没有生成内容');
        const fresh = (CACHE || []).find(x => x.id === ex.id) || ex;
        fresh.reply = { text: t.slice(0, 1500), at: Date.now() }; await saveEx(fresh);
        toast(`${ex.charName} 回信了，已存进这条书摘`, 'success'); return true;
    } catch (e) { console.warn('[书摘] 回信失败', e); toast((is429(e) ? '接口太忙（429），稍后再试' : '回信生成失败：' + errText(e).slice(0, 80)), 'error'); return false; }
    finally { RBUSY.delete(ex.id); onStatus?.(); }
}
function replyBlock(ex) {
    return `<div class="szc-rp"><div class="rp-h">${SVG.pen}<b>${esc(ex.charName)} 的回信</b></div><div class="rp-t">${paras(ex.reply.text)}</div><div class="rp-s">—— ${esc(ex.charName)} · ${fmt(ex.reply.at || Date.now(), 'dot')}</div></div>`;
}
function withReply(body, ex, opt) {
    if (opt?.noReply || S().replyExport === false || !ex.reply?.text) return body;
    const i = body.lastIndexOf('</div>'); if (i < 0) return body;
    return body.slice(0, i) + replyBlock(ex) + body.slice(i);
}
function renderReply() {
    const p = sheet?.querySelector('.sz-p-detail'); const ex = curEx(); if (!p || !ex) return;
    const card = p.querySelector('.sz-rp-card'); if (!card) return;
    const busy = RBUSY.get(ex.id);
    card.querySelector('.sz-rp-body').innerHTML = busy ? `<div class="sz-rp-st"><i class="sz-spin"></i>${esc(busy)}</div>`
        : ex.reply?.text ? `<div class="sz-rp-letter"><div class="sz-rp-to">致 ${esc(userName())}：</div>${paras(ex.reply.text)}<div class="sz-rp-sign">—— ${esc(ex.charName)} · ${fmt(ex.reply.at, 'md')}</div></div>`
        : `<p class="sz-hint">让 ${esc(ex.charName)} 读一读你摘下的这句话，用 TA 自己的口吻给你回一封信（参考角色卡和这段聊天）。</p>`;
    const b = card.querySelector('.sz-rp-btn'); b.disabled = !!busy;
    b.querySelector('span').textContent = busy ? '写信中…' : ex.reply?.text ? '重新写一封' : 'TA的回信';
    b.classList.toggle('sz-btn-primary', !ex.reply?.text && !busy);
    const inc = card.querySelector('.sz-rp-inc'); inc.hidden = !ex.reply?.text; inc.querySelector('input').checked = S().replyExport !== false;
}

/* ---------------- 1.3.0：批量导出（长图 / 九宫格） ---------------- */
function blobToImg(b) { return new Promise((res, rej) => { const u = URL.createObjectURL(b); const i = new Image(); i.onload = () => { res(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('图片读取失败')); }; i.src = u; }); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
async function batchPng(list, tplId, layout, onProg) {
    const imgs = [];
    for (let i = 0; i < list.length; i++) { onProg?.(i + 1, list.length); imgs.push(await blobToImg(await cardToPng(list[i], tplId))); }
    const font = '-apple-system,"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';
    const cv = document.createElement('canvas'); const g = cv.getContext('2d');
    const names = [...new Set(list.map(x => x.charName))]; const head = names.length === 1 ? names[0] : `${names.length} 位角色`;
    const span = `${qbDate(Math.min(...list.map(x => x.saidAt || 0)))} — ${qbDate(Math.max(...list.map(x => x.saidAt || 0)))}`;
    if (layout === 'grid') {
        const n = imgs.length, cols = n === 1 ? 1 : (n === 2 || n === 4) ? 2 : 3, rows = Math.ceil(n / cols);
        const W = 1080, P = 36, G = 18, cw = (W - 2 * P - (cols - 1) * G) / cols, ch = Math.round(cw * 4 / 3), FH = 84;
        cv.width = W; cv.height = P * 2 + rows * ch + (rows - 1) * G + FH;
        g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, cv.width, cv.height);
        imgs.forEach((im, i) => {
            const x = P + (i % cols) * (cw + G), y = P + Math.floor(i / cols) * (ch + G);
            g.save(); g.shadowColor = 'rgba(0,0,0,.12)'; g.shadowBlur = 14; g.shadowOffsetY = 4; rrect(g, x, y, cw, ch, 14); g.fillStyle = '#fff'; g.fill(); g.restore();
            g.save(); rrect(g, x, y, cw, ch, 14); g.clip();
            const s = Math.max(Math.min(cw / im.width, ch / im.height), cw / im.width * .62);
            const dw = im.width * s, dh = im.height * s; g.drawImage(im, x + (cw - dw) / 2, y + (dh < ch ? (ch - dh) / 2 : 0), dw, dh); g.restore();
        });
        g.fillStyle = '#9a9287'; g.font = `28px ${font}`; g.textAlign = 'center'; g.fillText(`书摘 · ${head} · ${n} 句 · ${span}`, W / 2, cv.height - P - 18);
    } else {
        const W = 1080, P = 48, G = 40, HH = 170, FH = 110, cw = W - 2 * P;
        const hs = imgs.map(im => Math.round(im.height * cw / im.width));
        const H = HH + hs.reduce((a, h) => a + h, 0) + G * (imgs.length - 1) + FH;
        const k = Math.min(1, 30000 / H, Math.sqrt(120e6 / (W * H)));
        cv.width = Math.round(W * k); cv.height = Math.round(H * k); g.scale(k, k);
        g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, W, H);
        g.textAlign = 'center'; g.fillStyle = '#2b2a28'; g.font = `600 52px ${font}`; g.fillText(head, W / 2, 92);
        g.fillStyle = '#9a9287'; g.font = `28px ${font}`; g.fillText(`书摘 · ${imgs.length} 句 · ${span}`, W / 2, 140);
        let y = HH;
        imgs.forEach((im, i) => {
            g.save(); g.shadowColor = 'rgba(0,0,0,.12)'; g.shadowBlur = 18; g.shadowOffsetY = 5; rrect(g, P, y, cw, hs[i], 18); g.fillStyle = '#fff'; g.fill(); g.restore();
            g.save(); rrect(g, P, y, cw, hs[i], 18); g.clip(); g.drawImage(im, P, y, cw, hs[i]); g.restore();
            y += hs[i] + G;
        });
        g.fillStyle = '#c2b9aa'; g.font = `26px ${font}`; g.fillText('书摘本', W / 2, H - 46);
    }
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('导出失败（图片太大？少选几条再试）')), 'image/png'));
}
async function openBatchExport() {
    const list = filtered().filter(x => V.sel.has(x.id));
    if (!list.length) { toast('先选几条', 'mini'); return; }
    let lay = S().batchLayout === 'grid' ? 'grid' : 'long'; let tpl = TPLS.some(t => t.id === S().tpl) ? S().tpl : 'custom';
    const hint = b => { b.querySelector('.sz-bx-hint').textContent = lay === 'grid' ? `九宫格：最多 9 条拼成一张图${list.length > 9 ? `（已选 ${list.length} 条，只取前 9 条）` : ''}` : `长图：按列表顺序竖着拼成一张${list.length > 30 ? '（最多 30 条）' : ''}`; };
    const r = await pickModal(`
<div class="sz-modal-head"><b>批量导出 · ${list.length} 条</b></div>
<label class="sz-lbl">排版</label>
<div class="sz-seg sz-bx-lay"><button type="button" data-pk="lay" data-l="long" class="${lay === 'long' ? 'on' : ''}">长图</button><button type="button" data-pk="lay" data-l="grid" class="${lay === 'grid' ? 'on' : ''}">九宫格</button></div>
<p class="sz-hint sz-bx-hint"></p>
<label class="sz-lbl">模板 <em>每条都用这个模板</em></label>
<div class="sz-bx-tpls">${TPLS.map(t => `<button type="button" data-pk="bt" data-t="${t.id}" class="${t.id === tpl ? 'on' : ''}">${esc(t.short)}</button>`).join('')}</div>
<div class="sz-modal-foot"><button class="sz-btn" data-pk="cancel" type="button">取消</button><button class="sz-btn sz-btn-primary" data-pk="ok" type="button">${ICON.img}生成</button></div>`, {
        mount: b => { hint(b); const on = b.querySelector('.sz-bx-tpls .on'); on?.scrollIntoView({ block: 'nearest' }); },
        click: (x, done) => {
            const b = x.closest('.sz-pick');
            if (x.dataset.pk === 'lay') { lay = x.dataset.l; b.querySelectorAll('.sz-bx-lay button').forEach(y => y.classList.toggle('on', y === x)); hint(b); }
            if (x.dataset.pk === 'bt') { tpl = x.dataset.t; b.querySelectorAll('.sz-bx-tpls button').forEach(y => y.classList.toggle('on', y === x)); }
            if (x.dataset.pk === 'cancel') done(null);
            if (x.dataset.pk === 'ok') { S().batchLayout = lay; save(); done({ lay, tpl }); }
        },
    });
    if (!r) return;
    const pick = list.slice(0, r.lay === 'grid' ? 9 : 30);
    const v = imageViewer(`批量导出 · ${r.lay === 'grid' ? '九宫格' : '长图'} · ${pick.length} 条`);
    try {
        const blob = await batchPng(pick, r.tpl, r.lay, (i, n) => { const w = v.ov.querySelector('.sz-img-wait'); if (w) w.innerHTML = `<i class="sz-spin"></i>正在生成第 ${i} / ${n} 张…`; });
        window.__szLastBatch = blob;
        v.show(blob, `书摘_${r.lay === 'grid' ? '九宫格' : '长图'}_${pick.length}条_${fmt(Date.now(), 'dot').replace(/\./g, '')}.png`, { tip: '长按图片也可以保存 / 分享（批量图不存进单条书摘）' });
    } catch (e) { console.warn('[书摘] 批量导出失败', e); v.close(); toast('导出失败：' + errText(e).slice(0, 80), 'error'); }
}

/* ---------------- 1.3.0：文件夹内页跟随书架风格 ---------------- */
const IN_VIEW = ['ios', 'wood', 'archive']; // 这几种风格在文件夹里也能切换网格 / 列表
function inStyle() { return SHELF_STYLES[S().shelfStyle] ? S().shelfStyle : 'ios'; }
function snip(t, n) { return cut(String(t || '').replace(/\s*\n+\s*/g, ' '), n); }
const TILE_BG = [['#f6e7d8', '#7a5a3c'], ['#e3ecf5', '#3d5a7a'], ['#efe3ef', '#6e4a6e'], ['#e4f1e8', '#3f6b4f'], ['#f5eedc', '#76663a'], ['#e9e6f5', '#55508a'], ['#f4e3e3', '#7d4848'], ['#e2f0f0', '#3b6a6a']];
function tileStyle(x) { const c = TILE_BG[hash(x.id) % TILE_BG.length]; return `background:${c[0]};color:${c[1]}`; }
function exBadges(x) {
    const nC = Object.values(x.comments || {}).reduce((a, v) => a + (v?.list?.length || 0), 0);
    return `${nC ? `<span class="sz-ccount">${ICON.chat}${nC}</span>` : ''}${x.images?.length ? `<span class="sz-ccount">${ICON.img}${x.images.length}</span>` : ''}${x.reply?.text ? `<span class="sz-ccount sz-rp-mk">${ICON.mail}</span>` : ''}`;
}
function renderInner(box, list) {
    const st = inStyle(); const grid = S().shelfView !== 'list';
    const chk = `<span class="sz-check">${ICON.check}</span>`;
    const fav = x => `<button class="sz-fav${x.fav ? ' on' : ''}" data-act="fav" aria-label="收藏">${x.fav ? ICON.starF : ICON.star}</button>`;
    const pk = x => V.sel.has(x.id) ? ' picked' : '';
    const len = x => Array.from(String(x.text).replace(/\s/g, '')).length;
    const seq = (x, i) => (S().sort === 'old' ? i + 1 : list.length - i);
    let html = '';
    if (st === 'ios') {
        html = list.map(x => {
            const ic = `<span class="sz-fi"><i>${esc(snip(x.text, 60))}</i><em>TXT</em></span>`;
            const sub = `${fmt(x.saidAt, 'full').slice(0, 16).replace(/-/g, '/')}`;
            return grid
                ? `<article class="sz-item sz-it-ios g${pk(x)}" data-id="${x.id}">${chk}${ic}<b class="sz-fi-nm">${esc(snip(x.text, 22))}</b><small>${sub.slice(0, 10)}</small><small>${len(x)} 字</small><span class="sz-fi-b">${x.fav ? '<i class="sz-tagdot"></i>' : ''}${x.reply?.text ? ICON.mail : ''}</span></article>`
                : `<article class="sz-item sz-it-ios r${pk(x)}" data-id="${x.id}">${chk}${ic}<span class="sz-fi-main"><b>${esc(snip(x.text, 40))}</b><small>${sub} · ${len(x)} 字${x.note ? ' · 有批注' : ''}</small><span class="sz-item-meta">${exBadges(x)}</span></span>${fav(x)}</article>`;
        }).join('');
        html = `<div class="sz-fi-bar"><span>${list.length} 项</span><span>按${S().sort === 'old' ? '日期（最早）' : '日期'}排序</span></div><div class="${grid ? 'sz-fi-grid' : 'sz-fi-rows'}">${html}</div>`;
    } else if (st === 'album') {
        const favN = list.filter(x => x.fav).length;
        html = `<div class="sz-pa-sub">${list.length} 张照片${favN ? ` · ${favN} 个个人收藏` : ''}</div><div class="sz-pa-grid">${list.map(x => `<article class="sz-item sz-it-album${pk(x)}" data-id="${x.id}"><span class="sz-pa-t" style="${tileStyle(x)}"><i>${esc(snip(x.text, 46))}</i></span>${x.images?.length ? `<span class="sz-pa-img" data-thumb="${x.images[0].id}"></span>` : ''}${x.fav ? `<span class="sz-pa-heart">${ICON.heartF}</span>` : ''}${x.reply?.text ? `<span class="sz-pa-rp">${ICON.mail}</span>` : ''}${chk}</article>`).join('')}</div>`;
    } else if (st === 'wood') {
        const page = (x, i, side) => `<article class="sz-item sz-it-wood ${side}${pk(x)}" data-id="${x.id}">${chk}<div class="sz-pg-h">${esc(x.chapter || chapLabel(x) || bookTitle(x))}</div><div class="sz-pg-t">${esc(String(x.text).replace(/\n{2,}/g, '\n'))}</div>${x.note ? `<div class="sz-pg-n">${esc(x.note)}</div>` : ''}<div class="sz-pg-m"><span>${fmt(x.saidAt, 'md')}</span>${exBadges(x)}<span class="sz-grow"></span>${fav(x)}</div><span class="sz-pg-no">${seq(x, i)}</span></article>`;
        if (grid) { const rows = []; for (let i = 0; i < list.length; i += 2) rows.push(`<div class="sz-wd-book">${page(list[i], i, 'l')}${list[i + 1] ? page(list[i + 1], i + 1, 'r') : '<div class="sz-it-wood r blank"></div>'}</div>`); html = rows.join(''); }
        else html = list.map((x, i) => `<div class="sz-wd-book one">${page(x, i, 'r')}</div>`).join('');
        html = `<div class="sz-wd-desk">${html}</div>`;
    } else if (st === 'archive') {
        html = `<div class="sz-ax ${grid ? 'g' : 'l'}">${list.map((x, i) => `<article class="sz-item sz-it-archive${pk(x)}" data-id="${x.id}">${chk}<span class="sz-ax-tab">No.${pad(seq(x, i))} · ${fmt(x.saidAt, 'dot')}</span><div class="sz-ax-folder"><div class="sz-ax-sheet"><div class="sz-ax-hd"><b>档 案</b><span>${esc(x.charName)}</span></div><div class="sz-ax-t">${esc(String(x.text).replace(/\n{2,}/g, '\n'))}</div>${x.note ? `<div class="sz-ax-n">备注：${esc(x.note)}</div>` : ''}<div class="sz-ax-m">${esc(x.chapter || chapLabel(x) || '')}${exBadges(x)}<span class="sz-grow"></span>${fav(x)}</div></div><i class="sz-ax-clip"></i><span class="sz-ax-stamp${x.fav ? ' fav' : ''}">${x.fav ? '重点' : '已归档'}</span></div></article>`).join('')}</div>`;
    } else if (st === 'record') {
        const dur = x => { const s = 60 + len(x) * 3; return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
        const av = folderAvatar(list); const yrs = [...new Set(list.map(x => new Date(x.saidAt).getFullYear()))].join(' / ');
        const per = Math.max(4, Math.ceil(list.length / 2));
        html = `<div class="sz-rs"><div class="sz-rs-head"><span class="sz-rs-disc"><span class="sz-rs-lab" ${av ? `style="background-image:url('${esc(av)}')"` : ''}></span><i></i></span><div class="sz-rs-ti"><b>${esc(V.folder === '*' ? '全部' : V.folder)}</b><small>${list.length} TRACKS · ${yrs}</small><em>STEREO · 33⅓ RPM</em></div></div>
${list.map((x, i) => `${i % per === 0 ? `<div class="sz-rs-side">SIDE ${String.fromCharCode(65 + Math.floor(i / per))}</div>` : ''}<article class="sz-item sz-it-record${pk(x)}" data-id="${x.id}">${chk}<span class="sz-rs-n">${String.fromCharCode(65 + Math.floor(i / per))}${i % per + 1}</span><div class="sz-rs-t"><b>${esc(snip(x.text, 80))}</b><small>${esc(x.charName)} · ${fmt(x.saidAt, 'md')}${x.note ? ' · ' + esc(snip(x.note, 20)) : ''}</small><span class="sz-item-meta">${exBadges(x)}</span></div><span class="sz-rs-d">${dur(x)}</span>${fav(x)}</article>`).join('')}
<div class="sz-rs-foot">℗ ${new Date().getFullYear()} 书摘唱片 · ALL RIGHTS RESERVED</div></div>`;
    } else if (st === 'polaroid') {
        const pins = ['#e05d5d', '#f2b84b', '#5d9be0', '#62b37c', '#b77fd6'];
        html = `<div class="sz-cork">${list.map(x => `<article class="sz-item sz-it-polaroid${pk(x)}" data-id="${x.id}" style="--r:${((hash(x.id) % 9) - 4) * .9}deg">${chk}<i class="sz-cork-pin" style="background:${pins[hash(x.id + 'p') % pins.length]}"></i><span class="sz-cork-ph" style="${tileStyle(x)}"><i>${esc(snip(x.text, 54))}</i>${x.images?.length ? `<span class="sz-pa-img" data-thumb="${x.images[0].id}"></span>` : ''}</span><b class="sz-cork-cap">${esc(snip(x.note || x.charName, 12))}</b><small class="sz-cork-d">${fmt(x.saidAt, 'dot')}${x.reply?.text ? ' ✉' : ''}</small>${fav(x)}</article>`).join('')}</div>`;
    } else if (st === 'campus') {
        html = `<div class="sz-cps">${list.map((x, i) => `<article class="sz-item sz-it-campus${pk(x)}" data-id="${x.id}">${chk}<i class="sz-cps-clip"></i><div class="sz-cps-hd"><span>书摘借阅卡</span><em>No.${String(hash(x.id) % 100000).padStart(5, '0')}</em></div><div class="sz-cps-mid"><span class="sz-cps-ph">${avatarInner(avCropOf(x) || x.charPhoto || x.charAvatar, x.charName)}</span><div class="sz-cps-rows"><span><em>摘录</em><p>${esc(String(x.text).replace(/\n{2,}/g, '\n'))}</p></span><span><em>出自</em><i>${esc(x.charName)} · ${esc(x.chapter || chapLabel(x) || bookTitle(x))}</i></span><span><em>日期</em><i>${fmt(x.saidAt, 'dot')}</i></span></div></div><div class="sz-cps-ft">${barcode(x.id, 30)}<span class="sz-item-meta">${exBadges(x)}</span><span class="sz-grow"></span>${fav(x)}</div>${x.fav ? '<span class="sz-cps-stamp">珍藏</span>' : ''}</article>`).join('')}</div>`;
    }
    box.innerHTML = `<div class="sz-in sz-in-${st}${grid ? ' grid' : ' list'}">${html}</div>`;
    fillThumbs(box);
}
const THUMBS = new Map(); // 图片 id -> objectURL
async function fillThumbs(box) {
    for (const t of box.querySelectorAll('[data-thumb]')) {
        const id = t.dataset.thumb; let u = THUMBS.get(id);
        if (!u) { let rec = null; try { rec = await IMG.get(id); } catch (e) { /* */ } if (!rec?.blob) continue; u = URL.createObjectURL(rec.blob); THUMBS.set(id, u); }
        t.style.backgroundImage = `url("${u}")`; t.classList.add('on');
    }
}
// iOS 相册风格：点开是全屏照片查看器，左右滑动
function openPhotoViewer(id) {
    injectCardCss();
    const list = filtered(); let idx = Math.max(0, list.findIndex(x => x.id === id));
    const ov = el(`<div class="sz-root sz-pv-ov">
<div class="sz-pv-top"><button type="button" data-pv="close" class="sz-pv-back">${ICON.back}<span>${esc(V.folder === '*' ? '全部' : V.folder)}</span></button><div class="sz-pv-tt"><b></b><small></small></div><span class="sz-pv-cnt"></span></div>
<div class="sz-pv-track">${list.map(x => `<div class="sz-pv-sl" data-id="${x.id}"><div class="sz-pv-sc"><div class="sz-pv-sz"><div class="sz-pv-in"></div></div></div></div>`).join('')}</div>
<div class="sz-pv-bar"><button type="button" data-pv="share" aria-label="导出">${ICON.share}</button><button type="button" data-pv="fav" aria-label="收藏"></button><button type="button" data-pv="reply" aria-label="TA的回信">${ICON.mail}</button><button type="button" data-pv="info" aria-label="详情"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r=".7" fill="currentColor"/></svg></button></div>
</div>`);
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    const tr = ov.querySelector('.sz-pv-track');
    const draw = i => {
        const sl = tr.children[i]; if (!sl || sl.dataset.done) return; sl.dataset.done = '1';
        const x = list[i], tpl = S().tpl, sc = sl.querySelector('.sz-pv-sc'), sz = sl.querySelector('.sz-pv-sz'), inner = sl.querySelector('.sz-pv-in');
        inner.innerHTML = renderCard(x, tpl); const card = inner.firstElementChild; card.setAttribute('style', cardStyle(tpl)); applyImgAdj(card, tpl);
        const fit = () => { const k = Math.min(1.25, (sc.clientWidth - 24) / CARD_W); inner.style.transform = `scale(${k})`; sz.style.height = Math.ceil(card.offsetHeight * k) + 'px'; sz.style.width = Math.ceil(CARD_W * k) + 'px'; };
        fit(); card.querySelectorAll('img').forEach(im => im.addEventListener('load', fit));
    };
    const upd = () => {
        const x = list[idx]; if (!x) return;
        ov.querySelector('.sz-pv-tt b').textContent = fmt(x.saidAt, 'cn'); ov.querySelector('.sz-pv-tt small').textContent = fmt(x.saidAt, 'full').slice(11, 16);
        ov.querySelector('.sz-pv-cnt').textContent = `${idx + 1} / ${list.length}`;
        ov.querySelector('[data-pv="fav"]').innerHTML = x.fav ? ICON.heartF : ICON.heart; ov.querySelector('[data-pv="fav"]').classList.toggle('on', !!x.fav);
        [idx - 1, idx, idx + 1].forEach(draw);
    };
    setTimeout(() => { tr.scrollLeft = idx * tr.clientWidth; upd(); }, 30);
    let raf = 0; tr.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const i = Math.round(tr.scrollLeft / (tr.clientWidth || 1)); if (i !== idx) { idx = clamp(i, 0, list.length - 1); upd(); } }); }, { passive: true });
    const close = () => { ov.classList.remove('open'); setTimeout(() => ov.remove(), 220); };
    ov.addEventListener('click', async e => {
        const b = e.target.closest('[data-pv]'); const x = list[idx];
        if (!b) { if (e.target.closest('.sz-pv-sc')) ov.classList.toggle('bare'); return; }
        const a = b.dataset.pv;
        if (a === 'close') close();
        if (a === 'fav') { x.fav = !x.fav; await saveEx(x); upd(); }
        if (a === 'share') runGen(x, S().tpl, 'img');
        if (a === 'info' || a === 'reply') { close(); openDetail(x.id); if (a === 'reply') setTimeout(() => sheet.querySelector('.sz-p-detail .sz-rp-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 380); }
    });
}

/* ---------------- 1.3.0：深色模式 ---------------- */
const THEMES = { auto: '跟随系统', light: '浅色', dark: '深色' };
function isDark() { const t = S().theme || 'auto'; try { return t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { return t === 'dark'; } }
function applyTheme() { document.body.classList.toggle('sz-dark', isDark()); }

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
    <div class="sz-sec-title">外观</div>
    <div class="sz-row sz-row-col"><span class="sz-row-l">深色模式</span><div class="sz-seg sz-theme">${Object.entries(THEMES).map(([k, v]) => `<button data-theme="${k}" class="${(s.theme || 'auto') === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
  </section>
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
    <div class="sz-sec-title">名字打码 <small class="sz-sec-sub">导出图片时也能改，会一直记住</small></div>
    <div class="sz-set-mask"></div>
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
    <div class="sz-sec-title">备份与恢复</div>
    <div class="sz-btn-row">
      <button class="sz-btn" data-act="export">${ICON.down}导出备份</button>
      <button class="sz-btn" data-act="import">${ICON.up}导入备份</button>
    </div>
    <input type="file" class="sz-import-file" accept=".json,application/json" hidden>
    <p class="sz-hint">导出一个 JSON 文件，包含全部摘录、收藏、评论、TA的回信、批注、头像截取，以及每个模板的颜色 / 字体 / 图片调整和其他设置（不含已生成的图片）。导入时可选合并或覆盖。</p>
    <button class="sz-btn sz-btn-danger sz-wide" data-act="wipe">${ICON.trash}清空书摘本</button>
  </section>
  <section class="sz-card sz-cl-entry-card">
    <button class="sz-cl-entry" data-act="changelog" type="button"><span class="sz-row-l">更新记录</span><span class="sz-cl-entry-r"><em>v${VERSION}</em>${ICON.back}</span></button>
  </section>
  <p class="sz-ver">书摘 v${VERSION}</p>
</div>`;
    p.querySelectorAll('[data-k]').forEach(i => i.addEventListener('change', () => { S()[i.dataset.k] = i.checked; save(); if (i.dataset.k === 'selBtn') { szDecoCss(); if (!i.checked) hideSelBtn(); } }));
    p.querySelector('.sz-chapfmt').addEventListener('change', e => { s.chapFmt = e.target.value.trim(); save(); });
    { const mw = p.querySelector('.sz-set-mask'); mw.innerHTML = maskBoxHtml(); bindMaskBox(mw); }
    IMG.meta().then(m => { const n = m.length, mb = m.reduce((a, x) => a + x.size, 0) / 1048576; const st = p.querySelector('.sz-imgstat'); if (st) st.textContent = n ? `共 ${n} 张 · ${mb.toFixed(mb < 10 ? 1 : 0)} MB` : '还没有图片'; }).catch(() => { const st = p.querySelector('.sz-imgstat'); if (st) st.textContent = '读取失败'; });
    p.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { s.count = clamp(s.count + Number(b.dataset.st), 3, 15); save(); p.querySelector('.sz-count-v').textContent = s.count; }));
    p.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => { s.theme = b.dataset.theme; save(); applyTheme(); p.querySelectorAll('[data-theme]').forEach(x => x.classList.toggle('on', x === b)); }));
    p.querySelectorAll('[data-int]').forEach(b => b.addEventListener('click', () => { s.intensity = b.dataset.int; save(); p.querySelectorAll('[data-int]').forEach(x => x.classList.toggle('on', x === b)); }));
    const f = p.querySelector('.sz-import-file');
    f.addEventListener('change', async () => { const file = f.files?.[0]; f.value = ''; if (file) await importBackup(file); });
}
/* 1.3.1：备份与恢复 —— 一个 JSON 带走全部数据（图片除外） */
const BK_FORMAT = 2;
const BK_SKIP = new Set(['lastSeenVersion']);               // 不随备份走的设置
const BK_MAPS = ['colors', 'tplFonts', 'imgAdj', 'avCrop', 'custom']; // 合并时按键合并的设置
function bkSettings() { const s = S(); const o = {}; for (const k of Object.keys(s)) if (!BK_SKIP.has(k) && typeof s[k] !== 'function') o[k] = s[k]; return JSON.parse(JSON.stringify(o)); }
function bkTplCount(st) { const ids = new Set(); for (const k of ['colors', 'tplFonts', 'imgAdj']) for (const [id, v] of Object.entries(st?.[k] || {})) if (v && typeof v === 'object' && Object.keys(v).length) ids.add(id); if (st?.custom && Object.keys(st.custom).length) ids.add('custom'); return ids.size; }
function bkCounts(list, st) {
    return {
        excerpts: list.length, folders: new Set(list.map(groupKey)).size, fav: list.filter(x => x.fav).length,
        comments: list.reduce((a, x) => a + Object.values(x.comments || {}).filter(v => v && (Array.isArray(v) ? v.length : Object.keys(v).length)).length, 0),
        replies: list.filter(x => x.reply?.text).length, notes: list.filter(x => String(x.note || '').trim()).length, tpls: bkTplCount(st),
    };
}
function bkCountLines(c) {
    return [`摘录 ${c.excerpts} 条`, `角色文件夹 ${c.folders} 个`, `收藏 ${c.fav} 条`, `评论 ${c.comments} 组`, `TA的回信 ${c.replies} 封`, `批注 ${c.notes} 条`, `模板自定义 ${c.tpls} 个`];
}
async function exportBackup() {
    const all = await loadAll(); const settings = bkSettings();
    if (!all.length && !bkTplCount(settings)) { toast('书摘本是空的', 'mini'); return; }
    const kv = {}; try { const bg = await KV.get('custBg'); if (typeof bg === 'string' && bg) kv.custBg = bg; } catch (e) { /* */ }
    const counts = bkCounts(all, settings);
    const data = { app: 'shuzhai', format: BK_FORMAT, version: VERSION, exportedAt: Date.now(), counts, excerpts: all.map(x => ({ ...x, images: [] })), settings, kv };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const name = `书摘备份_${fmt(Date.now(), 'dot').replace(/\./g, '')}_${all.length}条.json`;
    downloadBlob(blob, name); toast(`已导出 ${all.length} 条摘录和全部设置：${name}`, 'mini');
}
function bkCleanEx(x) {
    return { comments: {}, tags: [], fav: false, note: '', charAvatar: '', ...x, comments: x.comments && typeof x.comments === 'object' && !Array.isArray(x.comments) ? x.comments : {}, fav: !!x.fav, images: [], id: String(x.id || uid()), charName: x.charName || '角色', saidAt: Number(x.saidAt) || Number(x.savedAt) || Date.now(), savedAt: Number(x.savedAt) || Date.now() };
}
function bkCleanSettings(st) {
    if (!st || typeof st !== 'object' || Array.isArray(st)) return null;
    const o = JSON.parse(JSON.stringify(st)); BK_SKIP.forEach(k => delete o[k]);
    for (const k of BK_MAPS) if (o[k] != null && (typeof o[k] !== 'object' || Array.isArray(o[k]))) delete o[k];
    if (o.colors) for (const id of Object.keys(o.colors)) { const c = o.colors[id]; if (!c || typeof c !== 'object') { delete o.colors[id]; continue; } for (const k of Object.keys(c)) { const v = hex6(c[k]); if (v) c[k] = v; else delete c[k]; } }
    if (o.tplFonts) for (const id of Object.keys(o.tplFonts)) { const f = o.tplFonts[id]; if (!f || typeof f !== 'object') { delete o.tplFonts[id]; continue; } const n = {}; if (f.f && TPL_FONTS[f.f]) n.f = f.f; if (+f.k && +f.k !== 1) n.k = clamp(+f.k, TF_K[0], TF_K[1]); if (Object.keys(n).length) o.tplFonts[id] = n; else delete o.tplFonts[id]; }
    return o;
}
// 检查文件：返回 { excerpts, settings, kv, exportedAt, version }，不对就抛错
function bkParse(j) {
    if (Array.isArray(j)) j = { excerpts: j };
    if (!j || typeof j !== 'object') throw new Error('不是书摘备份文件');
    if (j.app && j.app !== 'shuzhai') throw new Error('这是别的插件的备份文件');
    if (!Array.isArray(j.excerpts)) throw new Error('不是书摘备份文件（缺少摘录列表）');
    const excerpts = j.excerpts.filter(x => x && typeof x === 'object' && typeof x.text === 'string' && x.text.trim()).map(bkCleanEx);
    if (j.excerpts.length && !excerpts.length) throw new Error('备份里没有有效的摘录');
    const seen = new Set(); const uniq = excerpts.filter(x => !seen.has(x.id) && seen.add(x.id));
    const settings = bkCleanSettings(j.settings);
    const kv = j.kv && typeof j.kv === 'object' ? { custBg: typeof j.kv.custBg === 'string' && j.kv.custBg.startsWith('data:image/') ? j.kv.custBg : '' } : null;
    if (!uniq.length && !settings) throw new Error('备份文件是空的');
    return { excerpts: uniq, settings, kv, exportedAt: Number(j.exportedAt) || 0, version: String(j.version || '') };
}
function bkNewer(a, b) { if (!a?.text) return b || a; if (!b?.text) return a; return (Number(b.at) || 0) >= (Number(a.at) || 0) ? b : a; }
async function bkApply(bk, mode) {
    await loadAll();
    const cur = new Map((CACHE || []).map(x => [x.id, x]));
    let added = 0, updated = 0, removed = 0;
    const s = S();
    if (mode === 'over') {
        const keep = new Set(bk.excerpts.map(x => x.id));
        const drop = (CACHE || []).filter(x => !keep.has(x.id));
        if (drop.length) { await DB.del(drop.map(x => x.id)); const imgs = drop.flatMap(x => (x.images || []).map(m => m.id)); if (imgs.length) await IMG.del(imgs).catch(() => 0); removed = drop.length; }
        const out = bk.excerpts.map(x => { const old = cur.get(x.id); if (old) updated++; else added++; return { ...x, images: old?.images || [] }; });
        await DB.putMany(out);
        if (bk.settings) { for (const k of Object.keys(s)) if (!BK_SKIP.has(k)) delete s[k]; Object.assign(s, bk.settings); }
        if (bk.kv) { CUST_BG = bk.kv.custBg || ''; await KV.set('custBg', CUST_BG || null).catch(() => 0); }
    } else {
        const out = bk.excerpts.map(x => {
            const old = cur.get(x.id); if (!old) { added++; return x; }
            updated++;
            return { ...old, ...x, comments: { ...(old.comments || {}), ...(x.comments || {}) }, fav: !!(old.fav || x.fav), note: String(x.note || '').trim() ? x.note : (old.note || ''), reply: bkNewer(old.reply, x.reply), images: old.images || [] };
        });
        await DB.putMany(out);
        if (bk.settings) for (const k of BK_MAPS) if (bk.settings[k]) { const base = s[k] && typeof s[k] === 'object' ? s[k] : {}; s[k] = { ...base, ...bk.settings[k] }; }
        if (bk.kv?.custBg && !CUST_BG) { CUST_BG = bk.kv.custBg; await KV.set('custBg', CUST_BG).catch(() => 0); }
    }
    S(); save(); applyTheme();
    await loadAll();
    return { added, updated, removed };
}
async function importBackup(file) {
    let bk;
    try {
        if (file.size > 200 * 1048576) throw new Error('文件太大');
        let j; try { j = JSON.parse(await file.text()); } catch (e) { throw new Error('文件不是有效的 JSON'); }
        bk = bkParse(j);
    } catch (e) { toast('导入失败：' + errText(e), 'error'); return; }
    const c = bkCounts(bk.excerpts, bk.settings);
    let mode = 'merge';
    const go = await pickModal(`
<div class="sz-modal-head"><b>导入备份</b></div>
<div class="sz-bk-info"><b>${esc(file.name || '备份文件')}</b><small>${bk.exportedAt ? `导出于 ${esc(fmt(bk.exportedAt, 'dot'))}` : '旧版备份'}${bk.version ? ` · v${esc(bk.version)}` : ''}</small><p>${bkCountLines(c).map(esc).join(' · ')}${bk.settings ? '' : ' · 不含设置'}</p></div>
<div class="sz-gm sz-bk-mode">
  <button type="button" data-pk="mode" data-m="merge" class="on"><i></i><span><b>合并</b><small>保留现在的摘录，补进备份里的；同一条摘录的评论、回信合在一起，模板颜色 / 字体按备份更新</small></span></button>
  <button type="button" data-pk="mode" data-m="over"><i></i><span><b>覆盖</b><small>清掉现在的 ${CACHE?.length || 0} 条摘录${bk.settings ? '和全部设置' : ''}，完全换成备份里的内容</small></span></button>
</div>
<div class="sz-modal-foot"><button class="sz-btn" data-pk="cancel" type="button">取消</button><button class="sz-btn sz-btn-primary" data-pk="ok" type="button">${ICON.up}<span>导入</span></button></div>`, {
        click: (x, done) => {
            if (x.dataset.pk === 'mode') { mode = x.dataset.m; x.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === x)); }
            if (x.dataset.pk === 'cancel') done(false);
            if (x.dataset.pk === 'ok') done(true);
        },
    });
    if (!go) return;
    if (mode === 'over' && !await askConfirm(`覆盖会删除现在的 ${CACHE?.length || 0} 条摘录${bk.settings ? '和全部设置（含模板颜色 / 字体）' : ''}，换成备份里的 ${c.excerpts} 条。确定覆盖？`, '覆盖')) return;
    let r;
    try { r = await bkApply(bk, mode); } catch (e) { toast('导入失败：' + errText(e), 'error'); return; }
    renderList(); renderSettings(); renderPanel();
    const now = bkCounts(CACHE || [], bkSettings());
    await pickModal(`
<div class="sz-modal-head"><b>导入完成</b></div>
<div class="sz-bk-res">
  <p>${mode === 'over' ? '已覆盖' : '已合并'}：新增 ${r.added} 条，更新 ${r.updated} 条${r.removed ? `，删除 ${r.removed} 条` : ''}</p>
  <div class="sz-bk-grid">${bkCountLines(now).map(t => { const m = t.match(/^(.*?) (\d+) (.*)$/); return `<span><b>${m ? m[2] : ''}</b><small>${esc(m ? m[1] + '（' + m[3] + '）' : t)}</small></span>`; }).join('')}</div>
  <p class="sz-hint">上面是导入后书摘本里的总数。语录本按摘录自动生成；导出过的图片不在备份里。</p>
</div>
<div class="sz-modal-foot"><button class="sz-btn sz-btn-primary sz-wide" data-pk="ok" type="button">好</button></div>`, { click: (x, done) => { if (x.dataset.pk === 'ok') done(true); } });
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

/* ---------------- 1.3.2：更新记录页 / 更新弹窗 ---------------- */
function clItems(e) { return `<ul class="sz-cl-items">${e.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; }
function renderChangelog() {
    const p = sheet.querySelector('.sz-p-changelog'); const [cur, ...old] = CHANGELOG;
    p.innerHTML = `
<header class="sz-head">
  <button class="sz-icon-btn" data-act="clback" aria-label="返回">${ICON.back}</button>
  <div class="sz-title sz-title-c"><b>更新记录</b></div><span class="sz-head-pad"></span>
</header>
<div class="sz-body sz-cl-body">
  <section class="sz-cl-cur">
    <div class="sz-cl-vh"><b>v${esc(cur.v)}</b><span class="sz-cl-tag">当前版本</span><small>${esc(cur.d)}</small></div>
    ${clItems(cur)}
  </section>
  <div class="sz-cl-sec">以前的版本</div>
  ${old.map(e => `<section class="sz-cl-old">
    <button class="sz-cl-oh" type="button" aria-expanded="false"><b>v${esc(e.v)}</b><small>${esc(e.d)}${e.note ? ' · ' + esc(e.note) : ''}</small><span class="sz-cl-n">${e.items.length} 项</span><i class="sz-cl-chev">${ICON.back}</i></button>
    <div class="sz-cl-ob"><div>${clItems(e)}</div></div>
  </section>`).join('')}
  <div class="sz-foot-space"></div>
</div>`;
    p.querySelectorAll('.sz-cl-oh').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); const sec = b.parentElement; const on = !sec.classList.contains('open'); sec.classList.toggle('open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); }));
}
/* 从书摘本任意页（或更新弹窗）打开，返回回到来处；书摘本本来没打开则返回时关闭 */
function openChangelog() {
    const wasOpen = !!sheet && sheet.classList.contains('open');
    if (!wasOpen) openBook();
    V.clFrom = wasOpen ? (V.page === 'changelog' ? (V.clFrom || 'list') : V.page) : '_close';
    renderChangelog();
    sheet.querySelector('.sz-pages').dataset.from = V.clFrom;
    go('changelog');
    sheet.querySelector('.sz-p-changelog .sz-body').scrollTop = 0;
}
function closeChangelog() {
    const from = V.clFrom || 'list';
    if (from === '_close') { closeBook(); setTimeout(() => { if (V.page === 'changelog') go('list'); }, 340); return; }
    go(from);
}
function showChangelog() {
    const s = S(); if (s.lastSeenVersion === VERSION) return;
    const cur = CHANGELOG.find(e => e.v === VERSION) || CHANGELOG[0];
    const box = el(`
<div class="sz-root sz-modal-ov sz-cl-ov">
  <div class="sz-modal sz-cl">
    <div class="sz-cl-badge">v${esc(cur.v)} · ${esc(cur.d)}</div>
    <h3>书摘 · 本次更新</h3>
    ${clItems(cur)}
    <div class="sz-cl-btns">
      <button class="sz-btn sz-btn-primary sz-wide" data-cl="ok" type="button">知道了</button>
      <button class="sz-btn sz-wide" data-cl="all" type="button">查看全部更新记录</button>
    </div>
  </div>
</div>`);
    const close = () => { box.classList.remove('open'); setTimeout(() => box.remove(), 220); s.lastSeenVersion = VERSION; save(); };
    box.querySelector('[data-cl="ok"]').addEventListener('click', close);
    box.querySelector('[data-cl="all"]').addEventListener('click', () => { close(); openChangelog(); });
    box.addEventListener('click', e => { if (e.target === box) close(); });
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('open'));
}

/* ---------------- 启动 ---------------- */
function init() {
    S();
    injectCardCss();
    applyTheme();
    try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) { /* */ }
    loadAll().then(renderPanel).catch(e => console.warn('[书摘] IndexedDB 不可用', e));
    KV.get('custBg').then(v => { if (typeof v === 'string') CUST_BG = v; }).catch(() => 0);
    const ui = () => { addSettingsPanel(); addWandItem(); addMesButtons(); applyMarks(); szDecoCss(); szMarkDeco(); };
    ui();
    // 消息按钮：事件委托 + 监听新消息
    document.addEventListener('click', e => {
        const b = e.target.closest?.('.sz-mes-btn'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        const mes = b.closest('.mes'); if (!mes) return;
        // 1.3.9：先选了文字再点消息上的摘录（点按钮时选区可能已被清掉）→ 只摘选中的部分，不再整条
        const si = selInfo() || (btnSel && Date.now() - btnSel.at < 15000 ? btnSel : null);
        openCapture(mes, si && si.mesEls?.includes(mes) ? si.text : '');
    }, true);
    const chat = () => document.getElementById('chat');
    let mo = null;
    const watch = () => { const c = chat(); if (!c || mo) return; mo = new MutationObserver(() => { clearTimeout(watch._t); watch._t = setTimeout(() => { addMesButtons(); applyMarks(); szHookFrames(); szMarkDeco(); }, 60); }); mo.observe(c, { childList: true, subtree: true }); };
    watch();
    try {
        const { eventSource, eventTypes: E } = ctx();
        if (eventSource && E) {
            [E.APP_READY, E.CHAT_CHANGED, E.MESSAGE_RENDERED, E.CHARACTER_MESSAGE_RENDERED, E.USER_MESSAGE_RENDERED, E.MORE_MESSAGES_LOADED].filter(Boolean)
                .forEach(t => eventSource.on(t, () => { ui(); watch(); }));
        }
    } catch (e) { /* ignore */ }
    document.addEventListener('selectionchange', onSelChange);
    ['touchend', 'pointerup', 'mouseup', 'contextmenu'].forEach(t => document.addEventListener(t, e => { if (e.target?.closest?.('#chat')) selKick(); }, { passive: true }));
    szHookFrames();
    bindLongPress(); bindMarks();
    document.addEventListener('scroll', () => { if (selBtn?.classList.contains('show') && !szPressing()) { const i = selInfo(); if (i) placeSelBtn(i.sel, i.frame); else hideSelBtn(); } }, true);
    let tries = 0;
    const t = setInterval(() => { ui(); watch(); if ((document.getElementById('sz-settings') && document.getElementById('sz-wand') && mo) || ++tries > 30) clearInterval(t); }, 1000);
    setTimeout(showChangelog, 1400);
    window.ShuZhai = { open: openBook, changelog: openChangelog, capture: openCapture, exportPng: cardToPng, version: VERSION, _parse: parseComments, _render: renderCard, _trace: TRACE, _batch: batchPng, _reply: genReply, _pick: pickTemplate, _markDeco: szMarkDeco };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
