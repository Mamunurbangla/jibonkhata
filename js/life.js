'use strict';
/* ===== জীবন: কাজ, সময়, অভ্যাস, মুড, লক্ষ্য ===== */
const PRL = {1: 'জরুরি ও গুরুত্বপূর্ণ', 2: 'গুরুত্বপূর্ণ, জরুরি নয়', 3: 'জরুরি, গুরুত্বপূর্ণ নয়', 4: 'জরুরিও নয়, গুরুত্বপূর্ণও নয়'};
const PRS = {1: 'এখনই করুন', 2: 'সময় ঠিক করে করুন', 3: 'অন্যকে দিন বা দ্রুত সারুন', 4: 'বাদ দিন'};
const REP = [['', 'একবার'], ['day', 'প্রতিদিন'], ['weekday', 'কর্মদিবসে (শুক্র-শনি বাদে)'], ['week', 'প্রতি সপ্তাহে'], ['month', 'প্রতি মাসে']];
const STATUS = [['todo', 'করব'], ['doing', 'চলছে'], ['done', 'শেষ']];
const AREAS = ['অর্থ', 'স্বাস্থ্য', 'ক্যারিয়ার ও কাজ', 'পরিবার', 'শিক্ষা', 'আধ্যাত্মিকতা', 'বিনোদন', 'সমাজ ও বন্ধু'];
function nextRep(d, rep) {
  if (rep === 'day') return addDays(d, 1);
  if (rep === 'week') return addDays(d, 7);
  if (rep === 'month') return addMonths(d, 1);
  if (rep === 'weekday') { let x = addDays(d, 1); while ([5, 6].includes(pd(x).getDay())) x = addDays(x, 1); return x; }
  return d;
}

/* ===== কাজ ===== */
let TASKV = 'today', CALM = curYM(), TQ = '';
ACT.taskView = d => { TASKV = d.v; render(); };
ACT.calMonth = d => { CALM = +d.d ? shiftYM(CALM, +d.d) : curYM(); render(); };
const proj = id => byId('proj', id);
const openTasks = () => S.task.filter(t => !t.done);
function toggleTask(t) {
  if (t.done) { t.done = false; t.status = 'todo'; delete t.doneAt; }
  else if (t.rep && t.due) { t.log = [...(t.log || []), today()]; t.due = nextRep(t.due, t.rep); (t.subs || []).forEach(s => s.d = false); toast('শেষ! পরের বার: ' + dayLabel(t.due)); }
  else { t.done = true; t.status = 'done'; t.doneAt = today(); toast('শেষ হয়েছে'); }
  save('task', t);
}
ACT.togTask = d => { const t = byId('task', d.id); if (t) { toggleTask(t); render(); } };
ACT.editTask = d => taskForm(byId('task', d.id));
ACT.newTask = d => taskForm(d.due ? {due: d.due} : {});
ACT.moveTask = d => { const t = byId('task', d.id), i = STATUS.findIndex(s => s[0] === (t.status || 'todo')), n = STATUS[clamp(i + +d.d, 0, 2)][0]; if (n === 'done') { if (!t.done) toggleTask(t); if (t.rep) { render(); return; } } else { t.done = false; delete t.doneAt; } t.status = n; save('task', t); render(); };
function taskForm(t = {}) {
  form(t.id ? 'কাজ বদলান' : 'নতুন কাজ', [
    {k: 'title', l: 'কাজ', req: 1, full: 1}, {k: 'pr', l: 'অগ্রাধিকার (আইজেনহাওয়ার ঘর)', type: 'select', opts: [1, 2, 3, 4].map(p => [p, 'P' + bn(p) + ': ' + PRL[p]])},
    {k: 'due', l: 'শেষ তারিখ', type: 'date'}, {k: 'time', l: 'সময় (রিমাইন্ডার)', type: 'time'}, {k: 'rep', l: 'পুনরাবৃত্তি', type: 'select', opts: REP},
    {k: 'status', l: 'অবস্থা', type: 'select', opts: STATUS},
    {k: 'proj', l: 'প্রজেক্ট', type: 'select', opts: [['', 'কোনোটি নয়'], ...S.proj.map(p => [p.id, p.name])]}, {k: 'projNew', l: 'অথবা নতুন প্রজেক্টের নাম'},
    {k: 'lg', l: 'জীবনের কোন লক্ষ্যের অংশ', type: 'select', opts: [['', 'কোনোটি নয়'], ...S.lg.map(g => [g.id, g.title])]},
    {k: 'subs', l: 'ছোট ধাপ (চেকলিস্ট)', type: 'subs'}, {k: 'note', l: 'নোট', type: 'textarea'}
  ], {pr: 4, status: 'todo', ...t}, o => {
    if (o.projNew) { const p = save('proj', {name: o.projNew, color: PALETTE[S.proj.length % PALETTE.length]}); o.proj = p.id; }
    delete o.projNew; o.pr = +o.pr;
    const x = {...t, ...o}; x.done = o.status === 'done' && !x.rep; if (x.done && !x.doneAt) x.doneAt = today(); if (!x.done) delete x.doneAt;
    save('task', x);
  }, {onDelete: t.id ? () => del('task', t.id) : null});
}
function taskItem(t, showDue = true) {
  const late = t.due && t.due < today() && !t.done, subs = t.subs || [], sd = subs.filter(s => s.d).length, p = proj(t.proj);
  return `<div class="task ${t.done ? 'done' : ''} pr${t.pr || 4}"><input type="checkbox" ${t.done ? 'checked' : ''} data-act="togTask" data-id="${t.id}" aria-label="শেষ চিহ্ন"><div class="t" data-act="editTask" data-id="${t.id}"><b>${esc(t.title)}</b><br><span class="small ${late ? 'exp' : 'muted'}">${showDue && t.due ? dayLabel(t.due) : ''}${t.time ? ' ' + bn(t.time) : ''}${t.rep ? ' · ' + REP.find(r => r[0] === t.rep)[1] : ''}${p ? ' · #' + esc(p.name) : ''}${subs.length ? ' · ' + bn(sd) + '/' + bn(subs.length) + ' ধাপ' : ''}${t.status === 'doing' ? ' · <b>চলছে</b>' : ''}</span></div></div>`;
}
function calHtml() {
  const m = CALM, first = pd(m + '-01').getDay(), n = daysIn(m), td = today(); let cells = WD.map(w => `<div class="h">${w}</div>`).join('');
  for (let i = 0; i < first; i++) cells += '<div class="o"></div>';
  for (let d = 1; d <= n; d++) {
    const ds = m + '-' + pad(d), ts = S.task.filter(t => t.due === ds), bs = S.block.filter(b => b.date === ds);
    cells += `<div class="${ds === td ? 't' : ''}" data-act="calDay" data-d="${ds}"><b>${bn(d)}</b>${ts.slice(0, 3).map(t => `<span class="ct" style="${t.done ? 'text-decoration:line-through' : ''}">${esc(t.title)}</span>`).join('')}${ts.length > 3 ? `<span class="small muted">+${bn(ts.length - 3)}</span>` : ''}${bs.length ? `<span class="small muted">${bn(bs.length)} ব্লক</span>` : ''}</div>`;
  }
  return `<div style="margin-bottom:10px">${monthNav(m, 'calMonth')}</div><div class="cal">${cells}</div>`;
}
ACT.calDay = d => { const ts = S.task.filter(t => t.due === d.d); openModal(dayLabel(d.d), (ts.map(t => taskItem(t, false)).join('') || '<div class="empty">এই দিনে কোনো কাজ নেই</div>') + `<div class="mfoot"><button class="acc" data-act="newTaskOn" data-due="${d.d}">+ এই দিনে কাজ</button></div>`); };
ACT.newTaskOn = d => { closeModal(); taskForm({due: d.due}); };
function projForm(p = {}) { form(p.id ? 'প্রজেক্ট বদলান' : 'নতুন প্রজেক্ট', [{k: 'name', l: 'নাম', req: 1}, {k: 'color', l: 'রং', type: 'color', def: PALETTE[4]}], p, o => save('proj', {...p, ...o}), {onDelete: p.id ? () => { S.task.filter(t => t.proj === p.id).forEach(t => { t.proj = ''; save('task', t); }); del('proj', p.id); } : null}); }
ACT.newProj = () => projForm();
ACT.editProj = d => projForm(byId('proj', d.id));
ACT.projFilter = d => { TQ = '#' + d.name; TASKV = 'all'; render(); };
V.tasks = {
  render() {
    const td = today(), open = openTasks();
    const late = open.filter(t => t.due && t.due < td), tdy = open.filter(t => t.due === td), soon = open.filter(t => t.due > td && t.due <= addDays(td, 7)), nodue = open.filter(t => !t.due);
    const doneToday = S.task.filter(t => t.doneAt === td).length + sum(S.task, t => (t.log || []).filter(x => x === td).length);
    const sortT = a => a.sort((x, y) => (x.pr || 4) - (y.pr || 4) || (x.due || '9').localeCompare(y.due || '9') || (x.time || '').localeCompare(y.time || ''));
    let body = '';
    if (TASKV === 'today') body = `${late.length ? `<h3 class="exp" style="margin-top:8px">সময় পেরিয়ে গেছে (${bn(late.length)})</h3>${sortT(late).map(t => taskItem(t)).join('')}` : ''}<h3 style="margin-top:16px">আজ (${bn(tdy.length)})</h3>${sortT(tdy).map(t => taskItem(t, false)).join('') || '<p class="muted">আজকের জন্য কোনো কাজ নেই</p>'}<h3 style="margin-top:16px">আগামী ৭ দিন</h3>${sortT(soon).map(t => taskItem(t)).join('') || '<p class="muted">কিছু নেই</p>'}${nodue.length ? `<details><summary>তারিখ ছাড়া কাজ (${bn(nodue.length)})</summary>${sortT(nodue).map(t => taskItem(t)).join('')}</details>` : ''}`;
    else if (TASKV === 'all') { const q = toEn(TQ).toLowerCase(); const list = S.task.filter(t => !q || (t.title + ' ' + (t.note || '') + ' #' + (proj(t.proj)?.name || '')).toLowerCase().includes(q)); body = `<div style="margin:6px 0 10px"><label for="tq">খুঁজুন (প্রজেক্টের জন্য #নাম)</label><input id="tq" value="${esc(TQ)}"></div><div id="tAll">${sortT(list.filter(t => !t.done)).map(t => taskItem(t)).join('') || '<div class="empty">কোনো কাজ নেই</div>'}${list.some(t => t.done) ? `<details><summary>শেষ হওয়া (${bn(list.filter(t => t.done).length)})</summary>${list.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).map(t => taskItem(t)).join('')}</details>` : ''}</div>`; }
    else if (TASKV === 'matrix') body = `<div class="matrix">${[1, 2, 3, 4].map(p => `<div class="q"><h3>${PRL[p]}</h3><p class="small muted">${PRS[p]}</p>${sortT(open.filter(t => (t.pr || 4) === p)).map(t => taskItem(t)).join('') || '<p class="small muted">খালি</p>'}</div>`).join('')}</div>`;
    else if (TASKV === 'board') body = `<div class="board">${STATUS.map(([k, l], i) => { const list = k === 'done' ? S.task.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).slice(0, 15) : open.filter(t => (t.status || 'todo') === k); return `<div class="colm"><h3>${l} <span class="muted small">${bn(list.length)}</span></h3>${list.map(t => `<div class="kcard pr${t.pr || 4}"><div data-act="editTask" data-id="${t.id}" style="cursor:pointer"><b>${esc(t.title)}</b><br><span class="small muted">${t.due ? dayLabel(t.due) : ''}</span></div><div style="display:flex;justify-content:space-between;margin-top:6px">${i > 0 ? `<button class="line sm" data-act="moveTask" data-id="${t.id}" data-d="-1" aria-label="পিছনে">← ${STATUS[i - 1][1]}</button>` : '<span></span>'}${i < 2 ? `<button class="sm" data-act="moveTask" data-id="${t.id}" data-d="1" aria-label="সামনে">${STATUS[i + 1][1]} →</button>` : ''}</div></div>`).join('')}</div>`; }).join('')}</div>`;
    else if (TASKV === 'cal') body = calHtml();
    else body = `<div class="grid">${S.proj.map(p => { const ts = S.task.filter(t => t.proj === p.id), dn = ts.filter(t => t.done).length; return `<div class="card" style="border-top:5px solid ${esc(p.color)}"><h3><span>${esc(p.name)}</span><button class="ghost sm" data-act="editProj" data-id="${p.id}">বদলান</button></h3><p>${bn(ts.length - dn)}টি বাকি · ${bn(dn)}টি শেষ</p><div class="bar" style="margin:8px 0"><i class="ok" style="width:${ts.length ? dn / ts.length * 100 : 0}%"></i></div><button class="line sm" data-act="projFilter" data-name="${esc(p.name)}">কাজগুলো দেখুন</button></div>`; }).join('') || '<div class="empty">কোনো প্রজেক্ট নেই</div>'}</div><p style="margin-top:12px"><button data-act="newProj">+ প্রজেক্ট</button></p>`;
    return `<div class="vhead"><div><h1>কাজ</h1><p class="muted">আজ ${bn(doneToday)}টি শেষ · ${bn(open.length)}টি বাকি</p></div><div class="acts"><button data-act="newTask">+ কাজ</button></div></div>
    <form id="qaddF" style="display:flex;gap:8px;margin-bottom:14px"><input id="qadd" placeholder="দ্রুত লিখুন: কাল ৫টায় ডাক্তার !১ #বাড়ি" aria-label="দ্রুত কাজ যোগ"><button class="acc" type="submit">যোগ</button></form>
    <div class="seg" style="margin-bottom:12px">${[['today', 'আজ'], ['all', 'সব'], ['matrix', 'ম্যাট্রিক্স'], ['board', 'বোর্ড'], ['cal', 'ক্যালেন্ডার'], ['proj', 'প্রজেক্ট']].map(([k, l]) => `<button class="sm ${TASKV === k ? 'on' : ''}" data-act="taskView" data-v="${k}">${l}</button>`).join('')}</div>${body}`;
  },
  after() {
    $('#qaddF').onsubmit = e => {
      e.preventDefault(); const v = $('#qadd').value.trim(); if (!v) return;
      const p = parseTask(v); let pj = '';
      if (p.proj) { const ex = S.proj.find(x => x.name.toLowerCase() === p.proj.toLowerCase()); pj = ex ? ex.id : save('proj', {name: p.proj, color: PALETTE[S.proj.length % PALETTE.length]}).id; }
      save('task', {title: p.title || v, due: p.due, time: p.time, pr: p.pr || 4, proj: pj, status: 'todo', subs: []});
      toast('যোগ হয়েছে' + (p.due ? ': ' + dayLabel(p.due) + (p.time ? ' ' + bn(p.time) : '') : '')); render(); $('#qadd')?.focus();
    };
    const tq = $('#tq'); if (tq) tq.oninput = () => { TQ = tq.value; const pos = tq.selectionStart; render(); const n = $('#tq'); n.focus(); n.setSelectionRange(pos, pos); };
  }
};

/* ===== সময় ===== */
const tcat = id => byId('tcat', id);
const localISO = d => dstr(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
const tdt = s => new Date(s);
const tlMin = l => Math.max(0, (tdt(l.end) - tdt(l.start)) / 6e4);
function minOnDay(l, day) { const a = Math.max(tdt(l.start), new Date(day + 'T00:00')), b = Math.min(tdt(l.end), new Date(addDays(day, 1) + 'T00:00')); return Math.max(0, (b - a) / 6e4); }
function minByCat(from, to) { const o = {}; for (let d = from; d <= to; d = addDays(d, 1)) S.tl.forEach(l => { const m = minOnDay(l, d); if (m) o[l.cat] = (o[l.cat] || 0) + m; }); return o; }
function prodScore(from, to) { const o = minByCat(from, to); let p = 0, w = 0; Object.entries(o).forEach(([k, v]) => { const c = tcat(k); if (!c) return; if (+c.prod === 1) p += v; else if (+c.prod === -1) w += v; }); return {p, w, score: p + w ? p / (p + w) * 100 : null}; }
const focusMin = day => sum(S.tl.filter(l => l.focus && l.ok !== false && l.start.startsWith(day)), tlMin);
let TDAY = today();
ACT.tDay = d => { TDAY = +d.d ? addDays(TDAY, +d.d) : today(); render(); };
function tcatOpts() { return S.tcat.map(c => [c.id, c.name]); }
function tcatForm(c = {}) {
  form(c.id ? 'সময়ের ক্যাটাগরি বদলান' : 'নতুন সময়ের ক্যাটাগরি', [
    {k: 'name', l: 'নাম', req: 1}, {k: 'prod', l: 'ধরন', type: 'seg', opts: [['1', 'উৎপাদনশীল'], ['0', 'সাধারণ'], ['-1', 'অপচয়']]},
    {k: 'rate', l: 'ঘণ্টাপ্রতি আয় ৳ (ফ্রিল্যান্স হলে)', type: 'number', step: 'any'}, {k: 'color', l: 'রং', type: 'color', def: PALETTE[4]}
  ], {prod: '0', ...c, prod: String(c.prod ?? '0')}, o => save('tcat', {...c, ...o, prod: +o.prod}), {onDelete: c.id ? () => del('tcat', c.id) : null});
}
ACT.newTcat = () => tcatForm();
ACT.editTcat = d => tcatForm(byId('tcat', d.id));
ACT.tcats = () => openModal('সময়ের ক্যাটাগরি', S.tcat.map(c => `<div class="row" data-act="editTcatM" data-id="${c.id}" style="cursor:pointer"><span class="dot" style="background:${esc(c.color)}"></span><b class="grow">${esc(c.name)}</b><span class="tag ${+c.prod === 1 ? 'g' : +c.prod === -1 ? 'r' : ''}">${+c.prod === 1 ? 'উৎপাদনশীল' : +c.prod === -1 ? 'অপচয়' : 'সাধারণ'}</span>${c.rate ? `<span class="small">৳ ${fmtN(c.rate)}/ঘ</span>` : ''}</div>`).join('') + '<div class="mfoot"><button class="acc" data-act="newTcatM">+ ক্যাটাগরি</button></div>');
ACT.editTcatM = d => { closeModal(); tcatForm(byId('tcat', d.id)); };
ACT.newTcatM = () => { closeModal(); tcatForm(); };
ACT.startTimer = () => { const c = $('#tmCat')?.value, n = $('#tmNote')?.value || ''; if (!c) { toast('ক্যাটাগরি বাছুন'); return; } S.settings.timer = {cat: c, start: Date.now(), note: n}; saveSettings(); render(); };
ACT.stopTimer = () => { const t = S.settings.timer; if (!t) return; const s = new Date(t.start), e = new Date(); if (e - s >= 60000) save('tl', {cat: t.cat, start: localISO(s), end: localISO(e), note: t.note}); else toast('এক মিনিটের কম, সংরক্ষণ হয়নি'); S.settings.timer = null; saveSettings(); render(); };
function tlForm(l = {}) {
  const st = l.start ? l.start.split('T') : [TDAY, ''], en = l.end ? l.end.split('T') : [TDAY, ''];
  form(l.id ? 'সময়ের হিসাব বদলান' : 'সময় লিখুন', [
    {k: 'cat', l: 'কী করলেন', type: 'select', opts: tcatOpts()}, {k: 'date', l: 'তারিখ', type: 'date', req: 1},
    {k: 'from', l: 'শুরু', type: 'time', req: 1}, {k: 'to', l: 'শেষ', type: 'time', req: 1}, {k: 'note', l: 'নোট'}
  ], {cat: l.cat, date: st[0], from: st[1], to: en[1], note: l.note}, o => {
    const end = o.to <= o.from ? addDays(o.date, 1) : o.date;
    save('tl', {...l, cat: o.cat, start: o.date + 'T' + o.from, end: end + 'T' + o.to, note: o.note}); toast('সংরক্ষিত');
  }, {onDelete: l.id ? () => del('tl', l.id) : null});
}
ACT.newTl = () => tlForm();
ACT.editTl = d => tlForm(byId('tl', d.id));
function blockForm(b = {}) {
  form(b.id ? 'টাইম ব্লক বদলান' : 'টাইম ব্লক (পরিকল্পনা)', [
    {k: 'label', l: 'কী করবেন', req: 1}, {k: 'cat', l: 'ক্যাটাগরি', type: 'select', opts: tcatOpts()}, {k: 'date', l: 'তারিখ', type: 'date', def: TDAY},
    {k: 'start', l: 'শুরু', type: 'time', req: 1}, {k: 'end', l: 'শেষ', type: 'time', req: 1}, {k: 'daily', l: 'প্রতিদিন একই সময়ে', type: 'check'}
  ], b, o => save('block', {...b, ...o}), {onDelete: b.id ? () => del('block', b.id) : null});
}
ACT.newBlock = () => blockForm();
ACT.editBlock = d => blockForm(byId('block', d.id));
const blocksOn = d => S.block.filter(b => b.date === d || (b.daily && b.date <= d)).sort((a, b) => a.start.localeCompare(b.start));
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

/* পোমোডোরো ও ফোকাস গাছ */
const POMO = {phase: 'idle', end: 0, left: 0, startAt: 0, count: 0, dead: false, cat: '', focus: true, paused: false};
function pomoLen(ph) { return (ph === 'work' ? +S.settings.pomo.work || 25 : +S.settings.pomo.brk || 5) * 60000; }
ACT.pomoStart = () => {
  if (POMO.paused) { POMO.end = Date.now() + POMO.left; POMO.paused = false; render(); return; }
  POMO.cat = $('#pmCat')?.value || S.tcat.find(c => +c.prod === 1)?.id || ''; POMO.focus = $('#pmFocus')?.checked ?? true;
  POMO.phase = 'work'; POMO.dead = false; POMO.startAt = Date.now(); POMO.end = Date.now() + pomoLen('work'); render();
};
ACT.pomoPause = () => { if (POMO.phase === 'idle') return; POMO.left = POMO.end - Date.now(); POMO.paused = true; render(); };
ACT.pomoReset = () => { POMO.phase = 'idle'; POMO.paused = false; POMO.dead = false; render(); };
ACT.pomoSet = () => form('পোমোডোরো সময়', [{k: 'work', l: 'কাজের সময় (মিনিট)', type: 'number', def: 25}, {k: 'brk', l: 'বিরতি (মিনিট)', type: 'number', def: 5}], S.settings.pomo, o => { S.settings.pomo = {work: o.work || 25, brk: o.brk || 5}; saveSettings(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && POMO.phase === 'work' && !POMO.paused && POMO.focus && !POMO.dead) { POMO.dead = true; toast('আপনি অ্যাপ ছেড়ে গেছেন, গাছটি মরে গেছে'); } });
function pomoTick() {
  if (POMO.phase === 'idle' || POMO.paused) return;
  if (Date.now() >= POMO.end) {
    if (POMO.phase === 'work') {
      const s = new Date(POMO.startAt), e = new Date();
      if (POMO.cat) save('tl', {cat: POMO.cat, start: localISO(s), end: localISO(e), note: 'পোমোডোরো', focus: true, ok: !POMO.dead});
      POMO.count++; toast(POMO.dead ? 'সেশন শেষ, কিন্তু গাছ বাঁচেনি' : 'দারুণ! একটি গাছ বড় হয়েছে, এবার বিরতি');
      POMO.phase = 'break'; POMO.end = Date.now() + pomoLen('break');
    } else { POMO.phase = 'idle'; toast('বিরতি শেষ, আবার শুরু করুন'); }
    if (VIEW === 'time') render();
  }
}
function treeSvg(f, dead) {
  f = clamp(f, 0, 1); const h = 20 + 60 * f, r = 8 + 34 * f, leaf = dead ? '#8a7a5c' : '#0a7d43', trunk = dead ? '#6b6b66' : '#6b4a2b';
  return `<svg class="tree" viewBox="0 0 120 130" width="150" height="160" role="img" aria-label="${dead ? 'মরা গাছ' : 'ফোকাস গাছ'}"><rect x="0" y="118" width="120" height="12" fill="var(--plane)"/><rect x="${57}" y="${118 - h}" width="6" height="${h}" fill="${trunk}"/>${f > .05 ? `<circle cx="60" cy="${118 - h}" r="${r}" fill="${leaf}"/><circle cx="${60 - r * .6}" cy="${118 - h + r * .4}" r="${r * .6}" fill="${leaf}"/><circle cx="${60 + r * .6}" cy="${118 - h + r * .4}" r="${r * .6}" fill="${leaf}"/>` : ''}</svg>`;
}
function tickAll() {
  const t = S.settings.timer, el = $('#tmClock'); if (t && el) el.textContent = bn(clockStr(Date.now() - t.start));
  pomoTick();
  const pc = $('#pmClock'); if (pc && POMO.phase !== 'idle') { const left = POMO.paused ? POMO.left : POMO.end - Date.now(); pc.textContent = bn(clockStr(Math.max(0, left))); const tr = $('#pmTree'); if (tr && POMO.phase === 'work') tr.innerHTML = treeSvg(1 - left / pomoLen('work'), POMO.dead); }
}
const clockStr = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' : '') + pad(m) + ':' + pad(x); };
setInterval(tickAll, 1000);
V.time = {
  render() {
    const d = TDAY, t = S.settings.timer, logs = S.tl.filter(l => minOnDay(l, d) > 0).sort((a, b) => a.start.localeCompare(b.start));
    const seg = l => { const a = Math.max(tdt(l.start), new Date(d + 'T00:00')), b = Math.min(tdt(l.end), new Date(addDays(d, 1) + 'T00:00')), s = (a - new Date(d + 'T00:00')) / 6e4; return `<i title="${esc(tcat(l.cat)?.name || '')}" style="left:${s / 14.4}%;width:${(b - a) / 6e4 / 14.4}%;background:${esc(tcat(l.cat)?.color || '#888')}"></i>`; };
    const blocks = blocksOn(d), dayCats = minByCat(d, d), wk = minByCat(addDays(today(), -6), today()), ps = prodScore(addDays(today(), -6), today());
    const logged = sum(Object.values(dayCats)), m = curYM(), mc = minByCat(m + '-01', today());
    const earn = S.tcat.filter(c => +c.rate > 0).map(c => ({c, h: (mc[c.id] || 0) / 60})).filter(x => x.h > 0);
    const pomoOn = POMO.phase !== 'idle', left = POMO.paused ? POMO.left : POMO.end - Date.now();
    return `<div class="vhead"><div><h1>সময়</h1><p class="muted">কোথায় যাচ্ছে আপনার ২৪ ঘণ্টা</p></div><div class="acts"><button data-act="newTl">+ সময় লিখুন</button><button class="line" data-act="newBlock">+ টাইম ব্লক</button><button class="line" data-act="tcats">ক্যাটাগরি</button></div></div>
    <div class="grid two">
      <div class="card ink"><h3>টাইমার</h3>${t ? `<p class="muted">${esc(tcat(t.cat)?.name || '')}${t.note ? ' · ' + esc(t.note) : ''}</p><div class="timer" id="tmClock">${bn(clockStr(Date.now() - t.start))}</div><p style="margin-top:12px"><button class="acc" data-act="stopTimer">থামান ও সংরক্ষণ</button></p>`
        : `<div class="fgrid"><div><label for="tmCat">কী করছেন</label><select id="tmCat">${tcatOpts().map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select></div><div><label for="tmNote">নোট</label><input id="tmNote"></div></div><p style="margin-top:12px"><button class="acc" data-act="startTimer">শুরু করুন</button></p>`}</div>
      <div class="card accb" style="text-align:center"><h3>পোমোডোরো ও ফোকাস গাছ <button class="ghost sm" data-act="pomoSet">${bn(S.settings.pomo.work)}+${bn(S.settings.pomo.brk)} মি</button></h3>
        <div id="pmTree">${treeSvg(pomoOn && POMO.phase === 'work' ? 1 - left / pomoLen('work') : 0, POMO.dead)}</div>
        <div class="timer" id="pmClock" style="font-size:44px">${bn(clockStr(pomoOn ? Math.max(0, left) : pomoLen('work')))}</div>
        <p class="small">${POMO.phase === 'break' ? 'বিরতি চলছে' : POMO.phase === 'work' ? (POMO.dead ? 'গাছটি মরে গেছে, তবু শেষ করুন' : 'মনোযোগ দিন, অন্য ট্যাবে গেলে গাছ মরে যাবে') : 'আজ ফোকাস: ' + hrs(focusMin(today())) + ' · এই সেশনে ' + bn(POMO.count) + 'টি গাছ'}</p>
        ${!pomoOn ? `<div class="fgrid" style="text-align:left;margin:8px 0"><div><label for="pmCat">ক্যাটাগরি</label><select id="pmCat">${S.tcat.filter(c => +c.prod >= 0).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div><div style="align-self:end"><label class="check"><input type="checkbox" id="pmFocus" checked> ফোকাস মোড</label></div></div>` : ''}
        <p>${!pomoOn || POMO.paused ? `<button data-act="pomoStart">${POMO.paused ? 'চালু' : 'শুরু'}</button>` : `<button data-act="pomoPause">বিরতি দিন</button>`} ${pomoOn ? '<button class="line" data-act="pomoReset">বাতিল</button>' : ''}</p></div>
    </div>
    <div class="section"><h2>${dayLabel(d)} <span class="seg"><button class="line sm" data-act="tDay" data-d="-1">আগের দিন</button><button class="sm" data-act="tDay" data-d="0">আজ</button><button class="line sm" data-act="tDay" data-d="1">পরের দিন</button></span></h2>
      <p class="small muted">পরিকল্পনা (টাইম ব্লক)</p><div class="tline" style="height:20px">${blocks.map(b => { const s = hm(b.start), e = hm(b.end) > s ? hm(b.end) : 1440; return `<i title="${esc(b.label)}" style="left:${s / 14.4}%;width:${(e - s) / 14.4}%;background:${esc(tcat(b.cat)?.color || '#888')};opacity:.55"></i>`; }).join('')}</div>
      <p class="small muted" style="margin-top:8px">যা আসলে হলো (মোট ${hrs(logged)} লেখা)</p><div class="tline">${logs.map(seg).join('')}</div><div class="tticks">${[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => `<span>${bn(h)}</span>`).join('')}</div>
      <div class="grid two" style="margin-top:14px"><div>${bars(Object.entries(dayCats).map(([k, v]) => ({l: tcat(k)?.name || '?', v, c: tcat(k)?.color, dot: 1})).sort((a, b) => b.v - a.v), hrs)}</div>
      <div>${logs.map(l => `<div class="row" data-act="editTl" data-id="${l.id}" style="cursor:pointer"><span class="dot" style="background:${esc(tcat(l.cat)?.color || '#888')}"></span><span class="grow"><b>${esc(tcat(l.cat)?.name || '')}</b> ${l.focus ? '<span class="tag g">ফোকাস</span>' : ''}<br><span class="small muted">${bn(l.start.slice(11))}–${bn(l.end.slice(11))}${l.note ? ' · ' + esc(l.note) : ''}</span></span><span class="num small">${hrs(tlMin(l))}</span></div>`).join('') || '<div class="empty">এই দিনে কিছু লেখা নেই</div>'}
      ${blocks.length ? `<h3 style="margin-top:14px">টাইম ব্লক</h3>${blocks.map(b => `<div class="row" data-act="editBlock" data-id="${b.id}" style="cursor:pointer"><span class="grow">${bn(b.start)}–${bn(b.end)} <b>${esc(b.label)}</b></span>${b.daily ? '<span class="tag">প্রতিদিন</span>' : ''}</div>`).join('')}` : ''}</div></div></div>
    <div class="grid two section">
      <div class="card"><h3>গত ৭ দিন</h3><p>উৎপাদনশীল <b>${hrs(ps.p)}</b> · অপচয় <b class="exp">${hrs(ps.w)}</b> · স্কোর <b>${ps.score == null ? '—' : pct(ps.score)}</b></p>${bars(Object.entries(wk).map(([k, v]) => ({l: tcat(k)?.name || '?', v, c: tcat(k)?.color, dot: 1})).sort((a, b) => b.v - a.v), hrs)}</div>
      <div class="card"><h3>ঘণ্টাপ্রতি আয় (${monthName(m)})</h3>${earn.length ? earn.map(x => `<div class="row"><b class="grow">${esc(x.c.name)}</b><span class="small">${bn(x.h.toFixed(1))} ঘ × ৳ ${fmtN(x.c.rate)}</span><b class="num inc">${money(x.h * x.c.rate)}</b></div>`).join('') + `<p><b>মোট ${money(sum(earn, x => x.h * x.c.rate))}</b></p>` : '<p class="muted">ফ্রিল্যান্স বা ঘণ্টাভিত্তিক কাজের ক্যাটাগরিতে "ঘণ্টাপ্রতি আয়" দিলে এখানে হিসাব দেখাবে।</p>'}</div>
    </div>`;
  }
};

/* ===== অভ্যাস ===== */
const PRAYERS = ['ফজর', 'যোহর', 'আসর', 'মাগরিব', 'এশা'];
const bits = n => { let c = 0; n = +n || 0; while (n) { c += n & 1; n >>= 1; } return c; };
function habDone(h, d) { const v = (h.days || {})[d]; if (h.kind === 'num') return +v >= (+h.target || 1); if (h.kind === 'prayer') return bits(v) === 5; if (h.kind === 'quit') return !v && d >= (h.start || h.c); return +v > 0; }
function habLevel(h, d) { const v = (h.days || {})[d]; if (!v) return 0; if (h.kind === 'num') return clamp(Math.ceil(+v / (+h.target || 1) * 3), 1, 3); if (h.kind === 'prayer') return clamp(Math.ceil(bits(v) / 5 * 3), 1, 3); if (h.kind === 'quit') return 0; return 3; }
function streak(h) {
  if (h.kind === 'quit') { const rel = Object.keys(h.days || {}).filter(k => h.days[k]).sort().pop(); return diffDays(rel || h.start || h.c, today()); }
  if (h.freq === 'weekly') { let n = 0, wEnd = today(); const wt = +h.wtarget || 3; for (let i = 0; i < 104; i++) { let c = 0; for (let k = 0; k < 7; k++) if (habDone(h, addDays(wEnd, -k))) c++; if (c >= wt) n++; else if (i > 0) break; wEnd = addDays(wEnd, -7); } return n; }
  let d = today(), n = 0; if (!habDone(h, d)) d = addDays(d, -1);
  while (habDone(h, d) && n < 3650) { n++; d = addDays(d, -1); } return n;
}
function bestStreak(h) { if (h.kind === 'quit') return streak(h); const ks = Object.keys(h.days || {}).sort(); if (!ks.length) return 0; let best = 0, cur = 0, d = ks[0]; const end = today(); while (d <= end) { if (habDone(h, d)) { cur++; best = Math.max(best, cur); } else cur = 0; d = addDays(d, 1); } return best; }
function habForm(h = {}) {
  form(h.id ? 'অভ্যাস বদলান' : 'নতুন অভ্যাস', [
    {k: 'name', l: 'নাম', req: 1, ph: 'যেমন বই পড়া, ব্যায়াম, পানি খাওয়া'},
    {k: 'kind', l: 'ধরন', type: 'seg', opts: [['bool', 'হ্যাঁ/না'], ['num', 'সংখ্যা'], ['quit', 'খারাপ অভ্যাস ছাড়া']]},
    {k: 'target', l: 'দৈনিক লক্ষ্য', type: 'number', def: 8, show: v => v.kind === 'num'}, {k: 'unit', l: 'একক', ph: 'গ্লাস, পৃষ্ঠা, মিনিট', show: v => v.kind === 'num'},
    {k: 'freq', l: 'কত ঘন ঘন', type: 'seg', opts: [['daily', 'প্রতিদিন'], ['weekly', 'সপ্তাহে কয়েকবার']], show: v => v.kind !== 'quit'},
    {k: 'wtarget', l: 'সপ্তাহে কতবার', type: 'number', def: 3, show: v => v.freq === 'weekly' && v.kind !== 'quit'},
    {k: 'start', l: 'কবে থেকে ছেড়েছেন', type: 'date', def: today(), show: v => v.kind === 'quit'},
    {k: 'area', l: 'জীবনের কোন ক্ষেত্র', type: 'select', opts: [['', '—'], ...AREAS.map(a => [a, a])]},
    {k: 'color', l: 'রং', type: 'color', def: PALETTE[3]}
  ], {kind: 'bool', freq: 'daily', ...h}, o => save('hab', {...h, ...o, days: h.days || {}}), {onDelete: h.id ? () => del('hab', h.id) : null});
}
ACT.newHab = () => habForm();
ACT.editHab = d => habForm(byId('hab', d.id));
ACT.habPreset = () => openModal('তৈরি অভ্যাস', `<div class="chips">${[['বই পড়া', 'num', 20, 'পৃষ্ঠা'], ['পানি খাওয়া', 'num', 8, 'গ্লাস'], ['ব্যায়াম', 'bool'], ['মেডিটেশন', 'bool'], ['কুরআন তিলাওয়াত', 'bool'], ['১১টার আগে ঘুম', 'bool'], ['ইংরেজি শেখা', 'num', 30, 'মিনিট'], ['হাঁটা', 'num', 5000, 'কদম'], ['ধূমপান ছাড়া', 'quit'], ['সোশ্যাল মিডিয়া কমানো', 'quit']].map(p => `<button data-act="addPreset" data-p="${esc(JSON.stringify(p))}">${esc(p[0])}</button>`).join('')}</div>`);
ACT.addPreset = d => { const [name, kind, target, unit] = JSON.parse(d.p); save('hab', {name, kind, target, unit, freq: 'daily', start: today(), color: PALETTE[(S.hab.length + 2) % PALETTE.length], days: {}}); toast(name + ' যোগ হয়েছে'); closeModal(); render(); };
ACT.habTog = d => { const h = byId('hab', d.id), day = d.day || today(); h.days = {...(h.days || {})}; if (h.days[day]) delete h.days[day]; else h.days[day] = 1; save('hab', h); render(); };
ACT.habInc = d => { const h = byId('hab', d.id), day = today(); h.days = {...(h.days || {})}; const v = Math.max(0, (+h.days[day] || 0) + +d.dlt); if (v) h.days[day] = v; else delete h.days[day]; save('hab', h); render(); };
ACT.habSlip = d => { const h = byId('hab', d.id); ask('আজ আবার হয়ে গেছে? স্ট্রিক শূন্য থেকে শুরু হবে।', () => { h.days = {...(h.days || {}), [today()]: 1}; save('hab', h); render(); }, 'হ্যাঁ, আবার শুরু করব'); };
ACT.prayer = d => {
  let h = S.hab.find(x => x.kind === 'prayer'); if (!h) h = save('hab', {name: 'পাঁচ ওয়াক্ত নামাজ', kind: 'prayer', freq: 'daily', color: PALETTE[3], days: {}, area: 'আধ্যাত্মিকতা'});
  const day = d.day || today(); h.days = {...(h.days || {})}; const v = (+h.days[day] || 0) ^ (1 << +d.i); if (v) h.days[day] = v; else delete h.days[day]; save('hab', h); render();
};
function prayerCard(day = today()) {
  if (!S.settings.prayer) return '';
  const h = S.hab.find(x => x.kind === 'prayer'), v = +(h?.days || {})[day] || 0;
  return `<div class="card"><h3>নামাজ <span class="small muted">${bn(bits(v))}/৫${h ? ' · স্ট্রিক ' + bn(streak(h)) + ' দিন' : ''}</span></h3><div class="chips">${PRAYERS.map((p, i) => `<button class="${v & (1 << i) ? 'on' : ''}" data-act="prayer" data-i="${i}" data-day="${day}">${p}</button>`).join('')}</div></div>`;
}
function heat(h, weeks = 26) {
  const end = today(); let start = addDays(end, -(weeks * 7 - 1)); start = addDays(start, -pd(start).getDay());
  let s = ''; for (let d = start; d <= end; d = addDays(d, 1)) { const l = h.kind === 'quit' ? ((h.days || {})[d] ? 0 : (d >= (h.start || h.c) ? 3 : 0)) : habLevel(h, d); s += `<i class="l${l}" title="${d}"${h.kind === 'quit' && (h.days || {})[d] ? ' style="background:var(--exp)"' : ''}></i>`; }
  return `<div class="heat">${s}</div>`;
}
function habCtl(h) {
  const v = (h.days || {})[today()];
  if (h.kind === 'num') return `<div class="seg"><button class="line sm" data-act="habInc" data-id="${h.id}" data-dlt="-1" aria-label="কমান">−</button><button class="sm ${habDone(h, today()) ? 'acc' : 'line'}" data-act="habInc" data-id="${h.id}" data-dlt="1">${bn(+v || 0)}/${bn(h.target)} ${esc(h.unit || '')} +</button></div>`;
  if (h.kind === 'quit') return `<button class="line sm" data-act="habSlip" data-id="${h.id}">আবার হয়ে গেছে</button>`;
  return `<button class="sm ${v ? 'acc' : 'line'}" data-act="habTog" data-id="${h.id}" style="min-width:96px">${v ? 'হয়েছে' : 'টিক দিন'}</button>`;
}
function week7(h) { let s = ''; for (let i = 6; i >= 0; i--) { const d = addDays(today(), -i); s += `<i class="${h.kind === 'quit' ? ((h.days || {})[d] ? 'x' : (d >= (h.start || h.c) ? 'd' : '')) : habDone(h, d) ? 'd' : ''}" title="${WD[pd(d).getDay()]}"></i>`; } return `<div class="week">${s}</div>`; }
function xpInfo() {
  const hab = sum(S.hab, h => Object.keys(h.days || {}).filter(d => h.kind !== 'quit' && habDone(h, d)).length) + sum(S.hab.filter(h => h.kind === 'quit'), h => Math.max(0, streak(h)));
  const tasks = S.task.filter(t => t.done).length + sum(S.task, t => (t.log || []).length);
  const focus = sum(S.tl.filter(l => l.focus && l.ok !== false), tlMin), moods = S.mood.length;
  const xp = hab * 10 + tasks * 15 + Math.floor(focus / 5) * 5 + moods * 5;
  const lvl = Math.floor(Math.sqrt(xp / 60)) + 1, cur = 60 * (lvl - 1) ** 2, nxt = 60 * lvl ** 2;
  const maxStreak = Math.max(0, ...S.hab.filter(h => h.kind !== 'quit').map(bestStreak));
  const badges = [
    ['প্রথম পদক্ষেপ', xp > 0], ['৭ দিনের স্ট্রিক', maxStreak >= 7], ['৩০ দিনের স্ট্রিক', maxStreak >= 30], ['১০০ দিনের স্ট্রিক', maxStreak >= 100],
    ['১০টি কাজ শেষ', tasks >= 10], ['১০০টি কাজ শেষ', tasks >= 100], ['১০ ঘণ্টা ফোকাস', focus >= 600], ['৫০ ঘণ্টা ফোকাস', focus >= 3000],
    ['৩০ দিন ডায়েরি', moods >= 30], ['বাজেট শুরু', S.bud.length > 0], ['সঞ্চয় লক্ষ্য পূরণ', S.goal.some(g => goalSaved(g) >= g.target && g.target > 0)], ['নো-স্পেন্ড সপ্তাহ', (() => { for (let i = 0; i < 7; i++) { const d = addDays(today(), -i); if (S.tx.some(t => t.kind === 'exp' && t.date === d)) return false; } return S.tx.length > 0; })()]
  ];
  return {xp, lvl, p: (xp - cur) / (nxt - cur) * 100, nxt, badges, tasks, focus};
}
V.habits = {
  render() {
    const list = S.hab.filter(h => h.kind !== 'prayer'), x = xpInfo(), pr = S.hab.find(h => h.kind === 'prayer');
    const doneToday = list.filter(h => h.kind !== 'quit' && habDone(h, today())).length, totalToday = list.filter(h => h.kind !== 'quit' && h.freq !== 'weekly').length;
    return `<div class="vhead"><div><h1>অভ্যাস</h1><p class="muted">আজ ${bn(doneToday)}/${bn(totalToday)}টি দৈনিক অভ্যাস হয়েছে</p></div><div class="acts"><button data-act="newHab">+ অভ্যাস</button><button class="line" data-act="habPreset">তৈরি তালিকা থেকে</button></div></div>
    <div class="grid two" style="margin-bottom:20px"><div class="card ink"><h3>লেভেল ${bn(x.lvl)} <span class="small muted">${fmtN(x.xp)} XP</span></h3><div class="bar" style="background:#3d3d39"><i style="width:${x.p}%;background:var(--acc)"></i></div><p class="small muted" style="margin-top:6px">পরের লেভেল ${fmtN(x.nxt)} XP-তে। অভ্যাসে ১০, কাজে ১৫, প্রতি ৫ মিনিট ফোকাসে ৫, ডায়েরিতে ৫ XP।</p>
      <div class="chips" style="margin-top:10px">${x.badges.map(([n, ok]) => `<span class="tag ${ok ? 'y' : ''}" style="${ok ? '' : 'opacity:.75'}">${n}</span>`).join('')}</div></div>${prayerCard()}</div>
    ${list.map(h => `<div class="row" style="align-items:center"><span class="dot" style="background:${esc(h.color)};height:36px;width:6px"></span><div class="grow" data-act="habDetail" data-id="${h.id}" style="cursor:pointer"><b>${esc(h.name)}</b><br><span class="small muted">${h.kind === 'quit' ? 'ছাড়ার ' + bn(streak(h)) + ' দিন' : h.freq === 'weekly' ? 'সপ্তাহে ' + bn(h.wtarget) + 'বার · ' + bn(streak(h)) + ' সপ্তাহ টানা' : 'স্ট্রিক ' + bn(streak(h)) + ' দিন · সেরা ' + bn(bestStreak(h))}</span></div>${week7(h)}${habCtl(h)}</div>`).join('') || '<div class="empty">কোনো অভ্যাস নেই। "তৈরি তালিকা থেকে" দিয়ে দ্রুত শুরু করুন।</div>'}
    ${pr ? `<div class="section"><h2>নামাজের হিটম্যাপ</h2>${heat(pr)}</div>` : ''}`;
  }
};
ACT.habDetail = d => {
  const h = byId('hab', d.id), ks = Object.keys(h.days || {}), last30 = Array.from({length: 30}, (_, i) => addDays(today(), -i)).filter(x => habDone(h, x)).length;
  openModal(h.name, `<div class="kpis"><div class="kpi hi"><div class="l">${h.kind === 'quit' ? 'ছাড়ার দিন' : 'বর্তমান স্ট্রিক'}</div><div class="v">${bn(streak(h))}</div></div><div class="kpi"><div class="l">সেরা</div><div class="v">${bn(bestStreak(h))}</div></div><div class="kpi"><div class="l">গত ৩০ দিন</div><div class="v">${h.kind === 'quit' ? bn(ks.filter(k => h.days[k] && k >= addDays(today(), -29)).length) + ' বার' : pct(last30 / 30 * 100)}</div></div></div>
  <h3>শেষ ছয় মাস</h3>${heat(h)}<h3 style="margin-top:14px">গত কয়েক দিন ঠিক করুন</h3><div class="chips">${Array.from({length: 7}, (_, i) => addDays(today(), -i - 1)).map(x => `<button class="${(h.days || {})[x] ? 'on' : ''}" data-act="habFix" data-id="${h.id}" data-day="${x}">${WD[pd(x).getDay()]} ${bn(+x.slice(8))}</button>`).join('')}</div>
  <div class="mfoot"><button class="line" data-act="editHabM" data-id="${h.id}">বদলান</button></div>`);
};
ACT.habFix = d => { const h = byId('hab', d.id); h.days = {...(h.days || {})}; if (h.days[d.day]) delete h.days[d.day]; else h.days[d.day] = h.kind === 'num' ? (+h.target || 1) : 1; save('hab', h); ACT.habDetail({id: h.id}); render(); };
ACT.editHabM = d => { closeModal(); habForm(byId('hab', d.id)); };

/* ===== মুড, ডায়েরি, স্বাস্থ্য ===== */
const MOODS = [[1, 'খুব খারাপ'], [2, 'খারাপ'], [3, 'মোটামুটি'], [4, 'ভালো'], [5, 'দারুণ']];
const face = v => `<svg class="face" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="${MOODC[v]}"/><g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M14 15.5v1.5M26 15.5v1.5"/><path d="${{1: 'M12 29q8-9 16 0', 2: 'M13 28q7-5 14 0', 3: 'M13 26h14', 4: 'M13 24q7 6 14 0', 5: 'M11 23q9 12 18 0z'}[v]}"/></g></svg>`;
const MOODC = {1: '#c62f2a', 2: '#e07b00', 3: '#6b6b66', 4: '#2f6fd1', 5: '#0a7d43'};
let MDAY = today(), JQ = '';
const moodOf = d => S.mood.find(m => m.date === d);
ACT.mDay = d => { MDAY = +d.d ? addDays(MDAY, +d.d) : today(); render(); };
ACT.pickMood = d => { $$('#moodPick button').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); };
ACT.saveMood = () => {
  const v = $('#moodPick button.on')?.dataset.v; if (!v) { toast('মুড বাছুন'); return; }
  const n = id => { const x = $('#' + id).value; return x === '' ? '' : +toEn(x); };
  const ex = moodOf(MDAY) || {id: 'md-' + MDAY};
  save('mood', {...ex, date: MDAY, mood: +v, acts: $$('#mActs button.on').map(b => b.dataset.v), sleep: n('mSleep'), water: n('mWater'), weight: n('mWeight'), exer: n('mExer'), grat: $('#mGrat').value.trim(), note: $('#mNote').value.trim()});
  toast('আজকের ডায়েরি সংরক্ষিত'); render();
};
ACT.togChip = (d, el) => el.classList.toggle('on');
ACT.editActs = () => form('এক্টিভিটির তালিকা', [{k: 'acts', l: 'কমা দিয়ে লিখুন', type: 'textarea'}], {acts: S.settings.moodActs.join(', ')}, o => { S.settings.moodActs = o.acts.split(/[,،]/).map(s => s.trim()).filter(Boolean); saveSettings(); });
function moodInsights() {
  const days = S.mood.filter(m => m.mood); if (days.length < 6) return [];
  const avg = a => a.length ? sum(a, m => m.mood) / a.length : 0, base = avg(days), out = [];
  const factors = [...new Set(days.flatMap(m => m.acts || []))].map(a => [a, m => (m.acts || []).includes(a)]);
  S.hab.filter(h => h.kind !== 'quit').forEach(h => factors.push([h.name + ' (অভ্যাস)', m => habDone(h, m.date)]));
  factors.push(['৭ ঘণ্টার বেশি ঘুম', m => +m.sleep >= 7], ['ব্যায়াম ২০+ মিনিট', m => +m.exer >= 20], ['কোনো খরচ নেই এমন দিন', m => !S.tx.some(t => t.kind === 'exp' && t.date === m.date)]);
  for (const [l, f] of factors) { const y = days.filter(f), n = days.filter(m => !f(m)); if (y.length >= 3 && n.length >= 3) { const dlt = (avg(y) - avg(n)) / (avg(n) || 1) * 100; if (Math.abs(dlt) >= 5) out.push({l, dlt, n: y.length}); } }
  return out.sort((a, b) => Math.abs(b.dlt) - Math.abs(a.dlt)).slice(0, 8).concat([]).map(x => ({...x, base}));
}
V.mood = {
  render() {
    const m = moodOf(MDAY) || {}, last = Array.from({length: 30}, (_, i) => addDays(today(), -29 + i)), ins = moodInsights();
    const wts = S.mood.filter(x => x.weight !== '' && x.weight != null).sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
    const q = toEn(JQ).toLowerCase(), jr = S.mood.filter(x => (x.note || x.grat) && (!q || ((x.note || '') + ' ' + (x.grat || '')).toLowerCase().includes(q))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
    const avg7 = (() => { const a = S.mood.filter(x => x.date > addDays(today(), -7) && x.mood); return a.length ? sum(a, x => x.mood) / a.length : 0; })();
    return `<div class="vhead"><div><h1>মন ও স্বাস্থ্য</h1><p class="muted">গত ৭ দিনের গড় মুড ${avg7 ? bn(avg7.toFixed(1)) + '/৫' : '—'}</p></div><div class="acts"><span class="seg"><button class="line sm" data-act="mDay" data-d="-1">আগের দিন</button><button class="sm" data-act="mDay" data-d="0">${dayLabel(MDAY)}</button><button class="line sm" data-act="mDay" data-d="1">পরের দিন</button></span></div></div>
    <div class="card">
      <h3>আজ কেমন কাটল?</h3><div class="mood" id="moodPick">${MOODS.map(([v, l]) => `<button class="${m.mood === v ? 'on' : ''}" data-act="pickMood" data-v="${v}" >${face(v)}${l}</button>`).join('')}</div>
      <h3 style="margin-top:14px">কী কী করলেন <button class="ghost sm" data-act="editActs">তালিকা বদলান</button></h3><div class="chips" id="mActs">${S.settings.moodActs.map(a => `<button class="${(m.acts || []).includes(a) ? 'on' : ''}" data-act="togChip" data-v="${esc(a)}">${esc(a)}</button>`).join('')}</div>
      <div class="fgrid" style="margin-top:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))"><div><label for="mSleep">ঘুম (ঘণ্টা)</label><input id="mSleep" inputmode="decimal" value="${esc(m.sleep ?? '')}"></div><div><label for="mWater">পানি (গ্লাস)</label><input id="mWater" inputmode="decimal" value="${esc(m.water ?? '')}"></div><div><label for="mWeight">ওজন (কেজি)</label><input id="mWeight" inputmode="decimal" value="${esc(m.weight ?? '')}"></div><div><label for="mExer">ব্যায়াম (মিনিট)</label><input id="mExer" inputmode="decimal" value="${esc(m.exer ?? '')}"></div>
      <div class="full"><label for="mGrat">আজ যে জন্য কৃতজ্ঞ</label><input id="mGrat" value="${esc(m.grat || '')}"></div><div class="full"><label for="mNote">ডায়েরি: আজ কী হলো, কী শিখলাম</label><textarea id="mNote">${esc(m.note || '')}</textarea></div></div>
      <p style="margin-top:12px"><button class="acc" data-act="saveMood">সংরক্ষণ</button></p></div>
    <div class="grid two section">
      <div class="card"><h3>গত ৩০ দিনের মুড</h3><div class="cols" style="height:140px">${last.map(d => { const x = moodOf(d); return `<div class="c" title="${d}"><i style="height:${x ? x.mood * 20 : 0}%;background:${x ? MOODC[x.mood] : 'transparent'}"></i></div>`; }).join('')}</div><div class="clabels"><span>${dateBn(last[0])}</span><span style="text-align:right">আজ</span></div></div>
      <div class="card"><h3>কী আপনার মন ভালো রাখে</h3>${ins.length ? ins.map(x => `<div class="row"><span class="grow">যেদিন <b>${esc(x.l)}</b></span><b class="${x.dlt > 0 ? 'inc' : 'exp'}">মুড ${pct(Math.abs(x.dlt))} ${x.dlt > 0 ? 'ভালো' : 'খারাপ'}</b></div>`).join('') : '<p class="muted">অন্তত ৬ দিন মুড আর এক্টিভিটি লিখলে এখানে দেখাবে কোন কাজ বা অভ্যাস আপনার মন ভালো রাখে।</p>'}</div>
      <div class="card"><h3>ওজন</h3>${wts.length >= 2 ? (() => { const mn = Math.min(...wts.map(w => +w.weight)) - 1, mx = Math.max(...wts.map(w => +w.weight)) + 1; return `<div class="cols" style="height:120px">${wts.map(w => `<div class="c" title="${w.date}: ${w.weight}"><i class="k" style="height:${((+w.weight - mn) / (mx - mn) * 100).toFixed(0)}%"></i></div>`).join('')}</div><p class="small">${bn(wts[0].weight)} → <b>${bn(wts[wts.length - 1].weight)} কেজি</b></p>`; })() : '<p class="muted">অন্তত দুই দিন ওজন লিখলে গ্রাফ দেখাবে</p>'}</div>
      <div class="card"><h3>গত ৭ দিনের গড়</h3>${(() => { const a = S.mood.filter(x => x.date > addDays(today(), -7)); const av = k => { const v = a.filter(x => x[k] !== '' && x[k] != null); return v.length ? sum(v, x => x[k]) / v.length : null; }; return [['ঘুম', av('sleep'), 'ঘণ্টা'], ['পানি', av('water'), 'গ্লাস'], ['ব্যায়াম', av('exer'), 'মিনিট']].map(([l, v, u]) => `<div class="brow"><span>${l}</span><span></span><b>${v == null ? '—' : bn(v.toFixed(1)) + ' ' + u}</b></div>`).join(''); })()}</div>
    </div>
    <div class="section"><h2>ডায়েরি</h2><input id="jq" value="${esc(JQ)}" placeholder="ডায়েরিতে খুঁজুন" aria-label="ডায়েরিতে খুঁজুন" style="margin-bottom:10px">${jr.map(x => `<div class="row" style="display:block"><b>${dayLabel(x.date)}</b> <span class="tag" style="background:${MOODC[x.mood]};color:#fff">${MOODS[x.mood - 1]?.[1] || ''}</span>${x.grat ? `<p class="small"><b>কৃতজ্ঞতা:</b> ${esc(x.grat)}</p>` : ''}${x.note ? `<p style="white-space:pre-wrap">${esc(x.note)}</p>` : ''}</div>`).join('') || '<div class="empty">কোনো লেখা নেই</div>'}</div>`;
  },
  after() { const j = $('#jq'); if (j) j.onchange = () => { JQ = j.value; render(); }; }
};

/* ===== জীবনের লক্ষ্য, জীবনের চাকা, রিভিউ ===== */
const quarter = (d = today()) => d.slice(0, 4) + '-Q' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1);
function lgForm(g = {}) {
  form(g.id ? 'লক্ষ্য বদলান' : 'নতুন জীবনের লক্ষ্য', [
    {k: 'title', l: 'লক্ষ্য', req: 1, ph: 'যেমন এই বছর ইংরেজিতে সাবলীল হব'}, {k: 'area', l: 'ক্ষেত্র', type: 'select', opts: AREAS.map(a => [a, a])},
    {k: 'by', l: 'কবের মধ্যে', type: 'date'}, {k: 'res', l: 'এটি এই বছরের রেজোলিউশন', type: 'check'},
    {k: 'ms', l: 'মাইলস্টোন (ছোট ধাপ)', type: 'subs'}, {k: 'why', l: 'কেন এটা জরুরি', type: 'textarea'}
  ], {area: AREAS[0], ...g}, o => save('lg', {...g, ...o, year: g.year || today().slice(0, 4)}), {onDelete: g.id ? () => del('lg', g.id) : null});
}
ACT.newLg = () => lgForm();
ACT.editLg = d => lgForm(byId('lg', d.id));
ACT.msTog = d => { const g = byId('lg', d.id); g.ms = (g.ms || []).map((m, i) => i === +d.i ? {...m, d: !m.d} : m); save('lg', g); render(); };
ACT.wheel = () => {
  const last = [...S.wheel].sort((a, b) => b.date.localeCompare(a.date))[0];
  form('জীবনের চাকা: আজকের মূল্যায়ন', AREAS.map((a, i) => ({k: 'a' + i, l: a + ' (১–১০)', type: 'number', def: last ? last.s[i] : 5})), {}, o => { save('wheel', {date: today(), s: AREAS.map((_, i) => clamp(+o['a' + i] || 0, 0, 10))}); toast('সংরক্ষিত'); });
};
ACT.review = d => {
  const r = d.id ? byId('review', d.id) : {period: quarter()};
  form('ত্রৈমাসিক রিভিউ: ' + r.period, [{k: 'good', l: 'এই সময়ে কী ভালো হলো', type: 'textarea'}, {k: 'improve', l: 'কোথায় উন্নতি দরকার', type: 'textarea'}, {k: 'focus', l: 'পরের তিন মাসের ফোকাস', type: 'textarea'}], r, o => save('review', {...r, ...o}), {onDelete: r.id ? () => del('review', r.id) : null});
};
function radar(cur, prev) {
  const N = 8, R = 110, cx = 160, cy = 150, pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [cx + Math.cos(a) * R * v / 10, cy + Math.sin(a) * R * v / 10]; };
  const poly = s => s.map((v, i) => pt(i, v).map(n => n.toFixed(1)).join(',')).join(' ');
  return `<svg viewBox="0 0 320 300" style="width:100%;max-width:420px;display:block;margin:0 auto" role="img" aria-label="জীবনের চাকা">${[2, 4, 6, 8, 10].map(l => `<polygon points="${poly(Array(N).fill(l))}" fill="none" stroke="var(--line)"/>`).join('')}
  ${prev ? `<polygon points="${poly(prev)}" fill="none" stroke="var(--muted)" stroke-dasharray="4 3" stroke-width="2"/>` : ''}<polygon points="${poly(cur)}" fill="#ffc52e" fill-opacity=".55" stroke="var(--ink)" stroke-width="2"/>
  ${AREAS.map((a, i) => { const [x, y] = pt(i, 12.6); return `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" font-size="12" text-anchor="middle" dominant-baseline="middle" fill="currentColor">${esc(a)} ${bn(cur[i])}</text>`; }).join('')}</svg>`;
}
V.life = {
  render() {
    const ws = [...S.wheel].sort((a, b) => b.date.localeCompare(a.date)), yr = today().slice(0, 4);
    const card = g => { const ms = g.ms || [], dn = ms.filter(m => m.d).length, p = ms.length ? dn / ms.length * 100 : 0, lt = S.task.filter(t => t.lg === g.id); return `<div class="card"><h3><span data-act="editLg" data-id="${g.id}" style="cursor:pointer">${esc(g.title)}</span>${g.res ? '<span class="tag y">রেজোলিউশন ' + bn(g.year || yr) + '</span>' : ''}</h3><p class="small muted">${esc(g.area)}${g.by ? ' · ' + dateBn(g.by) + ' এর মধ্যে' : ''}${lt.length ? ' · ' + bn(lt.filter(t => t.done).length) + '/' + bn(lt.length) + ' কাজ' : ''}</p><div class="bar" style="margin:8px 0"><i class="ok" style="width:${p}%"></i></div>${ms.map((m, i) => `<label class="check"><input type="checkbox" ${m.d ? 'checked' : ''} data-act="msTog" data-id="${g.id}" data-i="${i}"> ${esc(m.x)}</label>`).join('')}${g.why ? `<p class="small muted" style="margin-top:6px">${esc(g.why)}</p>` : ''}</div>`; };
    return `<div class="vhead"><div><h1>জীবনের লক্ষ্য</h1><p class="muted">বড় লক্ষ্য → মাইলস্টোন → দৈনিক কাজ</p></div><div class="acts"><button data-act="newLg">+ লক্ষ্য</button><button class="line" data-act="wheel">জীবনের চাকা মূল্যায়ন</button><button class="line" data-act="review">ত্রৈমাসিক রিভিউ</button></div></div>
    <div class="grid two"><div class="card plane"><h3>জীবনের চাকা ${ws[0] ? '<span class="small muted">' + dateBn(ws[0].date) + '</span>' : ''}</h3>${ws[0] ? radar(ws[0].s, ws[1]?.s) + (ws[1] ? `<p class="small muted">ড্যাশ লাইন: আগের মূল্যায়ন (${dateBn(ws[1].date)})</p>` : '') + `<p class="small">সবচেয়ে মনোযোগ দরকার: <b>${esc(AREAS[ws[0].s.indexOf(Math.min(...ws[0].s))])}</b></p>` : '<p>জীবনের ৮টি ক্ষেত্রে নিজেকে ১ থেকে ১০ নম্বর দিন। মাসে একবার করলে দেখবেন কোথায় ভারসাম্য নেই।</p><button data-act="wheel">মূল্যায়ন শুরু</button>'}</div>
    <div><h2 style="margin-bottom:10px">এই বছরের রেজোলিউশন</h2>${S.lg.filter(g => g.res && (g.year || yr) === yr).map(card).join('') || '<div class="empty">লক্ষ্য যোগ করার সময় "রেজোলিউশন" টিক দিন</div>'}</div></div>
    <div class="section"><h2>সব লক্ষ্য</h2><div class="grid">${S.lg.filter(g => !(g.res && (g.year || yr) === yr)).map(card).join('') || '<div class="empty">কোনো লক্ষ্য নেই</div>'}</div></div>
    <div class="section"><h2>রিভিউ</h2>${S.review.sort((a, b) => b.period.localeCompare(a.period)).map(r => `<div class="row" data-act="review" data-id="${r.id}" style="display:block;cursor:pointer"><b>${esc(r.period.replace('-Q', ' সালের ত্রৈমাসিক '))}</b>${r.good ? `<p class="small"><b>ভালো:</b> ${esc(r.good)}</p>` : ''}${r.improve ? `<p class="small"><b>উন্নতি:</b> ${esc(r.improve)}</p>` : ''}${r.focus ? `<p class="small"><b>ফোকাস:</b> ${esc(r.focus)}</p>` : ''}</div>`).join('') || '<div class="empty">প্রতি তিন মাসে একবার ফিরে দেখুন</div>'}</div>`;
  }
};
