'use strict';
/* ===== টাকা-পয়সা: লেনদেন, অ্যাকাউন্ট, বাজেট, বিল, ধার-দেনা, সঞ্চয়, সম্পদ ===== */
const ACC_KIND = [['cash','নগদ'],['mobile','মোবাইল ব্যাংকিং'],['bank','ব্যাংক'],['card','ক্রেডিট কার্ড'],['other','অন্যান্য']];
const TX_KIND = {exp: 'ব্যয়', inc: 'আয়', tr: 'ট্রান্সফার', out: 'ধার/সঞ্চয়ে গেল', in: 'ধার ফেরত/পাওয়া'};
const NEED = [['need','প্রয়োজন'],['want','চাহিদা'],['waste','অপচয়']];
const NEEDL = {need: 'প্রয়োজন', want: 'চাহিদা', waste: 'অপচয়'};
const EVERY = [['month','প্রতি মাসে'],['week','প্রতি সপ্তাহে'],['year','প্রতি বছরে'],['day','প্রতিদিন']];
const nextDate = (d, every) => every === 'day' ? addDays(d, 1) : every === 'week' ? addDays(d, 7) : every === 'year' ? addMonths(d, 12) : addMonths(d, 1);
const perMonth = (a, every) => every === 'week' ? a * 52 / 12 : every === 'year' ? a / 12 : every === 'day' ? a * 30 : a;

const acc = id => byId('acc', id);
const rate = accId => +(acc(accId)?.rate) || 1;
const bdt = t => (+t.amt || 0) * rate(t.acc);
const cat = id => byId('cat', id);
const topCat = id => { const c = cat(id); return c && c.parent ? c.parent : id; };
const catName = id => { const c = cat(id); if (!c) return 'ক্যাটাগরি নেই'; const p = c.parent && cat(c.parent); return p ? p.name + ' › ' + c.name : c.name; };
const catColor = id => cat(topCat(id))?.color || '#6b6b66';
const txM = m => S.tx.filter(t => t.date && t.date.startsWith(m));
const sym = accId => acc(accId)?.sym || '৳';

function accBal(a) {
  let b = +a.open || 0;
  for (const t of S.tx) {
    const v = +t.amt || 0;
    if (t.acc === a.id) { if (t.kind === 'inc' || t.kind === 'in') b += v; else b -= v; }
    if (t.kind === 'tr' && t.to === a.id) b += (t.amt2 !== '' && t.amt2 != null ? +t.amt2 : v);
  }
  return b;
}
const totalBal = () => sum(S.acc.filter(a => !a.hide), a => accBal(a) * (+a.rate || 1));
const incM = m => sum(txM(m).filter(t => t.kind === 'inc'), bdt);
const expM = m => sum(txM(m).filter(t => t.kind === 'exp'), bdt);
const spentCat = (c, m) => sum(txM(m).filter(t => t.kind === 'exp' && topCat(t.cat) === c), bdt);
const expByCat = m => { const g = groupSum(txM(m).filter(t => t.kind === 'exp'), t => topCat(t.cat) || '', bdt); return Object.entries(g).map(([k, v]) => ({l: k ? catName(k) : 'ক্যাটাগরি নেই', v, c: catColor(k), dot: 1, id: k})).sort((a, b) => b.v - a.v); };
const wasteM = m => sum(txM(m).filter(t => t.kind === 'exp' && t.need === 'waste'), bdt);
function noSpendDays(m) {
  const last = m === curYM() ? +today().slice(8) : daysIn(m), spent = new Set(txM(m).filter(t => t.kind === 'exp').map(t => t.date));
  let n = 0; for (let d = 1; d <= last; d++) if (!spent.has(m + '-' + pad(d))) n++; return n;
}
function avgMonthlyExp(n = 3) { let s = 0, k = 0; for (let i = 1; i <= n; i++) { const m = shiftYM(curYM(), -i), e = expM(m); if (e > 0) { s += e; k++; } } return k ? s / k : expM(curYM()); }

/* বাজেট */
const assigned = (b, m) => b.m && b.m[m] != null && b.m[m] !== '' ? +b.m[m] : +b.amt || 0;
function carry(b, m) {
  if (!b.roll) return 0;
  let c = 0, mm = (b.c || today()).slice(0, 7); const lim = shiftYM(m, -12); if (mm < lim) mm = lim;
  while (mm < m) { c = Math.max(0, c + assigned(b, mm) - spentCat(b.cat, mm)); mm = shiftYM(mm, 1); }
  return c;
}
function budState(b, m) { const a = assigned(b, m) + carry(b, m), s = spentCat(b.cat, m); return {a, s, left: a - s, p: a ? s / a * 100 : (s ? 100 : 0)}; }
function budgetAlerts(m = curYM()) {
  return S.bud.map(b => ({b, st: budState(b, m)})).filter(x => x.st.a > 0 && x.st.p >= 80)
    .map(x => ({lvl: x.st.p >= 100 ? 'r' : '', msg: `${catName(x.b.cat)}: বাজেটের ${pct(x.st.p)} খরচ হয়েছে (বাকি ${money(x.st.left)})`}));
}

/* নিয়মিত লেনদেন স্বয়ংক্রিয়ভাবে যোগ */
function runRecurring() {
  const td = today(); let n = 0;
  for (const r of S.rec) {
    if (!r.auto || !r.next) continue;
    let guard = 0;
    while (r.next <= td && guard++ < 60) { save('tx', {kind: r.kind, amt: r.amt, acc: r.acc, cat: r.cat, date: r.next, time: '', note: r.name + ' (স্বয়ংক্রিয়)', need: r.need || 'need', tags: [], rec: r.id}); r.next = nextDate(r.next, r.every); n++; }
    if (guard) save('rec', r);
  }
  if (n) toast(bn(n) + 'টি নিয়মিত লেনদেন যোগ হয়েছে');
}

/* ===== লেনদেন ফর্ম ===== */
function accOpts() { return S.acc.map(a => [a.id, a.name + ' (' + money(accBal(a), a.sym) + ')']); }
function catOpts(kind) {
  const tops = S.cat.filter(c => c.kind === kind && !c.parent);
  const o = [['', 'ক্যাটাগরি বাছুন']];
  tops.forEach(t => { o.push([t.id, t.name]); S.cat.filter(c => c.parent === t.id).forEach(c => o.push([c.id, '— ' + c.name])); });
  return o;
}
function txForm(t = {}, title, after) {
  const isNew = !t.id;
  // শেষবার যে অ্যাকাউন্টে লিখেছেন সেটিই আগে থেকে বাছা থাকে
  const last = S.tx.reduce((a, x) => x.kind === (t.kind || 'exp') && acc(x.acc) && (!a || (x.u || 0) > (a.u || 0)) ? x : a, null), open = S.debt.filter(d => debtLeft(d) > 0.004);
  const base = {kind: 'exp', date: today(), time: nowTime(), acc: last?.acc || S.acc[0]?.id, need: 'need', loan: t.amt ? '' : 'new', ...t, tags: (t.tags || []).join(', ')};
  if (!S.acc.length) { toast('আগে একটি অ্যাকাউন্ট যোগ করুন'); return accForm(); }
  const fields = [
    {k: 'kind', l: 'ধরন', type: 'seg', opts: [['exp','ব্যয়'],['inc','আয়'],['tr','ট্রান্সফার'],['out','ধার দিলাম/সঞ্চয়'],['in','ধার নিলাম/ফেরত']]},
    {k: 'amt', l: 'পরিমাণ', type: 'calc', req: 1, ph: 'যেমন ১২০+৫০', cls: 'full big'},
    {k: 'loan', l: 'এটা কী', type: 'seg', opts: [['new', 'নতুন ধার'], ['pay', 'আগের ধার শোধ/ফেরত'], ['', 'সঞ্চয় বা অন্য কিছু']], show: v => isNew && (v.kind === 'in' || v.kind === 'out')},
    {k: 'who', l: 'কার সাথে', ph: 'যেমন খালা', hint: 'ধার-দেনা পাতাতেও নিজে থেকে উঠে যাবে', show: v => isNew && (v.kind === 'in' || v.kind === 'out') && v.loan === 'new'},
    {k: 'debt', l: 'কোন ধার', type: 'select', opts: [['', open.length ? 'বাছুন' : 'কোনো বাকি ধার নেই'], ...open.map(d => [d.id, `${d.who}: ${d.dir === 'lent' ? 'পাবো' : 'দেবো'} ${money(debtLeft(d))}`])], show: v => isNew && (v.kind === 'in' || v.kind === 'out') && v.loan === 'pay'},
    {k: 'acc', l: 'অ্যাকাউন্ট', type: 'select', opts: accOpts()},
    {k: 'to', l: 'যে অ্যাকাউন্টে', type: 'select', opts: accOpts(), show: v => v.kind === 'tr'},
    {k: 'amt2', l: 'পৌঁছানো পরিমাণ (মুদ্রা আলাদা হলে)', type: 'calc', show: v => v.kind === 'tr'},
    {k: 'catE', l: 'ক্যাটাগরি', type: 'select', cls: 'full', opts: catOpts('exp'), show: v => v.kind === 'exp'},
    {k: 'catI', l: 'ক্যাটাগরি', type: 'select', cls: 'full', opts: catOpts('inc'), show: v => v.kind === 'inc'},
    {k: 'need', l: 'এই খরচটা ছিল', type: 'seg', opts: NEED, show: v => v.kind === 'exp'},
    {k: 'date', l: 'তারিখ', type: 'date', req: 1},
    {k: 'time', l: 'সময়', type: 'time', adv: 1},
    {k: 'note', l: 'নোট', ph: 'কী বাবদ'},
    {k: 'tags', l: 'ট্যাগ (কমা দিয়ে)', ph: 'যেমন অফিস, ঈদ', adv: 1},
    {k: 'event', l: 'ইভেন্ট বাজেট', type: 'select', adv: 1, opts: [['', 'কোনোটি নয়'], ...S.evb.map(e => [e.id, e.name])], show: v => v.kind === 'exp' && S.evb.length},
    {k: 'split', l: 'খরচটা অন্যদের সাথে ভাগাভাগি', type: 'check', adv: 1, show: v => v.kind === 'exp' && isNew},
    {k: 'splitWith', l: 'কার কার সাথে (কমা দিয়ে নাম)', adv: 1, show: v => v.kind === 'exp' && v.split, hint: 'সমান ভাগ হবে; অন্যদের ভাগ "পাবো" তালিকায় যাবে'},
    {k: 'asTpl', l: 'টেমপ্লেট হিসেবেও রাখুন', type: 'check', adv: 1, show: () => isNew}
  ];
  base.catE = base.kind === 'exp' ? base.cat : ''; base.catI = base.kind === 'inc' ? base.cat : '';
  form(title || (isNew ? 'নতুন লেনদেন' : 'লেনদেন বদলান'), fields, base, o => {
    const r = {...t, kind: o.kind, amt: o.amt, acc: o.acc, date: o.date, time: o.time, note: o.note, tags: o.tags ? o.tags.split(/[,،]/).map(s => s.trim()).filter(Boolean) : []};
    if (!(r.amt > 0)) { toast('পরিমাণ শূন্যের বেশি দিন'); return false; }
    if (o.kind === 'exp') { r.cat = o.catE; r.need = o.need || 'need'; r.event = o.event || ''; }
    else if (o.kind === 'inc') { r.cat = o.catI; delete r.need; }
    else { delete r.cat; delete r.need; }
    if (o.kind === 'tr') { if (o.to === o.acc) { toast('দুটি আলাদা অ্যাকাউন্ট বাছুন'); return false; } r.to = o.to; r.amt2 = o.amt2 === '' ? '' : o.amt2; }
    const loan = isNew && (o.kind === 'in' || o.kind === 'out') ? o.loan : '', paid = loan === 'pay' ? byId('debt', o.debt) : null;
    if (loan === 'new' && !o.who) { toast('কার সাথে ধার, নামটা লিখুন'); return false; }
    if (loan === 'pay' && !paid) { toast('কোন ধার, সেটা বাছুন'); return false; }
    if (paid && paid.dir !== (o.kind === 'in' ? 'lent' : 'borrowed')) { toast(paid.dir === 'lent' ? 'এই টাকা আপনি পাবেন: ধরন "ধার নিলাম/ফেরত" বাছুন' : 'এই টাকা আপনি দেবেন: ধরন "ধার দিলাম/সঞ্চয়" বাছুন'); return false; }
    if (loan === 'new') { save('debt', {who: o.who, dir: o.kind === 'in' ? 'borrowed' : 'lent', amt: bdt(r), date: r.date, due: '', note: o.note, pays: []}); r.note = (o.kind === 'in' ? 'ধার নিলাম: ' : 'ধার দিলাম: ') + o.who + (o.note ? ' · ' + o.note : ''); }
    if (paid) { paid.pays = [...(paid.pays || []), {a: bdt(r), d: r.date}]; save('debt', paid); r.note = (o.kind === 'in' ? 'ধার ফেরত পেলাম: ' : 'ধার শোধ করলাম: ') + paid.who + (o.note ? ' · ' + o.note : ''); }
    if (o.kind === 'exp' && o.split && o.splitWith) {
      const names = o.splitWith.split(/[,،]/).map(s => s.trim()).filter(Boolean);
      const share = Math.round(r.amt / (names.length + 1) * 100) / 100, others = Math.round((r.amt - share) * 100) / 100;
      r.amt = share; r.note = (r.note ? r.note + ' · ' : '') + 'ভাগাভাগি';
      save('tx', {kind: 'out', amt: others, acc: r.acc, date: r.date, time: r.time, note: 'ভাগাভাগি: ' + names.join(', ') + ' এর অংশ', tags: []});
      names.forEach(n => save('debt', {who: n, dir: 'lent', amt: share, date: r.date, due: '', note: 'ভাগাভাগি: ' + (o.note || catName(r.cat)), pays: []}));
    }
    save('tx', r);
    if (after) after(r);
    if (o.asTpl) save('tpl', {name: o.note || catName(r.cat) || TX_KIND[r.kind], kind: r.kind, amt: r.amt, acc: r.acc, cat: r.cat, need: r.need, to: r.to});
    if (r.kind === 'exp' && r.cat) { const b = S.bud.find(b => b.cat === topCat(r.cat)); if (b) { const st = budState(b, r.date.slice(0, 7)); if (st.p >= 100) toast('সতর্ক: ' + catName(b.cat) + ' বাজেট ছাড়িয়ে গেছে'); else if (st.p >= 80) toast(catName(b.cat) + ' বাজেটের ' + pct(st.p) + ' শেষ'); else toast('সংরক্ষিত'); } else toast('সংরক্ষিত'); }
    else toast('সংরক্ষিত');
  }, {onDelete: isNew ? null : () => { del('tx', t.id); toast('মুছে ফেলা হয়েছে'); }, extra: isNew ? [] : [['কপি করে নতুন', () => { closeModal(); const c = {...t}; delete c.id; delete c.c; c.date = today(); txForm(c); }]],
    more: !isNew && !!((t.tags || []).length || t.event), again: isNew && !after && !title ? o => txForm({kind: o.kind, date: o.date, acc: o.acc}) : null, mount: b => txFormExtras(b, isNew && !t.amt)});
}
/* ফর্মের বাড়তি সুবিধা: ঘন ঘন ব্যবহার করা খাতের বোতাম, হিসাবের ফল, পুরোনো নোট থেকে খাত */
function txFormExtras(b, focus) {
  const q = s => b.querySelector(s);
  [['catE', 'exp'], ['catI', 'inc']].forEach(([k, kind]) => {
    const sel = q('#f_' + k), n = {}; S.tx.forEach(x => { if (x.kind === kind && cat(x.cat)) n[x.cat] = (n[x.cat] || 0) + 1; });
    const top = S.cat.filter(c => c.kind === kind && (!c.parent || n[c.id])).sort((x, y) => (n[y.id] || 0) - (n[x.id] || 0)).slice(0, 6);
    const box = document.createElement('div'); box.className = 'chips catq';
    box.innerHTML = top.map(c => `<button type="button" data-c="${c.id}"><span class="dot" style="background:${esc(catColor(c.id))}"></span>${esc(c.name)}</button>`).join('');
    const mark = () => box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.c === sel.value));
    box.addEventListener('click', e => { e.stopPropagation(); const x = e.target.closest('button'); if (x) { sel.value = sel.value === x.dataset.c ? '' : x.dataset.c; mark(); } });
    sel.before(box); sel.addEventListener('change', mark); sel.mark = mark; mark();
  });
  const amt = q('#f_amt'), eq = document.createElement('p'); eq.className = 'eq'; eq.textContent = 'যোগ-বিয়োগ লিখলেও হবে'; eq.classList.add('small'); amt.after(eq);
  amt.addEventListener('input', () => { const v = calc(amt.value); eq.classList.remove('small'); eq.textContent = /[+\-*/×÷]/.test(amt.value.trim().slice(1)) && v === v ? '= ' + money(v) : ''; });
  const note = q('#f_note'), past = new Map(); [...S.tx].sort((x, y) => (x.u || 0) - (y.u || 0)).forEach(x => { if (x.note && x.cat && !x.rec) past.set(x.note, x); });
  const dl = document.createElement('datalist'); dl.id = 'noteList'; dl.innerHTML = [...past.keys()].slice(-60).reverse().map(x => `<option value="${esc(x)}">`).join(''); note.after(dl); note.setAttribute('list', 'noteList');
  note.addEventListener('change', () => { const x = past.get(note.value.trim()), sel = x && q(x.kind === 'inc' ? '#f_catI' : '#f_catE'); if (sel && !sel.value) { sel.value = x.cat; sel.mark(); } });
  if (focus) amt.focus();
}
ACT.newTx = d => txForm(d.kind ? {kind: d.kind} : {});
ACT.editTx = d => { const t = byId('tx', d.id); if (t) txForm(t); };

/* ===== অ্যাকাউন্ট ===== */
function accForm(a = {}) {
  form(a.id ? 'অ্যাকাউন্ট বদলান' : 'নতুন অ্যাকাউন্ট', [
    {k: 'name', l: 'নাম', req: 1, ph: 'যেমন bKash'},
    {k: 'kind', l: 'ধরন', type: 'select', opts: ACC_KIND},
    {k: 'open', l: 'শুরুর ব্যালেন্স', type: 'calc', def: 0},
    {k: 'sym', l: 'মুদ্রার চিহ্ন', def: '৳', hint: 'যেমন ৳, $, ₹'},
    {k: 'rate', l: '১ একক = কত টাকা', type: 'number', def: 1, step: 'any', hint: 'টাকার অ্যাকাউন্ট হলে ১'},
    {k: 'color', l: 'রং', type: 'color', def: PALETTE[S.acc.length % PALETTE.length]},
    {k: 'hide', l: 'মোট ব্যালেন্সে ধরবেন না', type: 'check'}
  ], a, o => { save('acc', {...a, ...o, open: o.open || 0, rate: o.rate || 1, sym: o.sym || '৳'}); toast('সংরক্ষিত'); },
  {onDelete: a.id ? () => { if (S.tx.some(t => t.acc === a.id || t.to === a.id)) { toast('এই অ্যাকাউন্টে লেনদেন আছে, আগে সেগুলো মুছুন'); return; } del('acc', a.id); } : null});
}
ACT.newAcc = () => accForm();
ACT.editAcc = d => accForm(byId('acc', d.id));

/* ===== লেনদেন ভিউ ===== */
let TXM = curYM();
const TXF = {q: '', kind: '', acc: '', cat: '', need: '', min: '', max: ''};
ACT.txMonth = d => { TXM = +d.d ? shiftYM(TXM, +d.d) : curYM(); render(); };
function txFiltered() {
  const q = toEn(TXF.q).toLowerCase();
  return (q ? S.tx : txM(TXM)).filter( /* লিখে খুঁজলে সব মাসে খোঁজে */ t => (!TXF.kind || t.kind === TXF.kind) && (!TXF.acc || t.acc === TXF.acc || t.to === TXF.acc) && (!TXF.cat || topCat(t.cat) === TXF.cat || t.cat === TXF.cat) && (!TXF.need || t.need === TXF.need)
    && (TXF.min === '' || +t.amt >= +TXF.min) && (TXF.max === '' || +t.amt <= +TXF.max)
    && (!q || [t.note, catName(t.cat), (t.tags || []).join(' '), acc(t.acc)?.name, String(t.amt)].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
}
function txRow(t) {
  const sign = t.kind === 'inc' || t.kind === 'in' ? 'inc' : t.kind === 'tr' ? '' : 'exp';
  const label = t.kind === 'exp' || t.kind === 'inc' ? catName(t.cat) : t.kind === 'tr' ? (acc(t.acc)?.name + ' → ' + acc(t.to)?.name) : TX_KIND[t.kind];
  return `<div class="row" data-act="editTx" data-id="${t.id}" style="cursor:pointer"><span class="dot" style="background:${esc(t.kind === 'exp' || t.kind === 'inc' ? catColor(t.cat) : 'var(--line)')}"></span>
  <div class="grow"><b>${esc(label)}</b>${t.need ? ` <span class="tag ${t.need === 'waste' ? 'r' : t.need === 'want' ? 'y' : ''}">${NEEDL[t.need]}</span>` : ''}<br><span class="muted small">${esc(t.note || '')}${t.note ? ' · ' : ''}${esc(acc(t.acc)?.name || '')}${t.time ? ' · ' + bn(t.time) : ''}${(t.tags || []).map(g => ' #' + esc(g)).join('')}</span></div>
  <div class="right num ${sign}"><b>${sign === 'inc' ? '+' : sign === 'exp' ? '−' : ''}${esc(sym(t.acc))} ${fmtN(t.amt, 2)}</b></div></div>`;
}
function txListHtml() {
  const list = txFiltered();
  if (!list.length) return `<div class="empty" style="margin-top:14px">${TXF.q ? 'এই নামে কিছু পাওয়া যায়নি' : 'এই মাসে কোনো লেনদেন নেই। + বোতাম চেপে যোগ করুন।'}</div>`;
  const days = {}; list.forEach(t => (days[t.date] = days[t.date] || []).push(t));
  return Object.entries(days).map(([d, ts]) => `<div class="day"><div class="row"><b class="grow">${dayLabel(d)}</b><span class="num small">${[['inc', '+'], ['exp', '−']].map(([k, s]) => { const v = sum(ts.filter(t => t.kind === k), bdt); return v ? `<span class="${k}">${s}${fmtN(v)}</span>` : ''; }).filter(Boolean).join(' &nbsp; ')}</span></div>${ts.map(txRow).join('')}</div>`).join('');
}
V.tx = {
  render() {
    const m = TXM, inc = incM(m), exp = expM(m);
    return `<div class="vhead"><div><h1>লেনদেন</h1><p class="muted">${monthName(m)}</p></div><div class="acts">${monthNav(m, 'txMonth')}</div></div>
    <div class="kpis"><div class="kpi"><div class="l">আয়</div><div class="v inc num">${money(inc)}</div></div><div class="kpi"><div class="l">ব্যয়</div><div class="v exp num">${money(exp)}</div></div><div class="kpi hi"><div class="l">নিট</div><div class="v num">${money(inc - exp)}</div></div><div class="kpi"><div class="l">মোট ব্যালেন্স</div><div class="v num">${money(totalBal())}</div></div></div>
    <div class="section" style="margin-top:0"><h2>অ্যাকাউন্ট <span class="acts"><button class="line sm" data-act="newAcc">+ অ্যাকাউন্ট</button> <button class="line sm" data-act="transfer">ট্রান্সফার</button></span></h2>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))">${S.acc.map(a => `<div class="card" data-act="editAcc" data-id="${a.id}" style="cursor:pointer;padding:14px"><b><span class="dot" style="background:${esc(a.color || '#111110')}"></span> ${esc(a.name)}</b><div class="num" style="font-size:22px;font-weight:700">${esc(money(accBal(a), a.sym))}</div></div>`).join('') || '<div class="empty">কোনো অ্যাকাউন্ট নেই</div>'}</div></div>
    <div class="section"><h2>তালিকা <span class="acts"><button class="sm acc" data-act="scan" data-to="me">ছবি থেকে</button> <button class="sm" data-act="newTx" data-kind="exp">+ ব্যয়</button> <button class="sm line" data-act="newTx" data-kind="inc">+ আয়</button> <button class="line sm" data-act="tpls">টেমপ্লেট</button> <button class="line sm" data-act="csvTx">CSV</button></span></h2>
    <div id="txFilters"><input id="fq" type="search" value="${esc(TXF.q)}" placeholder="সব মাসে খুঁজুন: নোট, খাত, টাকা" aria-label="লেনদেন খুঁজুন">
    <details class="filt"${['kind', 'acc', 'cat', 'need', 'min', 'max'].some(k => TXF[k] !== '') ? ' open' : ''}><summary>ফিল্টার</summary><div class="fgrid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr))">
      <div><label for="fkind">ধরন</label><select id="fkind"><option value="">সব</option>${Object.entries(TX_KIND).map(([k, l]) => `<option value="${k}"${TXF.kind === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label for="facc">অ্যাকাউন্ট</label><select id="facc"><option value="">সব</option>${S.acc.map(a => `<option value="${a.id}"${TXF.acc === a.id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
      <div><label for="fcat">ক্যাটাগরি</label><select id="fcat"><option value="">সব</option>${S.cat.filter(c => !c.parent).map(c => `<option value="${c.id}"${TXF.cat === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div><label for="fneed">প্রয়োজন/অপচয়</label><select id="fneed"><option value="">সব</option>${NEED.map(([k, l]) => `<option value="${k}"${TXF.need === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label for="fmin">সর্বনিম্ন টাকা</label><input id="fmin" inputmode="decimal" value="${esc(TXF.min)}"></div>
      <div><label for="fmax">সর্বোচ্চ টাকা</label><input id="fmax" inputmode="decimal" value="${esc(TXF.max)}"></div>
    </div></details></div>
    <div id="txList">${txListHtml()}</div></div>`;
  },
  after() {
    const map = {fq: 'q', fkind: 'kind', facc: 'acc', fcat: 'cat', fneed: 'need', fmin: 'min', fmax: 'max'};
    $('#txFilters').addEventListener('input', e => { const k = map[e.target.id]; if (!k) return; TXF[k] = k === 'min' || k === 'max' ? toEn(e.target.value) : e.target.value; $('#txList').innerHTML = txListHtml(); });
  }
};
ACT.transfer = () => txForm({kind: 'tr'});
ACT.tpls = () => {
  openModal('টেমপ্লেট', (S.tpl.length ? S.tpl.map(p => `<div class="row"><div class="grow"><b>${esc(p.name)}</b><br><span class="muted small">${TX_KIND[p.kind]} · ${esc(sym(p.acc))} ${fmtN(p.amt, 2)}</span></div><button class="sm" data-act="useTpl" data-id="${p.id}">ব্যবহার</button><button class="ghost sm" data-act="delTpl" data-id="${p.id}">মুছুন</button></div>`).join('') : '<div class="empty">কোনো টেমপ্লেট নেই। লেনদেন যোগ করার সময় "টেমপ্লেট হিসেবেও রাখুন" টিক দিন।</div>'));
};
ACT.useTpl = d => { const p = byId('tpl', d.id); closeModal(); const t = {...p, date: today(), time: nowTime(), note: p.name}; delete t.id; delete t.c; delete t.u; delete t.name; txForm(t); };
ACT.delTpl = d => { del('tpl', d.id); ACT.tpls(); };
ACT.csvTx = () => {
  const head = ['তারিখ','সময়','ধরন','পরিমাণ','মুদ্রা','অ্যাকাউন্ট','ক্যাটাগরি','প্রয়োজন','নোট','ট্যাগ'];
  const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const rows = [...S.tx].sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.time, TX_KIND[t.kind], t.amt, sym(t.acc), acc(t.acc)?.name, t.kind === 'tr' ? '→ ' + (acc(t.to)?.name || '') : catName(t.cat), NEEDL[t.need] || '', t.note, (t.tags || []).join(' ')].map(q).join(','));
  saveFile('jibonkhata-transactions-' + today() + '.csv', '\ufeff' + head.map(q).join(',') + '\n' + rows.join('\n'), 'text/csv');
};

/* ===== বাজেট ===== */
let BM = curYM(), BVIEW = 'list';
ACT.budMonth = d => { BM = +d.d ? shiftYM(BM, +d.d) : curYM(); render(); };
ACT.budView = d => { BVIEW = d.v; render(); };
function budForm(b = {}) {
  const used = new Set(S.bud.map(x => x.cat));
  const opts = S.cat.filter(c => c.kind === 'exp' && !c.parent && (!used.has(c.id) || c.id === b.cat)).map(c => [c.id, c.name]);
  if (!opts.length) { toast('সব ক্যাটাগরির বাজেট আছে'); return; }
  form(b.id ? 'বাজেট বদলান' : 'নতুন বাজেট', [
    {k: 'cat', l: 'ক্যাটাগরি', type: 'select', opts},
    {k: 'amt', l: 'প্রতি মাসের সীমা (৳)', type: 'calc', req: 1},
    {k: 'mAmt', l: monthName(BM) + ' মাসের জন্য আলাদা পরিমাণ (ঐচ্ছিক)', type: 'calc'},
    {k: 'roll', l: 'অব্যবহৃত টাকা পরের মাসে যোগ হবে (রোলওভার)', type: 'check'}
  ], {...b, mAmt: b.m && b.m[BM] != null ? b.m[BM] : ''}, o => {
    const m = {...(b.m || {})}; if (o.mAmt === '') delete m[BM]; else m[BM] = o.mAmt;
    save('bud', {...b, cat: o.cat, amt: o.amt, roll: o.roll, m, c: b.c || BM + '-01'}); toast('বাজেট সংরক্ষিত');
  }, {onDelete: b.id ? () => del('bud', b.id) : null});
}
ACT.newBud = () => budForm();
ACT.editBud = d => budForm(byId('bud', d.id));
ACT.smartBud = () => {
  const n = 3, sug = S.cat.filter(c => c.kind === 'exp' && !c.parent).map(c => {
    let s = 0, k = 0; for (let i = 1; i <= n; i++) { const m = shiftYM(curYM(), -i); if (S.tx.some(t => t.date.startsWith(m))) { s += spentCat(c.id, m); k++; } }
    const avg = k ? s / k : 0; return {c, avg, v: Math.ceil(avg / 50) * 50};
  }).filter(x => x.v > 0);
  if (!sug.length) { toast('প্রস্তাবের জন্য অন্তত এক মাসের পুরোনো লেনদেন দরকার'); return; }
  openModal('পরের মাসের স্মার্ট বাজেট', `<p class="muted">গত ${bn(n)} মাসের গড় খরচ দেখে প্রস্তাব। চাইলে সংখ্যা বদলে নিন।</p><div id="sbList">${sug.map(x => `<div class="row"><div class="grow"><b>${esc(x.c.name)}</b><br><span class="muted small">গড় ${money(x.avg)}</span></div><input data-c="${x.c.id}" inputmode="decimal" value="${x.v}" style="max-width:140px"></div>`).join('')}</div>
  <p><b>মোট: <span id="sbTot">${money(sum(sug, x => x.v))}</span></b> · গড় মাসিক আয় ${money((incM(shiftYM(curYM(), -1)) + incM(shiftYM(curYM(), -2)) + incM(shiftYM(curYM(), -3))) / 3)}</p>
  <div class="mfoot"><button class="acc" id="sbOk">সব বাজেটে প্রয়োগ</button><button class="ghost" data-act="closeModal">বাতিল</button></div>`, b => {
    b.querySelector('#sbList').oninput = () => b.querySelector('#sbTot').textContent = money(sum([...b.querySelectorAll('[data-c]')], i => calc(i.value) || 0));
    b.querySelector('#sbOk').onclick = () => { b.querySelectorAll('[data-c]').forEach(i => { const v = calc(i.value); if (!(v >= 0)) return; const ex = S.bud.find(x => x.cat === i.dataset.c); save('bud', {...(ex || {c: curYM() + '-01', m: {}}), cat: i.dataset.c, amt: v}); }); closeModal(); toast('বাজেট হালনাগাদ হয়েছে'); render(); };
  });
};
function evbForm(e = {}) {
  form(e.id ? 'ইভেন্ট বাজেট বদলান' : 'নতুন ইভেন্ট বাজেট', [
    {k: 'name', l: 'নাম', req: 1, ph: 'যেমন ঈদ, বিয়ে, কক্সবাজার ভ্রমণ'}, {k: 'amt', l: 'মোট বাজেট', type: 'calc', req: 1},
    {k: 'from', l: 'শুরু', type: 'date'}, {k: 'to', l: 'শেষ', type: 'date'}
  ], e, o => { save('evb', {...e, ...o}); }, {onDelete: e.id ? () => del('evb', e.id) : null});
}
ACT.newEvb = () => evbForm();
ACT.editEvb = d => evbForm(byId('evb', d.id));
V.budget = {
  render() {
    const m = BM, inc = incM(m), exp = expM(m), asg = sum(S.bud, b => assigned(b, m));
    const rows = S.bud.map(b => ({b, st: budState(b, m)})).sort((a, b) => b.st.p - a.st.p);
    const unb = sum(txM(m).filter(t => t.kind === 'exp' && !S.bud.some(b => b.cat === topCat(t.cat))), bdt);
    const need = sum(txM(m).filter(t => t.kind === 'exp' && t.need === 'need'), bdt), want = sum(txM(m).filter(t => t.kind === 'exp' && t.need === 'want'), bdt), waste = wasteM(m);
    const saved = Math.max(0, inc - exp), base = inc || 1;
    const cls = p => p >= 100 ? 'over' : p >= 80 ? 'near' : 'ok';
    const list = BVIEW === 'env'
      ? `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))">${rows.map(({b, st}) => `<div class="card ${st.left < 0 ? 'ink' : st.p >= 80 ? 'accb' : ''}" data-act="editBud" data-id="${b.id}" style="cursor:pointer;"><b><span class="dot" style="background:${esc(catColor(b.cat))}"></span> ${esc(catName(b.cat))}</b><div style="font-size:26px;font-weight:700" class="num">${money(st.left)}</div><div class="small ${st.left < 0 ? '' : 'muted'}">খামে বাকি · ${money(st.a)} থেকে</div></div>`).join('')}</div>`
      : rows.map(({b, st}) => `<div class="row" data-act="editBud" data-id="${b.id}" style="cursor:pointer;display:block"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b><span class="dot" style="background:${esc(catColor(b.cat))}"></span> ${esc(catName(b.cat))}${b.roll ? ' <span class="tag">রোলওভার</span>' : ''}</b><span class="num small">${money(st.s)} / ${money(st.a)} · <b class="${st.left < 0 ? 'exp' : ''}">${st.left < 0 ? 'বেশি ' + money(-st.left) : 'বাকি ' + money(st.left)}</b></span></div><div class="bar" style="margin-top:6px"><i class="${cls(st.p)}" style="width:${clamp(st.p, 0, 100)}%"></i></div></div>`).join('');
    return `<div class="vhead"><div><h1>বাজেট</h1><p class="muted">${monthName(m)}</p></div><div class="acts">${monthNav(m, 'budMonth')}</div></div>
    <div class="kpis"><div class="kpi"><div class="l">এই মাসের আয়</div><div class="v num inc">${money(inc)}</div></div><div class="kpi"><div class="l">বাজেটে বরাদ্দ</div><div class="v num">${money(asg)}</div></div><div class="kpi ${inc - asg < 0 ? '' : 'hi'}"><div class="l">বরাদ্দ বাকি (প্রতিটি টাকার কাজ ঠিক করুন)</div><div class="v num ${inc - asg < 0 ? 'exp' : ''}">${money(inc - asg)}</div></div><div class="kpi"><div class="l">বাজেটের বাইরে খরচ</div><div class="v num exp">${money(unb)}</div></div></div>
    <div class="section" style="margin-top:0"><h2>ক্যাটাগরি বাজেট <span class="acts"><span class="seg"><button class="sm ${BVIEW === 'list' ? 'on' : ''}" data-act="budView" data-v="list">তালিকা</button><button class="sm ${BVIEW === 'env' ? 'on' : ''}" data-act="budView" data-v="env">খাম</button></span> <button class="sm" data-act="newBud">+ বাজেট</button> <button class="sm acc" data-act="smartBud">স্মার্ট বাজেট</button></span></h2>
    ${rows.length ? list : '<div class="empty">কোনো বাজেট নেই। "স্মার্ট বাজেট" চাপলে গত মাসগুলোর খরচ দেখে প্রস্তাব পাবেন।</div>'}</div>
    <div class="grid two section">
      <div class="card"><h3>৫০/৩০/২০ নিয়ম</h3><p class="muted small">আয়ের ৫০% প্রয়োজনে, ৩০% চাহিদায়, ২০% সঞ্চয়ে</p>
      ${[['প্রয়োজন', need, 50, 'var(--ink)'], ['চাহিদা', want, 30, 'var(--warn)'], ['অপচয়', waste, 0, 'var(--exp)'], ['সঞ্চয়', saved, 20, 'var(--inc)']].map(([l, v, tgt, c]) => `<div class="brow"><span>${l}</span><div class="bar"><i style="width:${clamp(v / base * 100, 0, 100)}%;background:${c}"></i></div><span class="num small">${inc ? pct(v / base * 100) : '—'} ${tgt ? '/ ' + bn(tgt) + '%' : ''}</span></div>`).join('')}
      ${!inc ? '<p class="muted small">এই মাসে আয় লেখা হলে শতাংশ দেখা যাবে</p>' : ''}</div>
      <div class="card"><h3>ইভেন্ট বাজেট <button class="sm line" data-act="newEvb">+ ইভেন্ট</button></h3>
      ${S.evb.length ? S.evb.map(e => { const s = sum(S.tx.filter(t => t.event === e.id), bdt), p = e.amt ? s / e.amt * 100 : 0; return `<div class="row" data-act="editEvb" data-id="${e.id}" style="display:block;cursor:pointer"><div style="display:flex;justify-content:space-between"><b>${esc(e.name)}</b><span class="num small">${money(s)} / ${money(e.amt)}</span></div><div class="bar"><i class="${cls(p)}" style="width:${clamp(p, 0, 100)}%"></i></div>${e.from ? `<span class="muted small">${dateBn(e.from)} – ${dateBn(e.to)}</span>` : ''}</div>`; }).join('') : '<p class="muted">ঈদ, বিয়ে বা ভ্রমণের মতো উপলক্ষের জন্য আলাদা বাজেট রাখুন। খরচ লেখার সময় ইভেন্ট বাছলেই হিসাব হবে।</p>'}</div>
    </div>`;
  }
};

/* ===== বিল ও নিয়মিত লেনদেন ===== */
function recForm(r = {}) {
  if (!S.acc.length) return accForm();
  form(r.id ? 'নিয়মিত লেনদেন বদলান' : 'নতুন নিয়মিত লেনদেন / বিল', [
    {k: 'name', l: 'নাম', req: 1, ph: 'যেমন বাড়িভাড়া, বেতন, Netflix'},
    {k: 'kind', l: 'ধরন', type: 'seg', opts: [['exp', 'ব্যয়'], ['inc', 'আয়']]},
    {k: 'amt', l: 'পরিমাণ', type: 'calc', req: 1},
    {k: 'acc', l: 'অ্যাকাউন্ট', type: 'select', opts: accOpts()},
    {k: 'catE', l: 'ক্যাটাগরি', type: 'select', opts: catOpts('exp'), show: v => v.kind === 'exp'},
    {k: 'catI', l: 'ক্যাটাগরি', type: 'select', opts: catOpts('inc'), show: v => v.kind === 'inc'},
    {k: 'every', l: 'কত দিন পরপর', type: 'select', opts: EVERY},
    {k: 'next', l: 'পরের তারিখ', type: 'date', req: 1},
    {k: 'remind', l: 'কত দিন আগে মনে করাবে', type: 'number', def: 3},
    {k: 'auto', l: 'তারিখ এলে নিজে থেকেই লেনদেন যোগ হবে', type: 'check'},
    {k: 'sub', l: 'এটি একটি সাবস্ক্রিপশন', type: 'check'}
  ], {kind: 'exp', every: 'month', next: today(), acc: S.acc[0]?.id, ...r, catE: r.kind !== 'inc' ? r.cat : '', catI: r.kind === 'inc' ? r.cat : ''}, o => {
    const x = {...r, ...o, cat: o.kind === 'exp' ? o.catE : o.catI}; delete x.catE; delete x.catI; save('rec', x); if (x.auto) runRecurring();
  }, {onDelete: r.id ? () => del('rec', r.id) : null});
}
ACT.newRec = () => recForm();
ACT.editRec = d => recForm(byId('rec', d.id));
ACT.payRec = d => { const r = byId('rec', d.id); txForm({kind: r.kind, amt: r.amt, acc: r.acc, cat: r.cat, date: r.next <= today() ? r.next : today(), time: nowTime(), note: r.name, need: 'need', rec: r.id}, r.name + ': পরিশোধ', () => { r.next = nextDate(r.next, r.every); save('rec', r); }); };
ACT.skipRec = d => { const r = byId('rec', d.id); r.next = nextDate(r.next, r.every); save('rec', r); toast('এবারের মতো এড়ানো হলো'); render(); };
function upcomingBills(days = 30) { const lim = addDays(today(), days); return S.rec.filter(r => r.next && r.next <= lim).sort((a, b) => a.next.localeCompare(b.next)); }
V.bills = {
  render() {
    const td = today(), up = upcomingBills(30), subs = S.rec.filter(r => r.sub);
    const subM = sum(subs, r => perMonth(+r.amt, r.every) * rate(r.acc));
    const recIn = sum(S.rec.filter(r => r.kind === 'inc'), r => perMonth(+r.amt, r.every) * rate(r.acc)), recOut = sum(S.rec.filter(r => r.kind === 'exp'), r => perMonth(+r.amt, r.every) * rate(r.acc));
    return `<div class="vhead"><div><h1>বিল ও নিয়মিত লেনদেন</h1><p class="muted">ভাড়া, বেতন, বিল, সাবস্ক্রিপশন: সময়মতো মনে করিয়ে দেবে</p></div><div class="acts"><button data-act="newRec">+ নিয়মিত লেনদেন</button></div></div>
    <div class="kpis"><div class="kpi"><div class="l">মাসিক নিয়মিত আয়</div><div class="v num inc">${money(recIn)}</div></div><div class="kpi"><div class="l">মাসিক নিয়মিত খরচ</div><div class="v num exp">${money(recOut)}</div></div><div class="kpi hi"><div class="l">সাবস্ক্রিপশনে মাসে</div><div class="v num">${money(subM)}</div></div><div class="kpi"><div class="l">সাবস্ক্রিপশনে বছরে</div><div class="v num">${money(subM * 12)}</div></div></div>
    <div class="section" style="margin-top:0"><h2>আগামী ৩০ দিন</h2>${up.length ? up.map(r => { const dd = diffDays(td, r.next); return `<div class="row"><div class="grow" data-act="editRec" data-id="${r.id}" style="cursor:pointer"><b>${esc(r.name)}</b> ${r.auto ? '<span class="tag">স্বয়ংক্রিয়</span>' : ''}${r.sub ? '<span class="tag y">সাবস্ক্রিপশন</span>' : ''}<br><span class="small ${dd < 0 ? 'exp' : dd <= (+r.remind || 3) ? 'warn' : 'muted'}">${dd < 0 ? bn(-dd) + ' দিন পেরিয়ে গেছে' : dd === 0 ? 'আজ' : bn(dd) + ' দিন পর'} · ${dateBn(r.next)}</span></div><b class="num ${r.kind === 'inc' ? 'inc' : 'exp'}">${esc(sym(r.acc))} ${fmtN(r.amt, 2)}</b>${!r.auto ? `<button class="sm" data-act="payRec" data-id="${r.id}">${r.kind === 'inc' ? 'পেয়েছি' : 'পরিশোধ'}</button><button class="ghost sm" data-act="skipRec" data-id="${r.id}">এড়ান</button>` : ''}</div>`; }).join('') : '<div class="empty">আগামী ৩০ দিনে কিছু নেই</div>'}</div>
    <div class="section"><h2>সব নিয়মিত লেনদেন</h2><div class="scroll"><table class="stack"><thead><tr><th>নাম</th><th>কত দিন পরপর</th><th>পরের তারিখ</th><th class="n">পরিমাণ</th><th class="n">মাসে</th></tr></thead><tbody>${S.rec.map(r => `<tr data-act="editRec" data-id="${r.id}" style="cursor:pointer"><td><b>${esc(r.name)}</b></td><td>${EVERY.find(e => e[0] === r.every)?.[1]}</td><td>${dateBn(r.next)}</td><td class="n ${r.kind === 'inc' ? 'inc' : 'exp'}">${esc(sym(r.acc))} ${fmtN(r.amt, 2)}</td><td class="n">${money(perMonth(+r.amt, r.every) * rate(r.acc))}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">কিছু নেই</td></tr>'}</tbody></table></div></div>`;
  }
};

/* ===== ধার-দেনা ===== */
const debtLeft = d => (+d.amt || 0) - sum(d.pays || [], p => p.a);
function debtForm(d = {}) {
  form(d.id ? 'ধার-দেনা বদলান' : 'নতুন ধার-দেনা', [
    {k: 'dir', l: 'ধরন', type: 'seg', opts: [['lent', 'আমি দিয়েছি (পাবো)'], ['borrowed', 'আমি নিয়েছি (দেবো)']]},
    {k: 'who', l: 'কে / কোন প্রতিষ্ঠান', req: 1}, {k: 'amt', l: 'মোট পরিমাণ', type: 'calc', req: 1},
    {k: 'date', l: 'তারিখ', type: 'date'}, {k: 'due', l: 'ফেরতের তারিখ', type: 'date'},
    {k: 'emi', l: 'মাসিক কিস্তি (লোন হলে)', type: 'calc'}, {k: 'rate', l: 'বার্ষিক সুদ %', type: 'number', step: 'any'},
    {k: 'accTx', l: 'অ্যাকাউন্টের ব্যালেন্সে হিসাব করুন', type: 'select', opts: [['', 'না'], ...S.acc.map(a => [a.id, a.name])], show: () => !d.id},
    {k: 'note', l: 'নোট', type: 'textarea'}
  ], {dir: 'lent', date: today(), ...d}, o => {
    const x = {...d, ...o, pays: d.pays || []}; delete x.accTx; save('debt', x);
    if (o.accTx) save('tx', {kind: o.dir === 'lent' ? 'out' : 'in', amt: o.amt, acc: o.accTx, date: o.date || today(), time: nowTime(), note: (o.dir === 'lent' ? 'ধার দিলাম: ' : 'ধার নিলাম: ') + o.who, tags: []});
  }, {onDelete: d.id ? () => del('debt', d.id) : null});
}
ACT.newDebt = () => debtForm();
ACT.editDebt = d => debtForm(byId('debt', d.id));
ACT.payDebt = d => {
  const x = byId('debt', d.id);
  form((x.dir === 'lent' ? 'ফেরত পেলাম: ' : 'পরিশোধ করলাম: ') + x.who, [
    {k: 'a', l: 'পরিমাণ', type: 'calc', req: 1, def: x.emi || debtLeft(x)}, {k: 'd', l: 'তারিখ', type: 'date', def: today()},
    {k: 'acc', l: 'অ্যাকাউন্টের ব্যালেন্সে হিসাব করুন', type: 'select', opts: [['', 'না'], ...S.acc.map(a => [a.id, a.name])]}
  ], {}, o => {
    x.pays = [...(x.pays || []), {a: o.a, d: o.d}]; save('debt', x);
    if (o.acc) save('tx', {kind: x.dir === 'lent' ? 'in' : 'out', amt: o.a, acc: o.acc, date: o.d, time: nowTime(), note: (x.dir === 'lent' ? 'ধার ফেরত পেলাম: ' : 'ধার শোধ করলাম: ') + x.who, tags: []});
    toast(debtLeft(x) <= 0 ? 'পুরোপুরি শোধ হয়েছে' : 'বাকি ' + money(debtLeft(x)));
  });
};
ACT.emiCalc = () => {
  openModal('কিস্তি (EMI) হিসাব', `<div class="fgrid"><div><label for="eP">লোনের পরিমাণ</label><input id="eP" inputmode="decimal" value="100000"></div><div><label for="eR">বার্ষিক সুদ %</label><input id="eR" inputmode="decimal" value="12"></div><div><label for="eN">কত মাস</label><input id="eN" inputmode="decimal" value="12"></div></div><div class="kpis" style="margin-top:16px" id="eOut"></div>`, b => {
    const f = () => { const P = calc(b.querySelector('#eP').value) || 0, r = (calc(b.querySelector('#eR').value) || 0) / 1200, n = calc(b.querySelector('#eN').value) || 1; const emi = r ? P * r * (1 + r) ** n / ((1 + r) ** n - 1) : P / n; b.querySelector('#eOut').innerHTML = `<div class="kpi hi"><div class="l">মাসিক কিস্তি</div><div class="v num">${money(emi)}</div></div><div class="kpi"><div class="l">মোট সুদ</div><div class="v num exp">${money(emi * n - P)}</div></div><div class="kpi"><div class="l">মোট পরিশোধ</div><div class="v num">${money(emi * n)}</div></div>`; };
    b.oninput = f; f();
  });
};
V.debts = {
  render() {
    const open = S.debt.filter(d => debtLeft(d) > 0.004), closed = S.debt.filter(d => debtLeft(d) <= 0.004);
    const rx = sum(open.filter(d => d.dir === 'lent'), debtLeft), px = sum(open.filter(d => d.dir === 'borrowed'), debtLeft);
    const row = d => { const l = debtLeft(d), p = d.amt ? (d.amt - l) / d.amt * 100 : 0, late = d.due && d.due < today() && l > 0; return `<div class="row" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;cursor:pointer" data-act="editDebt" data-id="${d.id}"><b>${esc(d.who)} ${late ? '<span class="tag r">মেয়াদ পেরিয়েছে</span>' : ''}</b><span class="num"><b class="${d.dir === 'lent' ? 'inc' : 'exp'}">${money(l)}</b> <span class="muted small">/ ${money(d.amt)}</span></span></div><div class="bar" style="margin:6px 0"><i class="ok" style="width:${clamp(p, 0, 100)}%"></i></div><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><span class="muted small">${d.date ? dateBn(d.date) : ''}${d.due ? ' · ফেরত ' + dateBn(d.due) : ''}${d.emi ? ' · কিস্তি ' + money(d.emi) : ''}${d.note ? ' · ' + esc(d.note) : ''}</span>${l > 0 ? `<button class="sm" data-act="payDebt" data-id="${d.id}">${d.dir === 'lent' ? 'ফেরত পেলাম' : 'শোধ করলাম'}</button>` : ''}</div></div>`; };
    return `<div class="vhead"><div><h1>ধার-দেনা</h1><p class="muted">কাকে দিলেন, কার কাছ থেকে নিলেন, লোন ও কিস্তি</p></div><div class="acts"><button data-act="newDebt">+ ধার-দেনা</button><button class="line" data-act="emiCalc">EMI হিসাব</button></div></div>
    <div class="kpis"><div class="kpi"><div class="l">মোট পাবো</div><div class="v num inc">${money(rx)}</div></div><div class="kpi"><div class="l">মোট দেবো</div><div class="v num exp">${money(px)}</div></div><div class="kpi hi"><div class="l">নিট</div><div class="v num">${money(rx - px)}</div></div></div>
    <div class="grid two"><div><h2 style="margin-bottom:8px">পাবো</h2>${open.filter(d => d.dir === 'lent').map(row).join('') || '<div class="empty">কেউ আপনার কাছে ঋণী নয়</div>'}</div>
    <div><h2 style="margin-bottom:8px">দেবো</h2>${open.filter(d => d.dir === 'borrowed').map(row).join('') || '<div class="empty">আপনার কোনো দেনা নেই</div>'}</div></div>
    ${closed.length ? `<details class="section"><summary>শোধ হয়ে যাওয়া (${bn(closed.length)})</summary>${closed.map(row).join('')}</details>` : ''}`;
  }
};

/* ===== সঞ্চয়, সম্পদ, নেট ওয়ার্থ, যাকাত ===== */
const goalSaved = g => sum(g.contrib || [], c => c.a);
const ASSET_KIND = [['land','জমি/ফ্ল্যাট'],['gold','সোনা/রুপা'],['sanchay','সঞ্চয়পত্র'],['dps','DPS'],['fdr','FDR'],['share','শেয়ার/বিনিয়োগ'],['vehicle','গাড়ি/যানবাহন'],['business','ব্যবসা'],['other','অন্যান্য']];
function goalForm(g = {}) {
  form(g.id ? 'লক্ষ্য বদলান' : 'নতুন সঞ্চয় লক্ষ্য', [
    {k: 'name', l: 'নাম', req: 1, ph: 'যেমন ল্যাপটপ, হজ, জরুরি তহবিল'}, {k: 'kind', l: 'ধরন', type: 'seg', opts: [['save', 'সঞ্চয় লক্ষ্য'], ['emergency', 'জরুরি তহবিল']]},
    {k: 'target', l: 'লক্ষ্য পরিমাণ', type: 'calc', req: 1}, {k: 'by', l: 'কবের মধ্যে', type: 'date'}, {k: 'color', l: 'রং', type: 'color', def: PALETTE[3]}
  ], {kind: 'save', ...g}, o => save('goal', {...g, ...o, contrib: g.contrib || []}), {onDelete: g.id ? () => del('goal', g.id) : null});
}
ACT.newGoal = d => goalForm(d.kind === 'emergency' ? {kind: 'emergency', name: 'জরুরি তহবিল', target: Math.ceil(avgMonthlyExp() * 6 / 1000) * 1000} : {});
ACT.editGoal = d => goalForm(byId('goal', d.id));
ACT.addGoal = d => {
  const g = byId('goal', d.id);
  form('জমা: ' + g.name, [{k: 'a', l: 'পরিমাণ (তুলে নিলে মাইনাস দিন)', type: 'calc', req: 1}, {k: 'd', l: 'তারিখ', type: 'date', def: today()}], {}, o => { g.contrib = [...(g.contrib || []), {a: o.a, d: o.d}]; save('goal', g); toast(goalSaved(g) >= g.target ? 'অভিনন্দন! লক্ষ্য পূরণ হয়েছে' : 'জমা হয়েছে'); });
};
function assetForm(a = {}) {
  form(a.id ? 'সম্পদ বদলান' : 'নতুন সম্পদ', [
    {k: 'name', l: 'নাম', req: 1}, {k: 'kind', l: 'ধরন', type: 'select', opts: ASSET_KIND}, {k: 'val', l: 'বর্তমান মূল্য (৳)', type: 'calc', req: 1},
    {k: 'zakat', l: 'যাকাতযোগ্য সম্পদ (সোনা, নগদ, ব্যবসার পণ্য, সঞ্চয়)', type: 'check'}, {k: 'note', l: 'নোট'}
  ], a, o => save('asset', {...a, ...o}), {onDelete: a.id ? () => del('asset', a.id) : null});
}
ACT.newAsset = () => assetForm();
ACT.editAsset = d => assetForm(byId('asset', d.id));
ACT.setNisab = () => form('নিসাব', [{k: 'nisab', l: 'বর্তমান নিসাব (৳)', type: 'calc', hint: 'সাড়ে ৫২ তোলা রুপা বা সাড়ে ৭ তোলা সোনার বর্তমান বাজারমূল্য লিখুন'}], {nisab: S.settings.nisab || ''}, o => { S.settings.nisab = o.nisab || 0; saveSettings(); });
function netWorth() {
  const accs = S.acc.reduce((s, a) => s + accBal(a) * (+a.rate || 1), 0), assets = sum(S.asset, a => a.val);
  const rx = sum(S.debt.filter(d => d.dir === 'lent'), d => Math.max(0, debtLeft(d))), px = sum(S.debt.filter(d => d.dir === 'borrowed'), d => Math.max(0, debtLeft(d)));
  return {accs, assets, rx, px, total: accs + assets + rx - px};
}
V.wealth = {
  render() {
    const nw = netWorth(), em = avgMonthlyExp(), emg = S.goal.find(g => g.kind === 'emergency');
    const zk = Math.max(0, nw.accs) + sum(S.asset.filter(a => a.zakat), a => a.val) + nw.rx - nw.px, nis = +S.settings.nisab || 0;
    const goalCard = g => { const s = goalSaved(g), p = g.target ? s / g.target * 100 : 0, mLeft = g.by ? Math.max(1, Math.ceil(diffDays(today(), g.by) / 30.4)) : 0; return `<div class="card"><h3><span data-act="editGoal" data-id="${g.id}" style="cursor:pointer"><span class="dot" style="background:${esc(g.color || '#0a7d43')}"></span> ${esc(g.name)}</span><button class="sm" data-act="addGoal" data-id="${g.id}">+ জমা</button></h3><div class="num" style="font-size:24px;font-weight:700">${money(s)} <span class="muted small">/ ${money(g.target)}</span></div><div class="bar" style="margin:8px 0"><i class="ok" style="width:${clamp(p, 0, 100)}%"></i></div><p class="small">${pct(p)} পূরণ${g.by ? ` · ${dateBn(g.by)} এর মধ্যে · মাসে <b>${money(Math.max(0, g.target - s) / mLeft)}</b> জমাতে হবে` : ''}</p></div>`; };
    return `<div class="vhead"><div><h1>সঞ্চয় ও সম্পদ</h1><p class="muted">লক্ষ্য, জরুরি তহবিল, নেট ওয়ার্থ ও যাকাত</p></div><div class="acts"><button data-act="newGoal">+ সঞ্চয় লক্ষ্য</button><button class="line" data-act="newAsset">+ সম্পদ</button></div></div>
    <div class="kpis"><div class="kpi hi"><div class="l">নেট ওয়ার্থ</div><div class="v num">${money(nw.total)}</div></div><div class="kpi"><div class="l">অ্যাকাউন্টে</div><div class="v num">${money(nw.accs)}</div></div><div class="kpi"><div class="l">অন্যান্য সম্পদ</div><div class="v num">${money(nw.assets)}</div></div><div class="kpi"><div class="l">পাওনা − দেনা</div><div class="v num">${money(nw.rx - nw.px)}</div></div></div>
    <div class="section" style="margin-top:0"><h2>সঞ্চয় লক্ষ্য</h2><div class="grid">${S.goal.map(goalCard).join('') || '<div class="empty">কোনো লক্ষ্য নেই</div>'}</div></div>
    <div class="grid two section">
      <div class="card plane"><h3>জরুরি তহবিল</h3><p>গড় মাসিক খরচ <b class="num">${money(em)}</b>। নিরাপদ থাকতে ৬ মাসের খরচ, অর্থাৎ <b class="num">${money(em * 6)}</b> আলাদা রাখা ভালো।</p>
      ${emg ? `<div class="bar" style="margin:10px 0"><i class="ok" style="width:${clamp(goalSaved(emg) / (em * 6 || 1) * 100, 0, 100)}%"></i></div><p class="small">জমা আছে ${money(goalSaved(emg))}: প্রায় ${bn((goalSaved(emg) / (em || 1)).toFixed(1))} মাস চলবে</p>` : '<button class="sm" data-act="newGoal" data-kind="emergency" style="margin-top:8px">জরুরি তহবিল শুরু করুন</button>'}</div>
      <div class="card"><h3>যাকাত হিসাব <button class="sm line" data-act="setNisab">নিসাব ঠিক করুন</button></h3>
      <div class="brow"><span>যাকাতযোগ্য সম্পদ</span><span></span><b class="num">${money(zk)}</b></div><div class="brow"><span>নিসাব</span><span></span><span class="num">${nis ? money(nis) : 'দেওয়া হয়নি'}</span></div>
      <p style="margin-top:8px">${!nis ? 'নিসাবের বর্তমান মূল্য দিলে হিসাব হবে।' : zk >= nis ? `যাকাত ফরজ: <b class="num" style="font-size:22px">${money(zk * 0.025)}</b> (২.৫%)` : 'সম্পদ নিসাবের কম, যাকাত ফরজ নয়।'}</p><p class="muted small">অ্যাকাউন্টের টাকা + যাকাতযোগ্য চিহ্নিত সম্পদ + পাওনা − দেনা। এক বছর পূর্ণ হওয়া ও অন্যান্য শর্ত আলেমের কাছ থেকে মিলিয়ে নিন।</p></div>
    </div>
    <div class="section"><h2>সম্পদ তালিকা</h2><div class="scroll"><table class="stack"><thead><tr><th>নাম</th><th>ধরন</th><th>যাকাত</th><th class="n">মূল্য</th></tr></thead><tbody>${S.asset.map(a => `<tr data-act="editAsset" data-id="${a.id}" style="cursor:pointer"><td><b>${esc(a.name)}</b></td><td>${ASSET_KIND.find(k => k[0] === a.kind)?.[1] || ''}</td><td>${a.zakat ? 'হ্যাঁ' : ''}</td><td class="n">${money(a.val)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">জমি, সোনা, সঞ্চয়পত্র, DPS, FDR ইত্যাদি যোগ করুন</td></tr>'}</tbody></table></div></div>`;
  }
};
