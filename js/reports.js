'use strict';
/* ===== হোম, রিপোর্ট, AI, সতর্কবার্তা, সেটিং ও নিরাপত্তা ===== */

/* লাইফ স্কোর (০–১০০): টাকা, সময়, অভ্যাস, কাজ, মন */
function lifeScore() {
  const parts = [], m = curYM(), td = today();
  const inc = incM(m), exp = expM(m), al = S.bud.map(b => budState(b, m)).filter(s => s.a > 0);
  if (inc || exp || al.length) { let f = 0.5; if (inc) f = clamp(0.5 + (inc - exp) / inc, 0, 1); if (al.length) f = (f + sum(al, s => s.p <= 100 ? 1 : Math.max(0, 2 - s.p / 100)) / al.length) / 2; const w = exp ? wasteM(m) / exp : 0; f = clamp(f - w * 0.5, 0, 1); parts.push(['টাকা', f]); }
  const ps = prodScore(addDays(td, -6), td); if (ps.score != null) parts.push(['সময়', ps.score / 100]);
  const hs = S.hab.filter(h => h.kind !== 'quit' && h.freq !== 'weekly'); if (hs.length) { let d = 0, n = 0; for (let i = 0; i < 7; i++) hs.forEach(h => { const day = addDays(td, -i); if (day >= (h.c || day)) { n++; if (habDone(h, day)) d++; } }); if (n) parts.push(['অভ্যাস', d / n]); }
  const due = S.task.filter(t => t.due && t.due >= addDays(td, -6) && t.due <= td); const doneW = S.task.filter(t => t.doneAt && t.doneAt >= addDays(td, -6)).length + sum(S.task, t => (t.log || []).filter(x => x >= addDays(td, -6)).length);
  if (due.length || doneW) parts.push(['কাজ', clamp(doneW / Math.max(1, doneW + due.filter(t => !t.done).length), 0, 1)]);
  const mo = S.mood.filter(x => x.date > addDays(td, -7) && x.mood); if (mo.length) parts.push(['মন', (sum(mo, x => x.mood) / mo.length - 1) / 4]);
  return {score: parts.length ? Math.round(sum(parts, p => p[1]) / parts.length * 100) : null, parts};
}

/* মাস শেষের ক্যাশ ফ্লো পূর্বাভাস */
function forecast() {
  const td = today(), m = curYM(), end = m + '-' + pad(daysIn(m)), left = diffDays(td, end);
  let recIn = 0, recOut = 0;
  S.rec.forEach(r => { let d = r.next, g = 0; while (d && d <= end && g++ < 40) { if (d > td || (!r.auto && d <= td)) { const v = +r.amt * rate(r.acc); if (r.kind === 'inc') recIn += v; else recOut += v; } d = nextDate(d, r.every); } });
  const dayN = +td.slice(8), recCats = new Set(S.rec.map(r => r.id));
  const variable = sum(txM(m).filter(t => t.kind === 'exp' && !recCats.has(t.rec)), bdt) / Math.max(1, dayN);
  return {now: totalBal(), end: totalBal() + recIn - recOut - variable * left, recIn, recOut, variable, left};
}

/* সতর্কবার্তা */
function alerts() {
  const a = [], td = today();
  budgetAlerts().forEach(x => a.push(x));
  S.rec.filter(r => !r.auto && r.next && diffDays(td, r.next) <= (+r.remind || 3)).forEach(r => { const dd = diffDays(td, r.next); a.push({lvl: dd < 0 ? 'r' : '', msg: `${r.name}: ${dd < 0 ? bn(-dd) + ' দিন পেরিয়ে গেছে' : dd === 0 ? 'আজ' : bn(dd) + ' দিন পর'} (${money(+r.amt * rate(r.acc))})`, go: 'bills'}); });
  S.debt.filter(d => d.due && debtLeft(d) > 0 && diffDays(td, d.due) <= 3).forEach(d => a.push({lvl: d.due < td ? 'r' : '', msg: `${d.who}: ${d.dir === 'lent' ? 'পাওনা' : 'দেনা'} ${money(debtLeft(d))}, ফেরতের তারিখ ${dateBn(d.due)}`, go: 'debts'}));
  const late = S.task.filter(t => !t.done && t.due && t.due < td); if (late.length) a.push({lvl: 'r', msg: `${bn(late.length)}টি কাজের সময় পেরিয়ে গেছে`, go: 'tasks'});
  const nowT = nowTime(); S.task.filter(t => !t.done && t.due === td && t.time && t.time >= nowT && hm(t.time) - hm(nowT) <= 60).forEach(t => a.push({msg: `${bn(t.time)}: ${t.title}`, go: 'tasks'}));
  if (new Date().getHours() >= 20) { const left = S.hab.filter(h => h.kind !== 'quit' && h.kind !== 'prayer' && h.freq !== 'weekly' && !habDone(h, td)); if (left.length) a.push({msg: `আজ এখনো বাকি: ${left.map(h => h.name).join(', ')}`, go: 'habits'}); }
  if (S.ftx.length) { const fs = fundStats(S.ftx); if (fs.vatDue + fs.itDue > 0) a.push({msg: 'স্কাউট ফান্ড: ' + [fs.vatDue > 0 ? 'ভ্যাট ' + money(fs.vatDue) : '', fs.itDue > 0 ? 'আয়কর ' + money(fs.itDue) : ''].filter(Boolean).join(' ও ') + ' কোষাগারে জমা বাকি', go: 'fund'}); if (fs.vch) a.push({msg: `স্কাউট ফান্ড: ${bn(fs.vch)}টি বিল-ভাউচার অফিসে জমা বাকি`, go: 'fund'}); if (fs.own > 0) a.push({msg: `স্কাউট ফান্ড: নিজের পকেট থেকে খরচ ${money(fs.own)}, ফেরত পাওনা`, go: 'fund'}); }
  if (Store.mode === 'local') a.push({lvl: 'r', msg: 'ডেটা শুধু এই ব্রাউজারে আছে। নিয়মিত ব্যাকআপ নিন।', go: 'setup'});
  const lb = +localStorage.getItem('jk-lastBackup') || 0; if (S.tx.length > 20 && Date.now() - lb > 7 * 864e5) a.push({msg: 'এক সপ্তাহের বেশি ব্যাকআপ নেওয়া হয়নি', go: 'setup'});
  return a;
}
function updateBell() { const n = alerts().filter(x => x.go !== 'setup' || Store.mode === 'local').length; $('#bellN').textContent = n ? bn(n) : ''; }
const alertRow = x => `<div class="alert ${x.lvl || ''}">${ic('warn')}<span>${esc(x.msg)}</span>${x.go ? `<a href="#${x.go}" data-act="closeGo" data-go="${x.go}">দেখুন</a>` : ''}</div>`;
ACT.alerts = () => { const a = alerts(); openModal('সতর্কবার্তা', a.length ? a.map(alertRow).join('') : '<div class="empty">সব ঠিক আছে, কোনো সতর্কবার্তা নেই</div>'); };
ACT.closeGo = d => { closeModal(); location.hash = d.go; };

/* ===== হোম ===== */
V.home = {
  render() {
    const td = today(), m = curYM(), ls = lifeScore(), fc = forecast(), exp = expM(m), inc = incM(m);
    const prevSame = sum(txM(shiftYM(m, -1)).filter(t => t.kind === 'exp' && +t.date.slice(8) <= +td.slice(8)), bdt);
    const budLeft = S.bud.length ? sum(S.bud, b => budState(b, m).left) : null;
    const tasks = openTasks().filter(t => t.due && t.due <= td).sort((a, b) => (a.pr || 4) - (b.pr || 4)).slice(0, 6);
    const habs = S.hab.filter(h => h.kind !== 'prayer' && h.kind !== 'quit').slice(0, 8), al = alerts(), allAl = al.length, bills = upcomingBills(7).slice(0, 4);
    const h = new Date().getHours(), greet = h < 5 ? 'শুভ রাত্রি' : h < 12 ? 'শুভ সকাল' : h < 17 ? 'শুভ দুপুর' : h < 20 ? 'শুভ সন্ধ্যা' : 'শুভ রাত্রি';
    const wk = Array.from({length: 7}, (_, i) => addDays(td, i - 6)), dayExp = wk.map(d => sum(S.tx.filter(t => t.kind === 'exp' && t.date === d), bdt)), top = Math.max(1, ...dayExp), short = n => n >= 1000 ? bn((n / 1000).toFixed(n >= 9950 ? 0 : 1).replace('.0', '')) + ' হা' : fmtN(n);
    return `<section class="cover"><div><p class="d">${WD[new Date().getDay()]}বার, ${dateBn(td)}</p><h1>${greet}${S.settings.name ? ', ' + esc(S.settings.name) : ''}</h1>
      <div class="l">মোট ব্যালেন্স</div><div class="b num">${money(Math.round(fc.now))}</div>
      <p class="f">মাস শেষে আনুমানিক <b class="num">${money(Math.round(fc.end))}</b> · দিনে গড় খরচ <span class="num">${money(Math.round(fc.variable))}</span></p></div>
      <div><div class="io"><div>এই মাসে আয়<b class="num">${money(Math.round(inc))}</b></div><div>এই মাসে ব্যয়<b class="num">${money(Math.round(exp))}</b></div></div>
      <div class="quick"><button class="qbtn y" data-act="newTx" data-kind="exp">${ic('out')}ব্যয়</button><button class="qbtn" data-act="newTx" data-kind="inc">${ic('in')}আয়</button><button class="qbtn" data-act="newTask">${ic('tasks')}কাজ</button><a class="qbtn" href="#time">${ic('time')}টাইমার</a></div><button class="scanbtn" data-act="scan" data-to="me">${ic('camera')}ছবি বা লেখা থেকে হিসাব</button></div></section>
    ${al.length ? `<div style="margin-bottom:18px">${al.slice(0, 2).map(alertRow).join('')}${allAl > 2 ? `<button class="ghost sm" data-act="alerts">আরও ${bn(allAl - 2)}টি সতর্কবার্তা</button>` : ''}</div>` : ''}
    <div class="grid two" style="margin-bottom:14px">
      <div class="card"><h3>গত ৭ দিনের খরচ <span class="num">${money(Math.round(sum(dayExp)))}</span></h3><div class="wk7">${wk.map((d, i) => `<div class="${dayExp[i] ? 'has' : ''} ${d === td ? 'now' : ''}"><div class="h"><span>${dayExp[i] ? short(dayExp[i]) : ''}</span><i style="height:${(dayExp[i] / top * 78).toFixed(0)}%"></i></div><span>${d === td ? 'আজ' : WD[pd(d).getDay()].replace('বৃহস্পতি', 'বৃহঃ')}</span></div>`).join('')}</div>
        <p class="small muted" style="margin-top:8px">${prevSame ? (exp >= prevSame ? 'এই মাসে গত মাসের একই সময়ের চেয়ে ' + pct((exp - prevSame) / prevSame * 100) + ' বেশি খরচ' : 'এই মাসে গত মাসের একই সময়ের চেয়ে ' + pct((prevSame - exp) / prevSame * 100) + ' কম খরচ') : ''}</p></div>
      <div class="card"><h3>লাইফ স্কোর <span class="small muted">গত ৭ দিন</span></h3><div class="score"><div class="ring" style="--v:${ls.score || 0}"><b>${ls.score == null ? '—' : bn(ls.score)}</b></div><div class="p">${ls.parts.length ? ls.parts.map(([l, v]) => `<div class="brow" style="grid-template-columns:4.5em minmax(0,1fr) 2.5em"><span>${l}</span><div class="bar"><i style="width:${v * 100}%"></i></div><span class="num small">${bn(Math.round(v * 100))}</span></div>`).join('') : '<p class="muted">লেনদেন, সময়, অভ্যাস, কাজ বা মুড লিখলে স্কোর তৈরি হবে।</p>'}</div></div></div>
    </div>
    <div class="kpis" style="margin-bottom:14px"><div class="kpi"><div class="l">বাজেটের বাকি</div><div class="v num ${budLeft < 0 ? 'exp' : ''}">${budLeft == null ? '—' : money(Math.round(budLeft))}</div></div><div class="kpi"><div class="l">এই মাসে অপচয়</div><div class="v num">${money(Math.round(wasteM(m)))}</div></div><div class="kpi"><div class="l">খরচ ছাড়া দিন</div><div class="v">${bn(noSpendDays(m))} দিন</div></div><div class="kpi"><div class="l">আজ ফোকাস</div><div class="v">${hrs(focusMin(td))}</div></div></div>
    <div class="grid two">
      <div class="card"><h3>আজকের কাজ <a href="#tasks" class="small">সব কাজ</a></h3>${tasks.map(t => taskItem(t)).join('') || '<p class="muted">আজকের জন্য কোনো কাজ নেই</p>'}<form id="hq" style="display:flex;gap:6px;margin-top:10px"><input id="hqi" placeholder="দ্রুত কাজ: আজ ৪টায় বিল দেওয়া" aria-label="দ্রুত কাজ"><button type="submit" class="sm">যোগ</button></form></div>
      <div class="card"><h3>আজকের অভ্যাস <a href="#habits" class="small">সব অভ্যাস</a></h3>${habs.map(x => `<div class="row"><span class="grow"><b>${esc(x.name)}</b> <span class="small muted">${bn(streak(x))} দিন</span></span>${habCtl(x)}</div>`).join('') || '<p class="muted">কোনো অভ্যাস নেই। <a href="#habits">যোগ করুন</a></p>'}${prayerCard() ? '<div style="margin-top:10px">' + prayerCard().replace('class="card"', 'style="padding:0"') + '</div>' : ''}</div>
      <div class="card"><h3>এই মাসের খরচ, খাত অনুযায়ী <a href="#reports" class="small">রিপোর্ট</a></h3>${bars(expByCat(m).slice(0, 7))}</div>
      <div class="card"><h3>আগামী ৭ দিনের বিল <a href="#bills" class="small">সব বিল</a></h3>${bills.map(r => `<div class="row"><span class="grow"><b>${esc(r.name)}</b><br><span class="small muted">${dayLabel(r.next)}</span></span><b class="num ${r.kind === 'inc' ? 'inc' : 'exp'}">${money(+r.amt * rate(r.acc))}</b></div>`).join('') || '<p class="muted">আগামী ৭ দিনে কোনো বিল নেই</p>'}
        <h3 style="margin-top:16px">আজকের মুড <a href="#mood" class="small">ডায়েরি</a></h3>${moodOf(td) ? `<p style="display:flex;gap:10px;align-items:center">${face(moodOf(td).mood)}${MOODS[moodOf(td).mood - 1][1]}${moodOf(td).note ? ': ' + esc(moodOf(td).note.slice(0, 80)) : ''}</p>` : `<div class="mood">${MOODS.map(([v, l]) => `<button data-act="quickMood" data-v="${v}" >${face(v)}${l}</button>`).join('')}</div>`}</div>
    </div>`;
  },
  after() { const f = $('#hq'); if (f) f.onsubmit = e => { e.preventDefault(); const v = $('#hqi').value.trim(); if (!v) return; const p = parseTask(v); save('task', {title: p.title || v, due: p.due || today(), time: p.time, pr: p.pr || 4, status: 'todo', subs: []}); toast('কাজ যোগ হয়েছে'); render(); }; }
};
ACT.quickMood = d => { save('mood', {...(moodOf(today()) || {id: 'md-' + today()}), date: today(), mood: +d.v}); toast('মুড সংরক্ষিত'); render(); };

/* ===== রিপোর্ট ===== */
let RM = curYM(), RMODE = 'month', RY = today().slice(0, 4), RFROM = addDays(today(), -6), RTO = today();
const RPRESETS = [[2, '২ দিন'], [5, '৫ দিন'], [7, '৭ দিন'], [10, '১০ দিন'], [15, '১৫ দিন'], [30, '১ মাস'], [45, 'দেড় মাস'], [90, '৩ মাস'], [180, '৬ মাস'], [270, '৯ মাস'], [365, '১ বছর']];
const rangeDays = () => diffDays(RFROM, RTO) + 1;
ACT.repPreset = d => { RMODE = 'range'; RTO = today(); RFROM = addDays(RTO, -(+d.n - 1)); render(); };
ACT.repRange = () => {
  const f = $('#rFrom').value, t = $('#rTo').value;
  if (!f || !t) { toast('দুটো তারিখই দিন'); return; }
  RMODE = 'range'; RFROM = f <= t ? f : t; RTO = f <= t ? t : f; render();
};
ACT.repPrint = () => {
  $$('#main details').forEach(x => x.open = true);
  const old = document.title;
  document.title = 'জীবনখাতা রিপোর্ট ' + (RMODE === 'range' ? RFROM + ' থেকে ' + RTO : RMODE === 'year' ? RY : RM);
  addEventListener('afterprint', () => { document.title = old; }, {once: true});
  setTimeout(() => window.print(), 50);
};
ACT.repMonth = d => { RM = +d.d ? shiftYM(RM, +d.d) : curYM(); render(); };
ACT.repMode = d => { RMODE = d.v; render(); };
ACT.repYear = d => { RY = String(+RY + +d.d); render(); };
function periodStats(from, to) { // from/to: YYYY-MM-DD
  const tx = S.tx.filter(t => t.date >= from && t.date <= to), e = tx.filter(t => t.kind === 'exp');
  const inc = sum(tx.filter(t => t.kind === 'inc'), bdt), exp = sum(e, bdt), waste = sum(e.filter(t => t.need === 'waste'), bdt), want = sum(e.filter(t => t.need === 'want'), bdt), need = sum(e.filter(t => t.need === 'need'), bdt);
  const cats = Object.entries(groupSum(e, t => topCat(t.cat) || '', bdt)).map(([k, v]) => ({l: k ? catName(k) : 'ক্যাটাগরি নেই', v, c: catColor(k), dot: 1})).sort((a, b) => b.v - a.v);
  const endT = to > today() ? today() : to, tm = from <= endT ? minByCat(from, endT) : {}, ps = from <= endT ? prodScore(from, endT) : {p: 0, w: 0, score: null};
  const hs = S.hab.filter(h => h.kind !== 'quit' && h.freq !== 'weekly'); let hd = 0, hn = 0; for (let d = from; d <= endT; d = addDays(d, 1)) hs.forEach(h => { if (d >= (h.c || d)) { hn++; if (habDone(h, d)) hd++; } });
  const tasksDone = S.task.filter(t => t.doneAt && t.doneAt >= from && t.doneAt <= to).length + sum(S.task, t => (t.log || []).filter(x => x >= from && x <= to).length);
  const mo = S.mood.filter(x => x.date >= from && x.date <= to && x.mood), focus = sum(S.tl.filter(l => l.focus && l.ok !== false && l.start.slice(0, 10) >= from && l.start.slice(0, 10) <= to), tlMin);
  let nsd = 0, spent = new Set(e.map(t => t.date)); for (let d = from; d <= endT; d = addDays(d, 1)) if (!spent.has(d)) nsd++;
  const big = [...e].sort((a, b) => bdt(b) - bdt(a)).slice(0, 5);
  return {inc, exp, waste, want, need, cats, tm, ps, habRate: hn ? hd / hn * 100 : null, tasksDone, mood: mo.length ? sum(mo, x => x.mood) / mo.length : null, focus, nsd, big, txCount: tx.length};
}
function wasteCompare(w) {
  if (!(w > 0)) return '';
  const opts = expByCat(shiftYM(curYM(), -1)).concat(expByCat(curYM())).filter(c => c.v > 0 && c.id);
  const uniq = {}; opts.forEach(o => { uniq[o.id] = Math.max(uniq[o.id] || 0, o.v); });
  const items = Object.entries(uniq).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return items.length ? `<p class="small">এই অপচয়ের টাকায় হতো: ${items.map(([id, v]) => `<b>${bn((w / v).toFixed(1))} মাসের ${esc(catName(id))}</b> খরচ`).join(', ')}</p>` : '';
}
V.reports = {
  render() {
    let from, to, title, prev;
    if (RMODE === 'range') { from = RFROM; to = RTO; const n = rangeDays(); title = dateBn(from) + ' থেকে ' + dateBn(to) + ' (' + bn(n) + ' দিন)'; prev = periodStats(addDays(from, -n), addDays(from, -1)); }
    else if (RMODE === 'year') { from = RY + '-01-01'; to = RY + '-12-31'; title = bn(RY) + ' সাল'; prev = periodStats((+RY - 1) + '-01-01', (+RY - 1) + '-12-31'); }
    else { from = RM + '-01'; to = RM + '-' + pad(daysIn(RM)); title = monthName(RM); const pm = shiftYM(RM, -1); prev = periodStats(pm + '-01', pm + '-' + pad(daysIn(pm))); }
    const s = periodStats(from, to), ch = (a, b) => b ? `<span class="small ${a > b ? 'exp' : 'inc'}">${a >= b ? '▲' : '▼'} ${pct(Math.abs(a - b) / b * 100)}</span>` : '';
    const chI = (a, b) => b ? `<span class="small ${a >= b ? 'inc' : 'exp'}">${a >= b ? '▲' : '▼'} ${pct(Math.abs(a - b) / b * 100)}</span>` : '';
    const months = RMODE === 'year' ? Array.from({length: 12}, (_, i) => RY + '-' + pad(i + 1)) : Array.from({length: 12}, (_, i) => shiftYM(RMODE === 'range' ? RTO.slice(0, 7) : RM, i - 11));
    const trend = months.map(m => ({l: MONTHS[+m.slice(5) - 1].slice(0, 3), t: monthName(m), a: incM(m), b: expM(m)}));
    const projY = RMODE === 'month' ? s.waste * 12 : RMODE === 'range' ? s.waste * 365 / rangeDays() : s.waste;
    return `<div class="vhead"><div><h1>রিপোর্ট</h1><p class="muted">${title}</p></div><div class="acts"><span class="seg"><button class="sm ${RMODE === 'month' ? 'on' : ''}" data-act="repMode" data-v="month">মাসিক</button><button class="sm ${RMODE === 'year' ? 'on' : ''}" data-act="repMode" data-v="year">আমার বছর</button><button class="sm ${RMODE === 'range' ? 'on' : ''}" data-act="repMode" data-v="range">যেকোনো সময়</button></span>
      ${RMODE === 'range' ? '' : RMODE === 'year' ? `<span class="seg"><button class="line sm" data-act="repYear" data-d="-1">আগের বছর</button><button class="line sm" data-act="repYear" data-d="1">পরের বছর</button></span>` : monthNav(RM, 'repMonth')}
      <button class="acc sm" data-act="aiInsight">AI পরামর্শ</button><button class="acc sm" data-act="repPrint">প্রিন্ট / PDF</button><button class="line sm" data-act="dlReport">HTML ডাউনলোড</button></div></div>
    ${RMODE === 'range' ? `<div class="card noprint" style="margin-bottom:20px"><h3>কত দিনের রিপোর্ট?</h3><div class="seg" style="margin:10px 0">${RPRESETS.map(([n, l]) => `<button class="${rangeDays() === n && RTO === today() ? 'on ' : ''}sm" data-act="repPreset" data-n="${n}">${l}</button>`).join('')}</div>
      <div class="fgrid"><div><label for="rFrom">শুরুর তারিখ</label><input type="date" id="rFrom" value="${RFROM}"></div><div><label for="rTo">শেষের তারিখ</label><input type="date" id="rTo" value="${RTO}"></div><div style="align-self:end"><button data-act="repRange">দেখান</button></div></div></div>` : ''}
    <div class="printonly"><h2>জীবনখাতা রিপোর্ট</h2><p>${esc(S.settings.name || '')}${S.settings.name ? ' · ' : ''}সময়: ${title} · তৈরি: ${dateBn(today())}, ${bn(nowTime())}</p></div>
    ${RMODE === 'year' ? `<div class="card ink" style="margin-bottom:20px"><h2 style="color:var(--acc)">${bn(RY)}: আপনার বছর এক নজরে</h2><p style="font-size:18px;margin-top:8px">আয় ${money(s.inc)}, খরচ ${money(s.exp)}, সঞ্চয় <b>${money(s.inc - s.exp)}</b>। ${bn(s.tasksDone)}টি কাজ শেষ করেছেন, ফোকাসে কাটিয়েছেন ${hrs(s.focus)}। ${s.habRate != null ? 'অভ্যাস পূরণের হার ' + pct(s.habRate) + '।' : ''} ${s.mood ? 'গড় মুড ' + bn(s.mood.toFixed(1)) + '/৫।' : ''} সবচেয়ে বেশি খরচ ${s.cats[0] ? esc(s.cats[0].l) + ' খাতে' : '—'}। ${bn(s.nsd)} দিন একটাকাও খরচ করেননি।</p></div>` : ''}
    <div class="kpis"><div class="kpi"><div class="l">আয়</div><div class="v num inc">${money(s.inc)}</div>${chI(s.inc, prev.inc)}</div><div class="kpi"><div class="l">ব্যয়</div><div class="v num exp">${money(s.exp)}</div>${ch(s.exp, prev.exp)}</div><div class="kpi hi"><div class="l">সঞ্চয়ের হার</div><div class="v">${s.inc ? pct((s.inc - s.exp) / s.inc * 100) : '—'}</div></div><div class="kpi"><div class="l">অপচয়</div><div class="v num exp">${money(s.waste)}</div>${ch(s.waste, prev.waste)}</div></div>
    <div class="grid two">
      <div class="card"><h3>আয় বনাম ব্যয় (১২ মাস)</h3>${cols(trend, ['a', 'b'], '<span class="inc">■</span> আয় &nbsp; <span class="exp">■</span> ব্যয়')}</div>
      <div class="card"><h3>খাত অনুযায়ী খরচ</h3>${bars(s.cats.slice(0, 10))}</div>
      <div class="card"><h3>প্রয়োজন, চাহিদা, অপচয়</h3>${bars([{l: 'প্রয়োজন', v: s.need, c: 'var(--ink)'}, {l: 'চাহিদা', v: s.want, c: 'var(--warn)'}, {l: 'অপচয়', v: s.waste, c: 'var(--exp)'}])}
        <p style="margin-top:10px">${RMODE !== 'year' ? `এভাবে চললে বছরে অপচয় হবে <b class="exp">${money(projY)}</b>।` : `এই বছরে মোট অপচয় <b class="exp">${money(projY)}</b>।`}</p>${wasteCompare(s.waste)}<p class="small muted">নো-স্পেন্ড দিন: ${bn(s.nsd)}</p></div>
      <div class="card"><h3>সবচেয়ে বড় ৫টি খরচ</h3>${s.big.map(t => `<div class="row"><span class="grow"><b>${esc(catName(t.cat))}</b><br><span class="small muted">${dateBn(t.date)}${t.note ? ' · ' + esc(t.note) : ''}</span></span><b class="num">${money(bdt(t))}</b></div>`).join('') || '<p class="muted">কিছু নেই</p>'}</div>
      <div class="card"><h3>সময় কোথায় গেল</h3>${bars(Object.entries(s.tm).map(([k, v]) => ({l: tcat(k)?.name || '?', v, c: tcat(k)?.color, dot: 1})).sort((a, b) => b.v - a.v).slice(0, 8), hrs)}<p class="small" style="margin-top:8px">উৎপাদনশীল ${hrs(s.ps.p)} · অপচয় ${hrs(s.ps.w)} · স্কোর ${s.ps.score == null ? '—' : pct(s.ps.score)}</p></div>
      <div class="card"><h3>জীবন</h3><div class="brow"><span>কাজ শেষ</span><span></span><b>${bn(s.tasksDone)}টি</b></div><div class="brow"><span>ফোকাস</span><span></span><b>${hrs(s.focus)}</b></div><div class="brow"><span>অভ্যাস পূরণ</span><span></span><b>${s.habRate == null ? '—' : pct(s.habRate)}</b></div><div class="brow"><span>গড় মুড</span><span></span><b>${s.mood ? bn(s.mood.toFixed(1)) + '/৫' : '—'}</b></div><div class="brow"><span>লেনদেন</span><span></span><b>${bn(s.txCount)}টি</b></div></div>
    </div>
    ${repDetails(from, to)}
    <div class="section card plane noprint" id="aiBox"><h2>প্রশ্ন করুন</h2><p class="muted small">যেমন: "গত মাসে যাতায়াতে কত গেছে?" অথবা "কোথায় খরচ কমাতে পারি?" উত্তর দেবে Claude, আপনার হিসাবের সারাংশ দেখে।</p>
      <form id="aiF" style="display:flex;gap:8px;margin-top:8px"><input id="aiQ" placeholder="আপনার প্রশ্ন" aria-label="প্রশ্ন"><button type="submit" class="acc">জিজ্ঞাসা</button></form><div id="aiOut" style="margin-top:12px"></div></div>`;
  },
  after() { const f = $('#aiF'); if (f) f.onsubmit = e => { e.preventDefault(); const q = $('#aiQ').value.trim(); if (q) askAI(q); }; }
};

/* রিপোর্টে লেনদেনের তালিকা, অ্যাকাউন্ট আর ধার-দেনা */
function repDetails(from, to) {
  const tx = S.tx.filter(t => t.date >= from && t.date <= to).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const sign = t => t.kind === 'inc' || t.kind === 'in' ? 'inc' : t.kind === 'tr' ? '' : 'exp';
  const rows = tx.map(t => `<tr><td>${dateBn(t.date)}</td><td>${esc(TX_KIND[t.kind] || '')}</td><td>${t.kind === 'exp' || t.kind === 'inc' ? esc(catName(t.cat)) : ''}</td><td>${esc(acc(t.acc)?.name || '')}${t.kind === 'tr' && t.to ? ' → ' + esc(acc(t.to)?.name || '') : ''}</td><td>${esc(t.note || '')}</td><td class="num ${sign(t)}" style="text-align:right">${money(+t.amt, sym(t.acc))}</td></tr>`).join('');
  const debts = S.debt.filter(d => debtLeft(d) > 0);
  return `<div class="section"><h2>অ্যাকাউন্ট ও ধার-দেনা (আজকের অবস্থা)</h2><div class="grid two">
    <div class="card"><h3>অ্যাকাউন্টে আছে</h3>${S.acc.map(a => `<div class="brow"><span>${esc(a.name)}</span><span></span><b class="num">${money(accBal(a), a.sym)}</b></div>`).join('')}</div>
    <div class="card"><h3>ধার-দেনা বাকি</h3>${debts.length ? debts.map(d => `<div class="brow"><span>${esc(d.who)}</span><span class="small muted">${d.dir === 'lent' ? 'পাবো' : 'দেবো'}</span><b class="num ${d.dir === 'lent' ? 'inc' : 'exp'}">${money(debtLeft(d))}</b></div>`).join('') : '<p class="muted">কোনো বাকি নেই</p>'}</div>
  </div></div>
  <details class="section reptx" ${tx.length <= 40 ? 'open' : ''}><summary><b>সব লেনদেন (${bn(tx.length)}টি)</b></summary>${tx.length ? `<div style="overflow-x:auto"><table class="rtable"><thead><tr><th>তারিখ</th><th>ধরন</th><th>ক্যাটাগরি</th><th>অ্যাকাউন্ট</th><th>নোট</th><th style="text-align:right">পরিমাণ</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">এই সময়ে কোনো লেনদেন নেই</p>'}</details>`;
}

/* AI: Claude-কে সারাংশ পাঠিয়ে পরামর্শ */
function aiSummary() {
  const months = Array.from({length: 6}, (_, i) => shiftYM(curYM(), -i));
  return {
    today: today(),
    months: months.map(m => ({month: m, income: Math.round(incM(m)), expense: Math.round(expM(m)), waste: Math.round(wasteM(m)), byCategory: Object.fromEntries(expByCat(m).map(c => [c.l, Math.round(c.v)]))})),
    budgets: S.bud.map(b => { const st = budState(b, curYM()); return {category: catName(b.cat), limit: Math.round(st.a), spent: Math.round(st.s)}; }),
    balance: Math.round(totalBal()), netWorth: Math.round(netWorth().total), debts: {receivable: Math.round(netWorth().rx), payable: Math.round(netWorth().px)},
    recurring: S.rec.map(r => ({name: r.name, type: r.kind, perMonth: Math.round(perMonth(+r.amt, r.every) * rate(r.acc)), subscription: !!r.sub})),
    goals: S.goal.map(g => ({name: g.name, target: g.target, saved: goalSaved(g), by: g.by})),
    timeLast7DaysMinutes: Object.fromEntries(Object.entries(minByCat(addDays(today(), -6), today())).map(([k, v]) => [tcat(k)?.name || '?', Math.round(v)])),
    habits: S.hab.map(h => ({name: h.name, streak: streak(h)})),
    tasks: {open: openTasks().length, overdue: openTasks().filter(t => t.due && t.due < today()).length},
    moodAvg7: (() => { const a = S.mood.filter(x => x.date > addDays(today(), -7) && x.mood); return a.length ? +(sum(a, x => x.mood) / a.length).toFixed(1) : null; })(),
    lifeScore: lifeScore().score
  };
}
async function askAI(question) {
  const out = $('#aiOut') || (openModal('AI পরামর্শ', '<div id="aiOut"></div>'), $('#aiOut'));
  let sample = null;
  try { sample = window.claude && await Promise.race([window.claude.use('sample'), new Promise(r => setTimeout(() => r(null), 5000))]); } catch (e) { }
  if (!sample) { out.innerHTML = '<p class="muted">এই জায়গা থেকে AI চালু করা যাচ্ছে না। Claude-এ লগইন করা অবস্থায় অ্যাপটি খুললে কাজ করবে।</p>'; return; }
  out.innerHTML = '<div class="ai">ভাবছে…</div>';
  const prompt = `তুমি একজন যত্নশীল ব্যক্তিগত অর্থ ও জীবন-ব্যবস্থাপনা পরামর্শদাতা। নিচে একজন ব্যবহারকারীর "জীবনখাতা" অ্যাপের সারাংশ (JSON, টাকার অঙ্ক বাংলাদেশি টাকায়)। শুধু এই তথ্যের ভিত্তিতে সহজ বাংলায় উত্তর দাও। সংখ্যা উল্লেখ করো। অনুমান করলে বলো যে এটা অনুমান। Markdown চিহ্ন (#, *, **) ব্যবহার করো না; সাধারণ লেখা ও "১." ধরনের তালিকা দাও। সংক্ষেপে, সর্বোচ্চ ২০০ শব্দে।\n\nতথ্য:\n${JSON.stringify(aiSummary())}\n\n${question ? 'প্রশ্ন: ' + question : 'কাজ: এই মাসের খরচ, বাজেট, অপচয়, সঞ্চয়, সময় ও অভ্যাস দেখে ৫টি নির্দিষ্ট, কাজে লাগানোর মতো পরামর্শ দাও। কোথায় ভালো করছে সেটাও একটি লাইনে বলো।'}`;
  try {
    const r = await sample(prompt, {onText: ({text}) => { const el = out.querySelector('.ai'); if (el) el.textContent = text; }});
    const el = out.querySelector('.ai'); if (el) el.textContent = r.text;
  } catch (e) {
    out.innerHTML = `<p class="exp">${e && e.code === 'rate_limited' ? 'এখন অনেক অনুরোধ হয়েছে, একটু পরে চেষ্টা করুন।' : e && e.code === 'not_granted' ? 'AI ব্যবহারের অনুমতি দেওয়া হয়নি।' : 'উত্তর আনা যায়নি।'}</p>`;
  }
}
ACT.aiInsight = () => { const b = $('#aiBox'); if (b) b.scrollIntoView({behavior: 'smooth'}); askAI(''); };
ACT.dlReport = () => {
  const main = $('#main').cloneNode(true); main.querySelectorAll('button,form,#aiBox').forEach(x => x.remove());
  const css = [...document.styleSheets].map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
  const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>জীবনখাতা রিপোর্ট</title><style>${css}\nbody{padding:24px}</style></head><body><p class="muted">জীবনখাতা · তৈরি ${dateBn(today())} · প্রিন্ট করে PDF হিসেবে রাখতে পারেন (Ctrl+P)</p>${main.innerHTML}</body></html>`;
  saveFile('jibonkhata-report-' + (RMODE === 'year' ? RY : RM) + '.html', html, 'text/html');
};

/* ===== সেটিং, ক্যাটাগরি, নিরাপত্তা, ব্যাকআপ ===== */
function catForm(c = {}) {
  form(c.id ? 'ক্যাটাগরি বদলান' : 'নতুন ক্যাটাগরি', [
    {k: 'name', l: 'নাম', req: 1}, {k: 'kind', l: 'ধরন', type: 'seg', opts: [['exp', 'ব্যয়'], ['inc', 'আয়']]},
    {k: 'parent', l: 'মূল ক্যাটাগরি (সাব-ক্যাটাগরি হলে)', type: 'select', opts: [['', 'নেই (এটাই মূল)'], ...S.cat.filter(x => !x.parent && x.id !== c.id).map(x => [x.id, x.name + (x.kind === 'inc' ? ' (আয়)' : '')])]},
    {k: 'color', l: 'রং', type: 'color', def: PALETTE[(S.cat.length + 2) % PALETTE.length]}
  ], {kind: 'exp', ...c}, o => { if (o.parent && cat(o.parent)?.kind !== o.kind) { toast('মূল ক্যাটাগরি একই ধরনের হতে হবে'); return false; } save('cat', {...c, ...o}); },
  {onDelete: c.id ? () => { if (S.tx.some(t => t.cat === c.id) || S.cat.some(x => x.parent === c.id)) { toast('এই ক্যাটাগরিতে লেনদেন বা সাব-ক্যাটাগরি আছে, মোছা যাবে না'); return; } del('cat', c.id); S.bud.filter(b => b.cat === c.id).forEach(b => del('bud', b.id)); } : null});
}
ACT.newCat = () => catForm();
ACT.editCat = d => catForm(byId('cat', d.id));
ACT.setToggle = d => { S.settings[d.k] = !S.settings[d.k]; saveSettings(); render(); };
ACT.setName = () => form('প্রোফাইল', [{k: 'name', l: 'আপনার নাম (হোমে শুভেচ্ছায় দেখাবে)'}, {k: 'autoLock', l: 'কত মিনিট ব্যবহার না করলে লক হবে (০ = কখনো না)', type: 'number', def: 5}], S.settings, o => { S.settings.name = o.name; S.settings.autoLock = +o.autoLock || 0; saveSettings(); });

/* পিন ও এনক্রিপশন */
async function rewriteAll() { allBuckets().forEach(b => dirty.add(b)); await flush(); }
ACT.pinOn = () => form('পিন চালু করুন', [{k: 'p1', l: 'নতুন পিন (অন্তত ৪ সংখ্যা/অক্ষর)', type: 'password', req: 1}, {k: 'p2', l: 'আবার লিখুন', type: 'password', req: 1}], {}, o => {
  if (o.p1.length < 4) { toast('অন্তত ৪টি সংখ্যা বা অক্ষর দিন'); return false; }
  if (o.p1 !== o.p2) { toast('দুটি পিন মেলেনি'); return false; }
  (async () => {
    toast('এনক্রিপ্ট হচ্ছে…');
    const dk = await Cry.newKey(), code = Cry.recoveryCode();
    META = {v: 1, wp: await Cry.wrap(dk, toEn(o.p1)), wr: await Cry.wrap(dk, code.replace(/-/g, ''))};
    await Store.put('_meta', META); Cry.key = dk; await rewriteAll();
    showRecovery(code); render();
  })().catch(e => { console.warn(e); toast('পিন চালু করা যায়নি'); });
});
function showRecovery(code) {
  openModal('আপনার রিকভারি কোড', `<p>পিন ভুলে গেলে <b>শুধু এই কোড দিয়েই</b> ডেটা খোলা যাবে। কাগজে লিখে নিরাপদ জায়গায় রাখুন। এটা আর কখনো দেখানো হবে না।</p><div class="code" style="margin:14px 0">${esc(code)}</div><div class="mfoot"><button class="line" id="rcCopy">কপি</button><button class="acc" data-act="closeModal">লিখে রেখেছি</button></div>`,
    b => b.querySelector('#rcCopy').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('কপি হয়েছে'); } catch (e) { toast('কপি হয়নি, হাতে লিখে নিন'); } });
}
ACT.pinChange = () => form('পিন বদলান', [{k: 'p1', l: 'নতুন পিন', type: 'password', req: 1}, {k: 'p2', l: 'আবার লিখুন', type: 'password', req: 1}], {}, o => {
  if (o.p1.length < 4 || o.p1 !== o.p2) { toast(o.p1 !== o.p2 ? 'দুটি পিন মেলেনি' : 'অন্তত ৪টি সংখ্যা বা অক্ষর দিন'); return false; }
  (async () => { META = {...META, wp: await Cry.wrap(Cry.key, toEn(o.p1))}; await Store.put('_meta', META); toast('পিন বদলানো হয়েছে'); })().catch(() => toast('পিন বদলানো যায়নি'));
});
ACT.newRecovery = () => ask('পুরোনো রিকভারি কোড আর কাজ করবে না। নতুন কোড তৈরি করবেন?', async () => { const code = Cry.recoveryCode(); META = {...META, wr: await Cry.wrap(Cry.key, code.replace(/-/g, ''))}; await Store.put('_meta', META); showRecovery(code); }, 'হ্যাঁ, নতুন কোড');
ACT.pinOff = () => ask('পিন বন্ধ করলে ডেটা আর এনক্রিপ্ট থাকবে না। নিশ্চিত?', async () => { Cry.key = null; META = null; await rewriteAll(); await Store.del('_meta'); toast('পিন বন্ধ হয়েছে'); render(); }, 'হ্যাঁ, বন্ধ করুন');
ACT.lockNow = () => lockApp();

/* ব্যাকআপ ও রিস্টোর */
function exportData() { const o = {app: 'jibonkhata', v: 1, at: new Date().toISOString(), settings: {...S.settings, timer: null}}; TYPES.forEach(t => o[t] = S[t]); return o; }
ACT.backup = () => form('ব্যাকআপ ফাইল', [{k: 'pw', l: 'ব্যাকআপের পাসওয়ার্ড (ঐচ্ছিক, দিলে ফাইল এনক্রিপ্টেড থাকবে)', type: 'password'}], {}, o => {
  (async () => {
    const data = exportData(), body = o.pw ? {app: 'jibonkhata', enc: await Cry.passEnc(data, o.pw)} : data;
    localStorage.setItem('jk-lastBackup', Date.now());
    await saveFile('jibonkhata-backup-' + today() + '.json', JSON.stringify(body), 'application/json');
  })();
}, {saveLabel: 'ডাউনলোড'});
ACT.restore = () => openModal('ব্যাকআপ থেকে ফেরত আনুন', `<p class="muted">জীবনখাতার ব্যাকআপ (.json) ফাইল বাছুন।</p><input type="file" id="rsFile" accept=".json,application/json"><div style="margin-top:10px"><label for="rsPw">পাসওয়ার্ড (এনক্রিপ্টেড হলে)</label><input id="rsPw" type="password"></div>
  <div style="margin-top:10px" class="seg" id="rsMode"><button type="button" class="on" data-v="merge">বর্তমান ডেটার সাথে মেশান</button><button type="button" data-v="replace">সব বদলে দিন</button></div><div class="mfoot"><button class="acc" id="rsGo">ফেরত আনুন</button></div>`, b => {
  b.querySelector('#rsMode').onclick = e => { const x = e.target.closest('button'); if (x) b.querySelectorAll('#rsMode button').forEach(y => y.classList.toggle('on', y === x)); };
  b.querySelector('#rsGo').onclick = async () => {
    const f = b.querySelector('#rsFile').files[0]; if (!f) { toast('ফাইল বাছুন'); return; }
    try {
      let d = JSON.parse(await f.text()); if (d.enc) d = await Cry.passDec(d.enc, b.querySelector('#rsPw').value);
      if (d.app !== 'jibonkhata') throw 0;
      const replace = b.querySelector('#rsMode .on').dataset.v === 'replace';
      const before = allBuckets();
      TYPES.forEach(t => { const inc = Array.isArray(d[t]) ? d[t] : []; if (replace) S[t] = inc; else { const ids = new Set(S[t].map(r => r.id)); S[t].push(...inc.filter(r => !ids.has(r.id))); } });
      if (d.settings) S.settings = {...DEF_SETTINGS, ...(replace ? d.settings : {...d.settings, ...S.settings})};
      before.forEach(x => dirty.add(x)); allBuckets().forEach(x => dirty.add(x)); await flush();
      closeModal(); toast('ফেরত আনা হয়েছে'); render();
    } catch (e) { toast('ফাইল পড়া যায়নি বা পাসওয়ার্ড ভুল'); }
  };
});
ACT.wipe = () => openModal('সব ডেটা মুছুন', `<p>এটি আর ফেরানো যাবে না। আগে ব্যাকআপ নিন। নিশ্চিত হলে নিচে <b>মুছুন</b> লিখুন।</p><input id="wpTxt"><div class="mfoot"><button class="danger" id="wpGo">সব মুছে ফেলুন</button></div>`, b => b.querySelector('#wpGo').onclick = async () => {
  if (b.querySelector('#wpTxt').value.trim() !== 'মুছুন') { toast('"মুছুন" লিখুন'); return; }
  const all = allBuckets(); TYPES.forEach(t => S[t] = []); S.settings = {...DEF_SETTINGS}; for (const x of all) await Store.del(x).catch(() => {}); await Store.del('_meta').catch(() => {}); META = null; Cry.key = null;
  closeModal(); seedDefaults(); toast('সব মুছে ফেলা হয়েছে'); render();
});
V.setup = {
  render() {
    const counts = TYPES.map(t => S[t].length), size = new Blob([JSON.stringify(exportData())]).size;
    return `<div class="vhead"><div><h1>সেটিং ও নিরাপত্তা</h1><p class="muted">ডেটা রাখা হচ্ছে: <b>${esc(storeLabel())}</b>${Store.mode === 'supa' ? ` · ${esc(Store.email || '')} <button class="line sm" data-act="logout">লগআউট</button>` : ''} · ${META ? 'AES-256 এনক্রিপ্টেড' : 'এনক্রিপশন বন্ধ'}</p></div></div>
    <div class="grid two">
      <div class="card ${META ? '' : 'accb'}"><h3>পিন লক ও এনক্রিপশন</h3>${META ? `<p>চালু আছে। সব ডেটা আপনার পিন থেকে তৈরি চাবি দিয়ে তালাবদ্ধ, সার্ভারে শুধু এলোমেলো লেখা যায়। ${S.settings.autoLock ? bn(S.settings.autoLock) + ' মিনিট ব্যবহার না করলে লক হবে।' : ''}</p><div class="qa" style="margin-top:10px"><button data-act="lockNow">এখনই লক</button><button class="line" data-act="pinChange">পিন বদলান</button><button class="line" data-act="newRecovery">নতুন রিকভারি কোড</button><button class="danger" data-act="pinOff">বন্ধ করুন</button></div>`
        : `<p>পিন চালু করলে অ্যাপ খুলতে পিন লাগবে এবং সব ডেটা AES-256 দিয়ে এনক্রিপ্ট হবে। পিন ভুলে গেলে রিকভারি কোড লাগবে।</p><p style="margin-top:10px"><button data-act="pinOn">পিন চালু করুন</button></p>`}</div>
      <div class="card"><h3>ব্যাকআপ</h3><p>নিয়মিত ব্যাকআপ নিন। ফাইল পাসওয়ার্ড দিয়ে এনক্রিপ্ট করা যায়, তাই Google Drive-এ রাখলেও নিরাপদ।</p><p class="small muted">শেষ ব্যাকআপ: ${+localStorage.getItem('jk-lastBackup') ? dateBn(dstr(new Date(+localStorage.getItem('jk-lastBackup')))) : 'কখনো নয়'}</p><div class="qa" style="margin-top:10px"><button data-act="backup">ব্যাকআপ</button><button class="line" data-act="restore">ফেরত আনুন</button><button class="line" data-act="csvTx">লেনদেন CSV (Excel)</button></div></div>
      <div class="card"><h3>সাধারণ <button class="line sm" data-act="setName">প্রোফাইল ও অটো-লক</button></h3>
        <label class="check" style="margin:10px 0"><input type="checkbox" data-act="setToggle" data-k="bnDigits" ${S.settings.bnDigits !== false ? 'checked' : ''}> বাংলা সংখ্যা (১২৩)</label>
        <label class="check" style="margin:10px 0"><input type="checkbox" data-act="setToggle" data-k="prayer" ${S.settings.prayer ? 'checked' : ''}> নামাজ ট্র্যাকার দেখান</label>
        <p class="small muted">ডার্ক বা লাইট মোড আপনার ফোন বা Claude-এর থিম অনুযায়ী নিজে থেকেই বদলায়।</p></div>
      <div class="card"><h3>ডেটার পরিমাণ</h3><p>মোট প্রায় <b>${fmtN(size / 1024, 1)} KB</b>: ${bn(counts[2])}টি লেনদেন, ${bn(S.task.length)}টি কাজ, ${bn(S.tl.length)}টি সময়ের হিসাব, ${bn(S.hab.length)}টি অভ্যাস, ${bn(S.mood.length)} দিনের ডায়েরি।</p><p class="small muted">${Store.mode === 'db' ? 'ডেটাবেসে ১০০ MB পর্যন্ত জায়গা আছে, বহু বছরের জন্য যথেষ্ট।' : Store.mode === 'supa' ? 'Supabase-এর ফ্রি প্ল্যানে ৫০০ MB ডেটাবেস, বহু বছরের জন্য যথেষ্ট। তবু মাসে একবার ব্যাকআপ নিন।' : 'ব্রাউজারের ডেটা মুছলে এগুলো হারাবে, তাই ব্যাকআপ রাখুন।'}</p><p style="margin-top:10px"><button class="danger sm" data-act="wipe">সব ডেটা মুছুন</button></p></div>
    </div>
    <div class="section"><h2>ক্যাটাগরি <button class="sm" data-act="newCat">+ ক্যাটাগরি</button></h2><div class="grid two">${['exp', 'inc'].map(k => `<div><h3 style="margin-bottom:6px">${k === 'exp' ? 'ব্যয়' : 'আয়'}</h3>${S.cat.filter(c => c.kind === k && !c.parent).map(c => `<div class="row" data-act="editCat" data-id="${c.id}" style="cursor:pointer"><span class="dot" style="background:${esc(c.color)}"></span><b class="grow">${esc(c.name)}</b></div>${S.cat.filter(x => x.parent === c.id).map(x => `<div class="row" data-act="editCat" data-id="${x.id}" style="cursor:pointer;padding-left:28px"><span class="grow">— ${esc(x.name)}</span></div>`).join('')}`).join('')}</div>`).join('')}</div></div>
    <div class="section"><h2>অন্যান্য তালিকা</h2><div class="qa"><button class="line" data-act="tcats">সময়ের ক্যাটাগরি</button><button class="line" data-act="editActs">মুডের এক্টিভিটি</button><button class="line" data-act="goProj">প্রজেক্ট</button><button class="line" data-act="newAcc">+ অ্যাকাউন্ট</button></div></div>
    <details class="section"><summary>এই অ্যাপ কী পারে না</summary><p class="small">ব্যাংক বা bKash থেকে নিজে লেনদেন আনা, ফোনের SMS পড়া, অন্য অ্যাপে কত সময় গেল তা নিজে মাপা, ফোনের নোটিফিকেশন ও হোম-স্ক্রিন উইজেট, রসিদের ছবি রাখা আর খরচের লোকেশন: এগুলোর জন্য আলাদা Android অ্যাপ লাগবে। সতর্কবার্তা অ্যাপ খোলা থাকলে উপরের "সতর্কবার্তা" বাটনে দেখা যায়।</p></details>`;
  }
};

/* ===== লক স্ক্রিন ===== */
function failState() { try { return JSON.parse(localStorage.getItem('jk-fail') || '{"n":0,"until":0}'); } catch (e) { return {n: 0, until: 0}; } }
function lockApp() {
  if (!META) return;
  closeModal(); Cry.key = null; TYPES.forEach(t => S[t] = []); S.settings = {...DEF_SETTINGS}; ready = false;
  $('#main').innerHTML = ''; showLock();
}
function showLock(recovery = false) {
  const L = $('#lock'); L.hidden = false;
  L.innerHTML = `<form class="lbox" id="lkF"><div class="brand" style="margin-bottom:24px"><span class="mark"></span>জীবনখাতা</div><h1 style="margin-bottom:14px">${recovery ? 'রিকভারি কোড দিন' : 'পিন দিন'}</h1>
  <input id="lkIn" type="password" autocomplete="off" ${recovery ? 'placeholder="XXXXX-XXXXX-XXXXX-XXXXX" style="letter-spacing:.05em;font-size:18px"' : 'inputmode="numeric"'} aria-label="${recovery ? 'রিকভারি কোড' : 'পিন'}">
  <p id="lkMsg" class="muted" style="min-height:1.6em;margin:10px 0"></p><button class="acc" type="submit" style="width:100%">খুলুন</button>
  <p style="margin-top:16px"><button type="button" class="ghost" style="color:var(--bg)" id="lkAlt">${recovery ? 'পিন দিয়ে খুলুন' : 'পিন ভুলে গেছি'}</button></p></form>`;
  $('#lkIn').focus();
  $('#lkAlt').onclick = () => showLock(!recovery);
  $('#lkF').onsubmit = async e => {
    e.preventDefault(); const fs = failState();
    if (Date.now() < fs.until) { $('#lkMsg').textContent = bn(Math.ceil((fs.until - Date.now()) / 1000)) + ' সেকেন্ড পর আবার চেষ্টা করুন'; return; }
    const v = $('#lkIn').value.trim(); if (!v) return;
    $('#lkMsg').textContent = 'যাচাই হচ্ছে…';
    try {
      Cry.key = await Cry.unwrap(recovery ? META.wr : META.wp, recovery ? v.toUpperCase().replace(/[^A-Z0-9]/g, '') : toEn(v));
      localStorage.setItem('jk-fail', '{"n":0,"until":0}');
      L.hidden = true; await startApp();
      if (recovery) { toast('নতুন পিন ঠিক করুন'); ACT.pinChange(); }
    } catch (err) {
      Cry.key = null; const n = fs.n + 1, wait = n >= 3 ? 30000 * 2 ** (n - 3) : 0;
      localStorage.setItem('jk-fail', JSON.stringify({n, until: Date.now() + wait}));
      $('#lkMsg').textContent = 'ভুল হয়েছে' + (wait ? '। ' + bn(Math.round(wait / 1000)) + ' সেকেন্ড অপেক্ষা করুন' : ''); $('#lkIn').value = '';
    }
  };
}
let idleT;
function resetIdle() { clearTimeout(idleT); if (META && Cry.key && +S.settings.autoLock > 0) idleT = setTimeout(lockApp, +S.settings.autoLock * 60000); }
['pointerdown', 'keydown', 'scroll'].forEach(ev => addEventListener(ev, resetIdle, {passive: true}));
