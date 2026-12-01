'use strict';
/* TITAN Flow - prototype. Runs fully in the browser. No server, no background execution. */
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  let val;
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') val = v;
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  if (val !== undefined) e.value = val;
  return e;
}
const uid = () => Math.random().toString(36).slice(2, 9);

/* ---------- node types ---------- */
const TYPES = {
  trigger: { label: 'بداية', icon: '▶', color: '#16a34a', outs: ['out'], cfg: () => ({}), desc: 'نقطة البداية. بتشتغل لما تدوس تشغيل.' },
  data: { label: 'بيانات', icon: '📋', color: '#0ea5e9', outs: ['out'], cfg: () => ({ csv: 'name,phone,date\nأحمد,01012345678,السبت 5 م\nمنى,01198765432,الأحد 11 ص' }), desc: 'الصق قائمة أو CSV. أول سطر = أسماء الأعمدة. كل صف = عنصر.' },
  message: { label: 'رسالة', icon: '✉️', color: '#a855f7', outs: ['out'], cfg: () => ({ text: 'أهلاً {{name}}، تأكيد موعدك: {{date}}.' }), desc: 'قالب رسالة. استخدم {{اسم_العمود}} لإدخال القيم.' },
  condition: { label: 'شرط', icon: '🔀', color: '#f59e0b', outs: ['yes', 'no'], cfg: () => ({ field: 'phone', op: 'notempty', value: '' }), desc: 'يفرّق العناصر: نعم / لا.' },
  whatsapp: { label: 'رابط واتساب', icon: '💬', color: '#16a34a', outs: ['out'], cfg: () => ({ phoneField: 'phone', cc: '20' }), desc: 'يجهّز رابط wa.me لكل عنصر. انت بتدوس إرسال بإيدك.' },
  reminder: { label: 'تذكير', icon: '⏰', color: '#ef4444', outs: ['out'], cfg: () => ({ mode: 'delay', minutes: 1, time: '09:00', title: 'وقت المتابعة' }), desc: 'ينتظر ويطلّع تنبيه. لازم التطبيق يفضل مفتوح.' },
};
const OPS = { equals: 'يساوي', notequals: 'لا يساوي', contains: 'يحتوي على', notempty: 'مش فاضي', empty: 'فاضي', gt: 'أكبر من', lt: 'أصغر من' };
const PORTLABEL = { out: '›', yes: 'نعم', no: 'لا' };

/* ---------- templates ---------- */
function tpl(name, nodes, edges) { return { name, nodes, edges }; }
const TEMPLATES = [
  { id: 'confirm', title: 'تأكيد حجوزات العيادة', sub: 'قائمة مرضى ← رسالة ← روابط واتساب',
    make: () => build('تأكيد حجوزات العيادة', [
      ['trigger', 40, 30, {}],
      ['data', 40, 150, { csv: 'name,phone,date\nأحمد علي,01012345678,السبت 5 م\nمنى حسن,01198765432,الأحد 11 ص\nسارة,,الاثنين 2 م' }],
      ['message', 40, 330, { text: 'أهلاً {{name}} 👋\nتأكيد موعدك في العيادة يوم {{date}}.\nلو محتاج تغيّر الموعد رد على الرسالة دي.' }],
      ['whatsapp', 40, 500, { phoneField: 'phone', cc: '20' }]], [[0, 'out', 1], [1, 'out', 2], [2, 'out', 3]]) },
  { id: 'filter', title: 'تجاهل اللي مفيش رقم ليه', sub: 'شرط: الرقم مش فاضي ← رسالة ← واتساب',
    make: () => build('فلترة الأرقام', [
      ['trigger', 40, 30, {}],
      ['data', 40, 150, { csv: 'name,phone\nأحمد,01012345678\nبدون رقم,\nمنى,01198765432' }],
      ['condition', 40, 330, { field: 'phone', op: 'notempty', value: '' }],
      ['message', 40, 520, { text: 'مرحباً {{name}}، شكراً لزيارتك. رأيك يهمنا.' }],
      ['whatsapp', 40, 690, { phoneField: 'phone', cc: '20' }]], [[0, 'out', 1], [1, 'out', 2], [2, 'yes', 3], [3, 'out', 4]]) },
  { id: 'remind', title: 'تذكير متابعة عميل', sub: 'ينتظر دقيقة ← تنبيه ← رسالة واتساب',
    make: () => build('تذكير متابعة', [
      ['trigger', 40, 30, {}],
      ['reminder', 40, 150, { mode: 'delay', minutes: 0.1, time: '09:00', title: 'كلّم العميل النهارده' }],
      ['data', 40, 330, { csv: 'name,phone\nمحمد,01055550000' }],
      ['message', 40, 500, { text: 'أهلاً {{name}}، حابب أتابع معاك بخصوص عرض الموقع.' }],
      ['whatsapp', 40, 670, { phoneField: 'phone', cc: '20' }]], [[0, 'out', 1], [1, 'out', 2], [2, 'out', 3], [3, 'out', 4]]) },
];
function build(name, nodes, edges) {
  const ns = nodes.map(([type, x, y, cfg]) => ({ id: uid(), type, x, y, cfg: Object.assign(TYPES[type].cfg(), cfg) }));
  return { id: uid(), name, nodes: ns, edges: edges.map(([a, p, b]) => ({ id: uid(), from: ns[a].id, port: p, to: ns[b].id })) };
}

/* ---------- state ---------- */
const KEY = 'titanflow.v1';
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.flows && s.flows.length) return s; } catch (e) {}
  const f = TEMPLATES[0].make();
  return { flows: [f], cur: f.id };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('تعذّر الحفظ (المساحة ممتلئة؟)'); } }
const flow = () => S.flows.find(f => f.id === S.cur) || S.flows[0];
const nodeById = id => flow().nodes.find(n => n.id === id);
let conn = null;      // {from, port}
let selected = null;
let run = null;       // {stop:bool, log:[], links:[]}
let lastRun = loadLastRun();
function loadLastRun() {
  try { const r = JSON.parse(localStorage.getItem('titanflow.lastrun')); if (r && Array.isArray(r.log) && Array.isArray(r.links)) return r; } catch (e) {}
  return { log: [], links: [] };
}
function saveLastRun() { try { localStorage.setItem('titanflow.lastrun', JSON.stringify({ log: lastRun.log.slice(-200), links: lastRun.links })); } catch (e) {} }

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }

/* ---------- rendering ---------- */
function summary(n) {
  const c = n.cfg;
  switch (n.type) {
    case 'trigger': return 'تشغيل يدوي';
    case 'data': { const r = parseCSV(c.csv); return `${r.rows.length} صف · ${r.headers.join('، ')}`; }
    case 'message': return c.text;
    case 'condition': return `${c.field || '?'} ${OPS[c.op]} ${['empty', 'notempty'].includes(c.op) ? '' : c.value}`;
    case 'whatsapp': return `العمود: ${c.phoneField} · +${c.cc}`;
    case 'reminder': return c.mode === 'time' ? `الساعة ${c.time} · ${c.title}` : `بعد ${c.minutes} د · ${c.title}`;
  }
}
function render() {
  const f = flow();
  $('#flowName').value = f.name;
  const box = $('#nodes'); box.textContent = '';
  for (const n of f.nodes) {
    const T = TYPES[n.type];
    const el = h('div', { class: 'node' + (selected === n.id ? ' sel' : ''), 'data-id': n.id, style: `left:${n.x}px;top:${n.y}px` },
      h('div', { class: 'in' }),
      h('div', { class: 'nh', style: `background:${T.color}33;color:#fff` }, h('span', {}, T.icon), h('span', {}, T.label)),
      h('div', { class: 'nb' }, summary(n)),
      h('div', { class: 'outs' }, T.outs.map(p => h('button', {
        class: `port ${p}` + (conn && conn.from === n.id && conn.port === p ? ' on' : ''), 'data-port': p, 'aria-label': 'وصّل',
        onclick: ev => { ev.stopPropagation(); startConn(n.id, p); } }, PORTLABEL[p]))));
    attachDrag(el, n);
    box.append(el);
  }
  drawEdges();
  $('#banner').hidden = !conn;
  if (conn) $('#banner').textContent = 'اختر العقدة اللي عايز توصّلها (اضغط عليها). اضغط على مكان فاضي للإلغاء.';
}
function drawEdges() {
  const svg = $('#edges'); svg.textContent = '';
  const NS = 'http://www.w3.org/2000/svg';
  svg.setAttribute('viewBox', '0 0 1600 1800');
  const defs = document.createElementNS(NS, 'defs');
  defs.innerHTML = '<marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#6b82bd"/></marker>';
  svg.append(defs);
  for (const e of flow().edges) {
    const a = $(`.node[data-id="${e.from}"]`), b = $(`.node[data-id="${e.to}"]`);
    if (!a || !b) continue;
    const p = a.querySelector(`.port[data-port="${e.port}"]`);
    const x1 = a.offsetLeft + p.offsetLeft + p.offsetWidth / 2, y1 = a.offsetTop + p.offsetTop + p.offsetHeight;
    const x2 = b.offsetLeft + b.offsetWidth / 2, y2 = b.offsetTop - 8;
    const dy = Math.max(40, Math.abs(y2 - y1) / 2);
    const d = `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
    const vis = document.createElementNS(NS, 'path'); vis.setAttribute('d', d); vis.setAttribute('class', 'vis'); vis.setAttribute('marker-end', 'url(#ar)');
    const hit = document.createElementNS(NS, 'path'); hit.setAttribute('d', d); hit.setAttribute('class', 'hit');
    hit.addEventListener('click', () => { if (confirm('حذف هذا الاتصال؟')) { flow().edges = flow().edges.filter(x => x.id !== e.id); save(); render(); } });
    svg.append(vis, hit);
  }
}
function attachDrag(el, n) {
  const hd = el.querySelector('.nh');
  let sx, sy, ox, oy, moved, down = false;
  hd.addEventListener('pointerdown', ev => { down = true; moved = false; sx = ev.clientX; sy = ev.clientY; ox = n.x; oy = n.y; hd.setPointerCapture(ev.pointerId); });
  hd.addEventListener('pointermove', ev => {
    if (!down) return;
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
    if (moved) { n.x = Math.max(0, Math.min(1420, ox + dx)); n.y = Math.max(0, Math.min(1700, oy + dy)); el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; drawEdges(); }
  });
  hd.addEventListener('pointerup', () => { if (!down) return; down = false; if (moved) save(); else tapNode(n.id); });
  hd.addEventListener('pointercancel', () => { down = false; });
  el.querySelector('.nb').addEventListener('click', () => tapNode(n.id));
}
function startConn(id, port) {
  conn = (conn && conn.from === id && conn.port === port) ? null : { from: id, port };
  render();
}
function tapNode(id) {
  if (conn) {
    if (conn.from !== id) {
      const f = flow();
      if (!f.edges.some(e => e.from === conn.from && e.port === conn.port && e.to === id)) {
        f.edges.push({ id: uid(), from: conn.from, port: conn.port, to: id }); save(); toast('تم التوصيل ✔');
      }
    }
    conn = null; render(); return;
  }
  selected = id; render(); openNodeSheet(id);
}
$('#scroller').addEventListener('click', ev => { if (conn && (ev.target.id === 'canvas' || ev.target.id === 'scroller' || ev.target.id === 'edges')) { conn = null; render(); } });

/* ---------- sheets ---------- */
function openSheet(...kids) { const s = $('#sheet'); s.textContent = ''; s.append(...kids); $('#sheetWrap').hidden = false; s.scrollTop = 0; }
function closeSheet() { $('#sheetWrap').hidden = true; selected = null; render(); }
$('#sheetBg').addEventListener('click', closeSheet);

function field(label, input) { return h('div', {}, h('label', {}, label), input); }
function headersBefore(id) {
  // collect column names from upstream data nodes (best effort)
  const f = flow(), seen = new Set(), out = [];
  (function walk(i) { if (seen.has(i)) return; seen.add(i); const n = f.nodes.find(x => x.id === i); if (!n) return;
    if (n.type === 'data') parseCSV(n.cfg.csv).headers.forEach(x => !out.includes(x) && out.push(x));
    f.edges.filter(e => e.to === i).forEach(e => walk(e.from)); })(id);
  return out;
}
function openNodeSheet(id) {
  const n = nodeById(id), T = TYPES[n.type], c = n.cfg;
  const body = [];
  const cols = headersBefore(id);
  const chips = (target) => cols.length ? h('div', { class: 'chips' }, cols.map(k => h('button', { class: 'chip', onclick: () => { if (target) { const t = target(); const ins = '{{' + k + '}}'; const s = t.selectionStart ?? t.value.length; t.setRangeText(ins, s, t.selectionEnd ?? s, 'end'); t.dispatchEvent(new Event('input')); t.focus(); } } }, '{{' + k + '}}'))) : null;
  if (n.type === 'data') {
    const ta = h('textarea', { dir: 'auto', value: c.csv, oninput: () => { c.csv = ta.value; save(); info.textContent = infoText(); } });
    const infoText = () => { const r = parseCSV(c.csv); return `${r.rows.length} صف · الأعمدة: ${r.headers.join('، ') || '-'}`; };
    const info = h('div', { class: 'note' }, infoText());
    body.push(field('القائمة (CSV: أول سطر أسماء الأعمدة)', ta), info);
  } else if (n.type === 'message') {
    const ta = h('textarea', { dir: 'auto', value: c.text, oninput: () => { c.text = ta.value; save(); } });
    body.push(field('نص الرسالة', ta), h('label', {}, 'اضغط لإدخال متغيّر:'), chips(() => ta) || h('div', { class: 'note' }, 'وصّل عقدة بيانات قبل الرسالة عشان تظهر أسماء الأعمدة. تقدر تكتب {{name}} يدوي. متاح كمان {{today}} و{{index}}.'));
  } else if (n.type === 'condition') {
    const fi = h('input', { dir: 'auto', value: c.field, list: 'cols', oninput: () => { c.field = fi.value; save(); } });
    const dl = h('datalist', { id: 'cols' }, cols.map(k => h('option', { value: k })));
    const op = h('select', { onchange: () => { c.op = op.value; save(); } }, Object.entries(OPS).map(([k, v]) => h('option', { value: k }, v)));
    op.value = c.op;
    const va = h('input', { dir: 'auto', value: c.value, oninput: () => { c.value = va.value; save(); } });
    body.push(field('العمود', fi), dl, field('العملية', op), field('القيمة', va), h('div', { class: 'note' }, 'العناصر اللي تحقق الشرط تروح من نقطة "نعم" والباقي من "لا".'));
  } else if (n.type === 'whatsapp') {
    const pf = h('input', { dir: 'auto', value: c.phoneField, list: 'cols', oninput: () => { c.phoneField = pf.value; save(); } });
    const dl = h('datalist', { id: 'cols' }, cols.map(k => h('option', { value: k })));
    const cc = h('input', { inputmode: 'numeric', dir: 'ltr', value: c.cc, oninput: () => { c.cc = cc.value.replace(/\D/g, ''); save(); } });
    body.push(field('عمود رقم الموبايل', pf), dl, field('كود الدولة (مصر 20)', cc), h('div', { class: 'note' }, 'مفيش إرسال تلقائي. التطبيق بيجهّز رابط لكل شخص وانت بتفتحه وتدوس إرسال في واتساب.'));
  } else if (n.type === 'reminder') {
    const mode = h('select', { onchange: () => { c.mode = mode.value; save(); openNodeSheet(id); } }, h('option', { value: 'delay' }, 'بعد عدد دقائق'), h('option', { value: 'time' }, 'عند ساعة معينة'));
    mode.value = c.mode;
    body.push(field('النوع', mode));
    if (c.mode === 'delay') { const m = h('input', { type: 'number', step: 'any', min: '0', dir: 'ltr', value: c.minutes, oninput: () => { c.minutes = Math.max(0, parseFloat(m.value) || 0); save(); } }); body.push(field('الدقائق', m)); }
    else { const t = h('input', { type: 'time', dir: 'ltr', value: c.time, oninput: () => { c.time = t.value; save(); } }); body.push(field('الساعة', t)); }
    const ti = h('input', { dir: 'auto', value: c.title, oninput: () => { c.title = ti.value; save(); } });
    body.push(field('نص التنبيه', ti), h('div', { class: 'note' }, 'التنبيه بيشتغل بس والتطبيق مفتوح على الشاشة. لو قفلته أو الموبايل نام التطبيق، التذكير مش هيطلع.'));
  } else body.push(h('div', { class: 'note' }, T.desc));
  const outs = flow().edges.filter(e => e.from === id);
  const conns = outs.length ? [h('h3', {}, 'الاتصالات الخارجة'), ...outs.map(e => { const t = nodeById(e.to); return h('div', { class: 'link' }, h('div', { class: 't' }, `${PORTLABEL[e.port]} ← ${t ? TYPES[t.type].label : '?'}`), h('button', { onclick: () => { flow().edges = flow().edges.filter(x => x.id !== e.id); save(); openNodeSheet(id); render(); } }, 'فصل')); })] : [];
  openSheet(h('h2', {}, T.icon + ' ' + T.label), ...body, ...conns,
    h('div', { class: 'row' },
      h('button', { class: 'primary', onclick: closeSheet }, 'تم'),
      h('button', { class: 'danger', onclick: () => { if (confirm('حذف العقدة؟')) { const f = flow(); f.nodes = f.nodes.filter(x => x.id !== id); f.edges = f.edges.filter(e => e.from !== id && e.to !== id); save(); closeSheet(); } } }, 'حذف العقدة')));
}
function openAddSheet() {
  openSheet(h('h2', {}, 'إضافة عقدة'), h('div', { class: 'list' }, Object.entries(TYPES).map(([k, T]) =>
    h('button', { onclick: () => addNode(k) }, T.icon + ' ' + T.label, h('small', {}, T.desc)))));
}
function addNode(type) {
  const f = flow(); const sc = $('#scroller');
  const maxY = f.nodes.reduce((m, n) => Math.max(m, n.y), -150);
  const y = Math.min(1700, f.nodes.length ? maxY + 170 : 30);
  const n = { id: uid(), type, x: 40, y, cfg: TYPES[type].cfg() };
  f.nodes.push(n);
  const last = f.nodes[f.nodes.length - 2];
  save(); $('#sheetWrap').hidden = true; render();
  sc.scrollTo({ top: Math.max(0, y - 120), behavior: 'smooth' });
  toast('اتضافت. اضغط عليها للتعديل، واضغط النقطة اللي تحتها للتوصيل');
}

/* ---------- menu / files ---------- */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
function openMenu() {
  const flowsList = S.flows.map(f => h('button', { onclick: () => { S.cur = f.id; save(); $('#sheetWrap').hidden = true; render(); } }, (f.id === S.cur ? '● ' : '○ ') + f.name, h('small', {}, `${f.nodes.length} عقدة`)));
  openSheet(h('h2', {}, 'TITAN Flow'),
    h('h3', {}, 'الـ Flows بتاعتي'), h('div', { class: 'list' }, flowsList),
    h('div', { class: 'row' },
      h('button', { onclick: () => { const f = { id: uid(), name: 'Flow جديد', nodes: [], edges: [] }; f.nodes.push({ id: uid(), type: 'trigger', x: 40, y: 30, cfg: {} }); S.flows.push(f); S.cur = f.id; save(); $('#sheetWrap').hidden = true; render(); } }, '＋ Flow جديد'),
      h('button', { class: 'danger', onclick: () => { if (S.flows.length > 1 && confirm('حذف هذا الـ Flow؟')) { S.flows = S.flows.filter(f => f.id !== S.cur); S.cur = S.flows[0].id; save(); $('#sheetWrap').hidden = true; render(); } else if (S.flows.length <= 1) toast('لازم يفضل Flow واحد على الأقل'); } }, 'حذف الحالي')),
    h('div', { class: 'row' },
      h('button', { onclick: () => { const src = flow(); const cp = sanitize({ flow: JSON.parse(JSON.stringify(src)) }); cp.name = (src.name + ' (نسخة)').slice(0, 40); S.flows.push(cp); S.cur = cp.id; save(); $('#sheetWrap').hidden = true; render(); toast('اتعملت نسخة'); } }, '⧉ نسخ الـ Flow')),
    h('h3', {}, 'قوالب جاهزة'), h('div', { class: 'list' }, TEMPLATES.map(t => h('button', { onclick: () => { const f = t.make(); S.flows.push(f); S.cur = f.id; save(); $('#sheetWrap').hidden = true; render(); toast('اتفتح القالب'); } }, t.title, h('small', {}, t.sub)))),
    h('h3', {}, 'تصدير / استيراد'),
    h('div', { class: 'row' }, h('button', { onclick: exportFlow }, '⬇ تصدير JSON'), h('button', { onclick: openImport }, '⬆ استيراد')),
    h('h3', {}, 'تثبيت التطبيق'),
    h('div', { class: 'row' }, h('button', { onclick: install }, '📲 ثبّت على الموبايل')),
    h('h3', {}, 'حدود لازم تعرفها'),
    h('div', { class: 'note' }, '• ده نموذج أولي (Prototype) مش بديل n8n.\n• بيشتغل بس والتطبيق مفتوح. مفيش تشغيل في الخلفية ولا والموبايل مقفول.\n• مفيش إرسال تلقائي على واتساب. بيجهّز روابط وانت بتدوس إرسال.\n• البيانات محفوظة على الجهاز ده بس. اعمل تصدير JSON كنسخة احتياطية.\n• مفيش اتصال بخدمات خارجية (API) لسه.'.split('\n').map(l => h('div', {}, l))),
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: closeSheet }, 'إغلاق')));
}
function install() {
  if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; }
  else toast('أندرويد/كروم: القائمة ⋮ ← تثبيت التطبيق. آيفون: مشاركة ← إضافة للشاشة الرئيسية');
}
function exportFlow() {
  const data = JSON.stringify({ app: 'titan-flow', v: 1, flow: flow() }, null, 2);
  const a = h('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: (flow().name || 'flow').replace(/[^\w\u0600-\u06FF-]+/g, '_') + '.titanflow.json' });
  document.body.append(a); a.click(); a.remove(); toast('اتصدّر الملف');
}
function openImport() {
  const ta = h('textarea', { dir: 'ltr', placeholder: 'الصق JSON هنا' });
  const file = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => { if (file.files[0]) ta.value = await file.files[0].text(); } });
  openSheet(h('h2', {}, 'استيراد Flow'), field('اختار ملف', file), field('أو الصق JSON', ta),
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => { try { const f = sanitize(JSON.parse(ta.value)); S.flows.push(f); S.cur = f.id; save(); $('#sheetWrap').hidden = true; render(); toast('تم الاستيراد ✔'); } catch (e) { toast('الملف غير صالح: ' + e.message); } } }, 'استيراد'), h('button', { onclick: openMenu }, 'رجوع')));
}
function sanitize(j) {
  const f = j && j.flow; if (!f || !Array.isArray(f.nodes) || !Array.isArray(f.edges)) throw new Error('الشكل غير معروف');
  const ids = new Set(), nodes = [];
  for (const n of f.nodes.slice(0, 200)) {
    if (!TYPES[n.type]) throw new Error('نوع عقدة غير معروف');
    const cfg = TYPES[n.type].cfg(); for (const k of Object.keys(cfg)) if (n.cfg && typeof n.cfg[k] === typeof cfg[k]) cfg[k] = n.cfg[k];
    const id = String(n.id || uid()).replace(/[^\w-]/g, '').slice(0, 20) || uid(); ids.add(id);
    nodes.push({ id, type: n.type, x: Math.max(0, Math.min(1420, +n.x || 40)), y: Math.max(0, Math.min(1700, +n.y || 40)), cfg });
  }
  const edges = f.edges.filter(e => ids.has(e.from) && ids.has(e.to) && ['out', 'yes', 'no'].includes(e.port)).map(e => ({ id: uid(), from: String(e.from).replace(/[^\w-]/g, '').slice(0, 20), port: e.port, to: String(e.to).replace(/[^\w-]/g, '').slice(0, 20) }));
  return { id: uid(), name: String(f.name || 'مستورد').slice(0, 40), nodes, edges };
}

/* ---------- data helpers ---------- */
function parseCSV(text) {
  text = String(text || '').replace(/\r/g, '');
  const first = text.split('\n')[0] || '';
  const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  row.push(cur); rows.push(row);
  const clean = rows.filter(r => r.some(c => c.trim() !== ''));
  if (!clean.length) return { headers: [], rows: [] };
  const headers = clean[0].map(x => x.trim());
  return { headers, rows: clean.slice(1).map(r => Object.fromEntries(headers.map((k, i) => [k, (r[i] || '').trim()]))) };
}
function render_tpl(t, item, i, total) {
  const today = new Date().toLocaleDateString('ar-EG');
  return String(t).replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, k) => k === 'today' ? today : k === 'index' ? String(i + 1) : k === 'total' ? String(total) : (item[k] ?? ''));
}
function normPhone(raw, cc) {
  let d = String(raw || '').replace(/[^\d]/g, '');
  d = d.replace(/^00/, '');
  if (!d) return '';
  if (d.startsWith('0')) d = (cc || '20') + d.slice(1);
  else if (cc && !d.startsWith(cc) && d.length <= 10) d = cc + d;
  return d.length >= 10 && d.length <= 15 ? d : '';
}
function cond(item, c) {
  const v = String(item[c.field] ?? '').trim(), t = String(c.value ?? '').trim();
  switch (c.op) {
    case 'equals': return v === t; case 'notequals': return v !== t;
    case 'contains': return v.includes(t); case 'notempty': return v !== ''; case 'empty': return v === '';
    case 'gt': return parseFloat(v) > parseFloat(t); case 'lt': return parseFloat(v) < parseFloat(t);
  }
  return false;
}

/* ---------- engine ---------- */
const sleep = (ms, r) => new Promise(res => { const t = setTimeout(res, ms); r.wake = () => { clearTimeout(t); res(); }; });
async function runFlow() {
  if (run) return;
  const f = flow();
  const r = run = { stop: false, log: [], links: [], wake: null };
  lastRun = r;
  const L = (m, c = '') => r.log.push({ m, c });
  setRunning(true);
  try {
    let starts = f.nodes.filter(n => n.type === 'trigger');
    if (!starts.length) starts = f.nodes.filter(n => !f.edges.some(e => e.to === n.id) && n.type === 'data');
    if (!starts.length) { L('مفيش عقدة "بداية". ضيف واحدة ووصّلها.', 'e'); }
    for (const s of starts) await exec(s.id, [{}], 0);
    L(r.stop ? 'اتوقف.' : `خلص. ${r.links.length} رابط واتساب جاهز.`, r.stop ? 'w' : 'o');
  } catch (e) { L('خطأ: ' + e.message, 'e'); const bad = $(`.node[data-id="${r.curNode}"]`); bad && bad.classList.add('err'); }
  run = null; setRunning(false); saveLastRun();
  document.querySelectorAll('.node.running').forEach(x => x.classList.remove('running'));
  openResults();
  async function exec(id, items, depth) {
    if (r.stop) return;
    if (depth > 60) throw new Error('الـ Flow طويل أو فيه دايرة');
    const n = f.nodes.find(x => x.id === id); if (!n) return;
    r.curNode = id;
    const el = $(`.node[data-id="${id}"]`); el && el.classList.add('running');
    const T = TYPES[n.type], c = n.cfg; let outs = { out: items };
    switch (n.type) {
      case 'trigger': L('▶ بداية'); outs = { out: [{}] }; break;
      case 'data': { const d = parseCSV(c.csv); L(`📋 بيانات: ${d.rows.length} صف`); outs = { out: d.rows }; break; }
      case 'message': outs = { out: items.map((it, i) => ({ ...it, message: render_tpl(c.text, it, i, items.length) })) }; L(`✉️ رسالة اتجهزت لـ ${items.length}`); break;
      case 'condition': { const yes = items.filter(it => cond(it, c)), no = items.filter(it => !cond(it, c)); outs = { yes, no }; L(`🔀 شرط: نعم ${yes.length} · لا ${no.length}`); break; }
      case 'whatsapp': {
        const ok = [];
        items.forEach((it, i) => {
          const p = normPhone(it[c.phoneField], c.cc);
          if (!p) { L(`⚠ تخطي ${it.name || '#' + (i + 1)}: رقم غير صالح (${it[c.phoneField] || 'فاضي'})`, 'w'); return; }
          const link = `https://wa.me/${p}?text=${encodeURIComponent(it.message || '')}`;
          r.links.push({ name: it.name || p, phone: p, link, msg: it.message || '', done: false }); ok.push({ ...it, link });
        });
        L(`💬 روابط واتساب: ${ok.length}`); outs = { out: ok }; break; }
      case 'reminder': {
        let ms = c.mode === 'time' ? (() => { const [hh, mm] = String(c.time || '09:00').split(':').map(Number); const t = new Date(); t.setHours(hh || 0, mm || 0, 0, 0); if (t <= Date.now()) t.setDate(t.getDate() + 1); return t - Date.now(); })() : Math.max(0, (+c.minutes || 0) * 60000);
        L(`⏰ بانتظار ${ms >= 60000 ? Math.round(ms / 60000) + ' دقيقة' : Math.round(ms / 1000) + ' ثانية'} (سيب التطبيق مفتوح)`);
        await sleep(ms, r); if (r.stop) break;
        notify(c.title); L('⏰ التنبيه: ' + c.title, 'o'); break; }
    }
    el && el.classList.remove('running');
    for (const p of T.outs) {
      const next = f.edges.filter(e => e.from === id && e.port === p);
      const its = outs[p] || [];
      if (!next.length) continue;
      if (!its.length) { L(`↳ ${PORTLABEL[p]}: مفيش عناصر`); continue; }
      for (const e of next) await exec(e.to, its, depth + 1);
    }
  }
}
function notify(title) {
  toast('⏰ ' + title); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification('TITAN Flow', { body: title }); } catch (e) {}
}
function setRunning(on) { $('#btnRun').hidden = on; $('#btnStop').hidden = !on; }
function openResults() {
  const r = lastRun;
  openSheet(h('h2', {}, 'النتائج'),
    h('h3', {}, 'سجل التشغيل'), h('div', { class: 'log' }, r.log.length ? r.log.map(x => h('div', { class: x.c }, x.m)) : 'لسه ما اتشغلش حاجة.'),
    h('h3', {}, `روابط واتساب (${r.links.length})`),
    h('div', {}, r.links.length ? r.links.map(l => { const row = h('div', { class: 'link' + (l.done ? ' done' : '') },
      h('div', { class: 't' }, h('b', {}, l.name), h('span', { dir: 'ltr' }, '+' + l.phone)),
      h('a', { href: l.link, target: '_blank', rel: 'noopener', onclick: () => { l.done = true; row.classList.add('done'); saveLastRun(); } }, 'افتح واتساب'),
      h('button', { class: 'copybtn', onclick: () => { const msg = l.msg || ''; navigator.clipboard && navigator.clipboard.writeText(msg).then(() => toast('اتنسخت الرسالة'), () => toast('تعذّر النسخ')); } }, 'نسخ')); return row; }) : h('div', { class: 'note' }, 'مفيش روابط. ضيف عقدة "رابط واتساب" في آخر الـ Flow.')),
    h('div', { class: 'note' }, 'كل رابط بيفتح واتساب والرسالة جاهزة. لازم تدوس إرسال بنفسك.'),
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: closeSheet }, 'إغلاق')));
}

/* ---------- wiring ---------- */
$('#btnMenu').onclick = openMenu;
$('#btnAdd').onclick = openAddSheet;
$('#btnRes').onclick = openResults;
$('#btnRun').onclick = () => {
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
  runFlow();
};
$('#btnStop').onclick = () => { if (run) { run.stop = true; run.wake && run.wake(); } };
$('#flowName').addEventListener('input', e => { flow().name = e.target.value; save(); });
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__TF = { S: () => S, runFlow, parseCSV, normPhone };
