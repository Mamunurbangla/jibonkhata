'use strict';
/* ===== রোভার স্কাউট ফান্ড: প্রাপ্তি, খরচ, বিল-ভাউচার, উৎসে ভ্যাট ও আয়কর কর্তন ===== */
const fyOf = d => { const y = +d.slice(0, 4), m = +d.slice(5, 7); return m >= 7 ? y : y - 1; };
const fyLabel = y => bn(y) + '-' + bn(String(y + 1).slice(2));
const fyRange = y => [y + '-07-01', (y + 1) + '-06-30'];
const FUND_IN = [['draw', 'ফান্ড থেকে উত্তোলন / অগ্রিম'], ['grant', 'বরাদ্দ / অনুদান'], ['fee', 'সদস্য চাঁদা'], ['other', 'অন্যান্য প্রাপ্তি']];
const FUND_INL = Object.fromEntries(FUND_IN);
const r2 = n => Math.round((+n || 0) * 100) / 100;
/* ভ্যাট ও আয়কর হিসাব। বিলের টাকায় ভ্যাট ধরা থাকলে: ভ্যাট = বিল × হার / (১০০ + হার); আয়কর = (বিল − ভ্যাট) × হার */
function taxCalc(gross, vat, it, incl = true) {
  gross = +gross || 0; vat = +vat || 0; it = +it || 0;
  const v = incl ? gross * vat / (100 + vat) : gross * vat / 100;
  const base = incl ? gross - v : gross;
  const i = base * it / 100;
  const total = incl ? gross : gross + v;
  return {vat: r2(v), it: r2(i), base: r2(base), net: r2(total - v - i), total: r2(total)};
}
const fhead = id => byId('fhead', id);
const fexp = f => taxCalc(f.amt, f.vat, f.it, f.incl !== false);
/* ডিফল্ট খাত। হারগুলো ২০২৬-২৭ অর্থবছরের সরকারি বিলে কর্তনের প্রচলিত তালিকা থেকে নেওয়া; অফিসের সার্কুলারের সাথে মিলিয়ে নিন। */
function seedHeads() {
  [['মুদ্রণ ও মনিহারি (স্টেশনারি)', 10, 5], ['কম্পিউটার সামগ্রী', 10, 5], ['ক্যাম্প ও হাইকিং সরঞ্জাম', 10, 5], ['ইউনিফর্ম, ব্যাজ ও স্কার্ফ', 10, 5],
    ['খাবার ও আপ্যায়ন (রেস্তোরাঁ)', 5, 5], ['পরিষ্কার-পরিচ্ছন্নতা সামগ্রী', 10, 5], ['ঔষধ ও প্রাথমিক চিকিৎসা', 10, 5], ['পুরস্কার, সনদ ও ক্রেস্ট', 10, 5],
    ['সমাজসেবা কার্যক্রম', 10, 5], ['সম্মানী', 0, 20], ['যাতায়াত ভাড়া (বাস, ট্রেন, লঞ্চ)', 0, 0], ['প্রশিক্ষণ, রেজিস্ট্রেশন ও বার্ষিক চাঁদা (স্কাউট সংগঠনে)', 0, 0], ['অন্যান্য', 10, 5]]
    .forEach(([name, vat, it], i) => save('fhead', {name, vat, it, budget: '', code: '', ord: i}));
}
let FY = fyOf(today()), FTAB = 'exp', FQ = '';
ACT.fundFy = d => { FY += +d.d; render(); };
ACT.fundTab = d => { FTAB = d.v; render(); };
const fundIn = () => { const [a, b] = fyRange(FY); return S.ftx.filter(f => f.date >= a && f.date <= b); };
function fundStats(list = fundIn()) {
  const ins = list.filter(f => f.kind === 'in'), rets = list.filter(f => f.kind === 'ret'), ex = list.filter(f => f.kind === 'exp');
  const rec = sum(ins, f => f.amt), ret = sum(rets, f => f.amt);
  let gross = 0, vat = 0, it = 0, vatDue = 0, itDue = 0, out = 0, own = 0, vch = 0;
  ex.forEach(f => { const c = fexp(f); gross += c.total; vat += c.vat; it += c.it; if (!f.vatDep) vatDue += c.vat; if (!f.itDep) itDue += c.it;
    if (f.src === 'own') { if (f.reimb) out += c.net; else own += c.net; } else out += c.net;
    if (f.vatDep) out += c.vat; if (f.itDep) out += c.it; if (!f.vch) vch++; });
  return {rec, ret, gross, vat, it, vatDue, itDue, hand: rec - ret - out, own, vch, count: ex.length};
}
/* প্রাপ্তি ফর্ম */
function fundInForm(f = {}) {
  form(f.id ? 'প্রাপ্তি বদলান' : 'ফান্ডে প্রাপ্তি / উত্তোলন', [
    {k: 'src', l: 'ধরন', type: 'select', opts: FUND_IN}, {k: 'amt', l: 'টাকা', type: 'calc', req: 1}, {k: 'date', l: 'তারিখ', type: 'date', req: 1},
    {k: 'ref', l: 'চেক / ভাউচার / রসিদ নম্বর'}, {k: 'note', l: 'বিবরণ', ph: 'যেমন বার্ষিক ক্যাম্পের অগ্রিম'}
  ], {src: 'draw', date: today(), ...f}, o => { save('ftx', {...f, ...o, kind: 'in'}); toast('সংরক্ষিত'); }, {onDelete: f.id ? () => del('ftx', f.id) : null});
}
function fundRetForm(f = {}) {
  form(f.id ? 'ফেরত বদলান' : 'অব্যয়িত টাকা ফান্ডে ফেরত / সমন্বয়', [
    {k: 'amt', l: 'টাকা', type: 'calc', req: 1, def: f.id ? '' : Math.max(0, r2(fundStats().hand - fundStats().vatDue - fundStats().itDue)), hint: 'প্রস্তাবিত পরিমাণ: হাতে থাকা টাকা থেকে জমা-বাকি ভ্যাট ও আয়কর বাদে'},
    {k: 'date', l: 'তারিখ', type: 'date', req: 1, def: today()}, {k: 'ref', l: 'চালান / রসিদ নম্বর'}, {k: 'note', l: 'বিবরণ'}
  ], f, o => { save('ftx', {...f, ...o, kind: 'ret'}); toast('সংরক্ষিত'); }, {onDelete: f.id ? () => del('ftx', f.id) : null});
}
/* খরচ (বিল) ফর্ম: খাত বাছলেই হার বসে, ভ্যাট-আয়কর নিজে হিসাব হয় */
function fundExpForm(f = {}) {
  if (!S.fhead.length) seedHeads();
  const heads = [...S.fhead].sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99));
  const h0 = f.head ? fhead(f.head) : heads[0];
  const calcBox = '<div id="fxCalc" class="kpis" style="margin:4px 0 0"></div>';
  form(f.id ? 'বিল বদলান' : 'নতুন খরচ (বিল-ভাউচার)', [
    {k: 'head', l: 'খরচের খাত', type: 'select', opts: heads.map(h => [h.id, h.name + ' (ভ্যাট ' + bn(h.vat) + '%, আয়কর ' + bn(h.it) + '%)'])},
    {k: 'desc', l: 'কী কেনা হলো', req: 1, ph: 'যেমন ১০টি তাঁবু'}, {k: 'vendor', l: 'বিক্রেতা / প্রতিষ্ঠান', ph: 'দোকানের নাম'},
    {k: 'amt', l: 'বিলের মোট টাকা', type: 'calc', req: 1}, {k: 'date', l: 'তারিখ', type: 'date', req: 1},
    {k: 'incl', l: 'বিলের টাকার মধ্যেই ভ্যাট ধরা আছে (সরকারি বিলে সাধারণত তাই)', type: 'check', def: true},
    {k: 'vat', l: 'ভ্যাট %', type: 'number', step: 'any'}, {k: 'it', l: 'আয়কর %', type: 'number', step: 'any'},
    {k: 'calc', l: 'হিসাব', type: 'html'},
    {k: 'vchNo', l: 'ভাউচার / বিল নম্বর'}, {k: 'src', l: 'টাকা কোথা থেকে দিলেন', type: 'seg', opts: [['fund', 'ফান্ডের টাকা'], ['own', 'নিজের পকেট (ফেরত পাবো)']]},
    {k: 'reimb', l: 'নিজের টাকা ফান্ড থেকে ফেরত পেয়েছি', type: 'check', show: v => v.src === 'own'},
    {k: 'vch', l: 'বিল-ভাউচার অফিসে জমা দিয়েছি', type: 'check'},
    {k: 'vatDep', l: 'ভ্যাট সরকারি কোষাগারে জমা হয়েছে', type: 'check'}, {k: 'vatCh', l: 'ভ্যাট চালান নম্বর / তারিখ', show: v => v.vatDep},
    {k: 'itDep', l: 'আয়কর সরকারি কোষাগারে জমা হয়েছে', type: 'check'}, {k: 'itCh', l: 'আয়কর চালান নম্বর / তারিখ', show: v => v.itDep},
    {k: 'note', l: 'নোট', type: 'textarea'}
  ], {head: h0?.id, vat: h0?.vat ?? 0, it: h0?.it ?? 0, date: today(), src: 'fund', incl: true, ...f}, o => {
    if (!(o.amt > 0)) { toast('টাকার পরিমাণ দিন'); return false; }
    const x = {...f, ...o, kind: 'exp', vat: +o.vat || 0, it: +o.it || 0}; delete x.calc; save('ftx', x);
    const c = fexp(x); toast('সংরক্ষিত · ভ্যাট ' + money(c.vat) + ', আয়কর ' + money(c.it));
  }, {onDelete: f.id ? () => del('ftx', f.id) : null, mount: b => {
    b.querySelector('[data-fk="calc"]').innerHTML = '<label>স্বয়ংক্রিয় হিসাব</label>' + calcBox;
    const upd = () => { const amt = calc(b.querySelector('#f_amt').value) || 0, c = taxCalc(amt, toEn(b.querySelector('#f_vat').value), toEn(b.querySelector('#f_it').value), b.querySelector('#f_incl').checked);
      b.querySelector('#fxCalc').innerHTML = `<div class="kpi"><div class="l">ভ্যাট কর্তন</div><div class="v num">${money(c.vat)}</div></div><div class="kpi"><div class="l">আয়কর কর্তন</div><div class="v num">${money(c.it)}</div></div><div class="kpi hi"><div class="l">বিক্রেতা পাবেন</div><div class="v num">${money(c.net)}</div></div><div class="kpi"><div class="l">ভিত্তিমূল্য (ভ্যাট ছাড়া)</div><div class="v num">${money(c.base)}</div></div>`; };
    b.querySelector('#f_head').addEventListener('change', e => { const h = fhead(e.target.value); if (h) { b.querySelector('#f_vat').value = h.vat; b.querySelector('#f_it').value = h.it; } upd(); });
    b.addEventListener('input', upd); b.addEventListener('change', upd); upd();
  }});
}
ACT.fundIn = () => fundInForm();
ACT.fundExp = () => fundExpForm();
ACT.fundRet = () => fundRetForm();
ACT.fundEdit = d => { const f = byId('ftx', d.id); if (!f) return; (f.kind === 'in' ? fundInForm : f.kind === 'ret' ? fundRetForm : fundExpForm)(f); };
ACT.fundVch = d => { const f = byId('ftx', d.id); f.vch = !f.vch; save('ftx', f); render(); };
/* খাত ও হার তালিকা */
function fheadForm(h = {}) {
  form(h.id ? 'খাত বদলান' : 'নতুন খরচের খাত', [
    {k: 'name', l: 'খাতের নাম', req: 1}, {k: 'code', l: 'অর্থনৈতিক কোড (থাকলে)'}, {k: 'vat', l: 'ভ্যাট কর্তন %', type: 'number', step: 'any', def: 0}, {k: 'it', l: 'আয়কর কর্তন %', type: 'number', step: 'any', def: 0},
    {k: 'budget', l: 'এই অর্থবছরের বরাদ্দ (ঐচ্ছিক)', type: 'calc'}
  ], h, o => save('fhead', {...h, ...o, vat: +o.vat || 0, it: +o.it || 0, ord: h.ord ?? S.fhead.length}), {onDelete: h.id ? () => { if (S.ftx.some(f => f.head === h.id)) { toast('এই খাতে বিল আছে, মোছা যাবে না'); return; } del('fhead', h.id); } : null});
}
ACT.fheadNew = () => fheadForm();
ACT.fheadEdit = d => fheadForm(byId('fhead', d.id));
/* একসাথে জমা চিহ্নিত */
ACT.fundDeposit = d => {
  const k = d.k, list = fundIn().filter(f => f.kind === 'exp' && !f[k + 'Dep'] && fexp(f)[k] > 0), tot = sum(list, f => fexp(f)[k]);
  if (!list.length) { toast('জমা বাকি নেই'); return; }
  form((k === 'vat' ? 'ভ্যাট' : 'আয়কর') + ' জমা: ' + money(tot), [{k: 'ch', l: 'চালান নম্বর', req: 1}, {k: 'd', l: 'জমার তারিখ', type: 'date', def: today()}], {}, o => {
    list.forEach(f => { f[k + 'Dep'] = true; f[k + 'Ch'] = o.ch + ' · ' + o.d; save('ftx', f); }); toast(bn(list.length) + 'টি বিলে জমা চিহ্নিত হলো');
  }, {saveLabel: 'সব বিলে জমা চিহ্নিত করুন'});
};
ACT.fundCsv = () => {
  const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const head = ['তারিখ', 'ধরন', 'খাত', 'বিবরণ', 'বিক্রেতা', 'ভাউচার নং', 'বিলের টাকা', 'ভ্যাট %', 'ভ্যাট', 'আয়কর %', 'আয়কর', 'বিক্রেতার প্রাপ্য', 'ভাউচার জমা', 'ভ্যাট জমা', 'আয়কর জমা', 'উৎস'];
  const rows = fundIn().sort((a, b) => a.date.localeCompare(b.date)).map(f => { if (f.kind !== 'exp') return [f.date, f.kind === 'in' ? FUND_INL[f.src] : 'ফান্ডে ফেরত', '', f.note, '', f.ref, f.amt, '', '', '', '', '', '', '', '', ''].map(q).join(','); const c = fexp(f); return [f.date, 'খরচ', fhead(f.head)?.name, f.desc, f.vendor, f.vchNo, c.total, f.vat, c.vat, f.it, c.it, c.net, f.vch ? 'হ্যাঁ' : 'না', f.vatDep ? f.vatCh || 'হ্যাঁ' : 'না', f.itDep ? f.itCh || 'হ্যাঁ' : 'না', f.src === 'own' ? (f.reimb ? 'নিজের (ফেরত পেয়েছি)' : 'নিজের (ফেরত বাকি)') : 'ফান্ড'].map(q).join(','); });
  saveFile('scout-fund-' + FY + '-' + (FY + 1) + '.csv', '\ufeff' + head.map(q).join(',') + '\n' + rows.join('\n'), 'text/csv');
};
ACT.fundStatement = () => {
  const s = fundStats(), ex = fundIn().filter(f => f.kind === 'exp').sort((a, b) => a.date.localeCompare(b.date)), ins = fundIn().filter(f => f.kind !== 'exp').sort((a, b) => a.date.localeCompare(b.date));
  const td = 'style="border:1px solid #999;padding:4px 6px"', tdn = 'style="border:1px solid #999;padding:4px 6px;text-align:right"';
  const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"><title>রোভার স্কাউট ফান্ড: আয়-ব্যয় বিবরণী</title><style>body{font-family:"Hind Siliguri","Noto Sans Bengali",sans-serif;padding:24px;color:#111}table{border-collapse:collapse;width:100%;font-size:13px;margin:10px 0 20px}th{background:#eee}h1{font-size:22px}</style></head><body>
  <h1>রোভার স্কাউট ফান্ড: আয়-ব্যয় বিবরণী</h1><p>অর্থবছর ${fyLabel(FY)} · প্রস্তুতের তারিখ ${dateBn(today())}${S.settings.name ? ' · প্রস্তুতকারী: ' + esc(S.settings.name) + ', আরএসএল' : ''}</p>
  <h2>সারসংক্ষেপ</h2><table><tr><td ${td}>মোট প্রাপ্তি</td><td ${tdn}>${money(s.rec)}</td></tr><tr><td ${td}>মোট খরচ (বিলের টাকা)</td><td ${tdn}>${money(s.gross)}</td></tr><tr><td ${td}>উৎসে কর্তনকৃত ভ্যাট</td><td ${tdn}>${money(s.vat)} (জমা বাকি ${money(s.vatDue)})</td></tr><tr><td ${td}>উৎসে কর্তনকৃত আয়কর</td><td ${tdn}>${money(s.it)} (জমা বাকি ${money(s.itDue)})</td></tr><tr><td ${td}>ফান্ডে ফেরত</td><td ${tdn}>${money(s.ret)}</td></tr><tr><td ${td}><b>হাতে অবশিষ্ট</b></td><td ${tdn}><b>${money(s.hand)}</b></td></tr></table>
  <h2>প্রাপ্তি ও ফেরত</h2><table><tr><th ${td}>তারিখ</th><th ${td}>ধরন</th><th ${td}>বিবরণ</th><th ${td}>রসিদ/চেক</th><th ${td}>টাকা</th></tr>${ins.map(f => `<tr><td ${td}>${dateBn(f.date)}</td><td ${td}>${f.kind === 'in' ? FUND_INL[f.src] : 'ফান্ডে ফেরত'}</td><td ${td}>${esc(f.note)}</td><td ${td}>${esc(f.ref)}</td><td ${tdn}>${money(f.amt)}</td></tr>`).join('')}</table>
  <h2>খরচ ও উৎসে কর্তন</h2><table><tr><th ${td}>ক্র.</th><th ${td}>তারিখ</th><th ${td}>খাত</th><th ${td}>বিবরণ ও বিক্রেতা</th><th ${td}>ভাউচার</th><th ${td}>বিলের টাকা</th><th ${td}>ভ্যাট</th><th ${td}>আয়কর</th><th ${td}>বিক্রেতার প্রাপ্য</th></tr>${ex.map((f, i) => { const c = fexp(f); return `<tr><td ${td}>${bn(i + 1)}</td><td ${td}>${dateBn(f.date)}</td><td ${td}>${esc(fhead(f.head)?.name || '')}</td><td ${td}>${esc(f.desc)}${f.vendor ? ', ' + esc(f.vendor) : ''}</td><td ${td}>${esc(f.vchNo || '')}</td><td ${tdn}>${money(c.total)}</td><td ${tdn}>${money(c.vat)} (${bn(f.vat)}%)</td><td ${tdn}>${money(c.it)} (${bn(f.it)}%)</td><td ${tdn}>${money(c.net)}</td></tr>`; }).join('')}
  <tr><th ${td} colspan="5">মোট</th><th ${tdn}>${money(s.gross)}</th><th ${tdn}>${money(s.vat)}</th><th ${tdn}>${money(s.it)}</th><th ${tdn}>${money(s.gross - s.vat - s.it)}</th></tr></table>
  <h2>খাতভিত্তিক খরচ</h2><table><tr><th ${td}>খাত</th><th ${td}>বরাদ্দ</th><th ${td}>খরচ</th><th ${td}>অবশিষ্ট</th></tr>${S.fhead.map(h => { const sp = sum(ex.filter(f => f.head === h.id), f => fexp(f).total); return sp || h.budget ? `<tr><td ${td}>${esc(h.name)}</td><td ${tdn}>${h.budget ? money(h.budget) : '—'}</td><td ${tdn}>${money(sp)}</td><td ${tdn}>${h.budget ? money(h.budget - sp) : '—'}</td></tr>` : ''; }).join('')}</table>
  <p style="margin-top:40px">স্বাক্ষর: ____________________ &nbsp;&nbsp;&nbsp;&nbsp; তারিখ: ____________</p><p style="font-size:12px;color:#555">ভ্যাট = বিল × হার ÷ (১০০ + হার); আয়কর = (বিল − ভ্যাট) × হার। ব্রাউজারে খুলে Ctrl+P চাপলে প্রিন্ট বা PDF করা যাবে।</p></body></html>`;
  saveFile('scout-fund-statement-' + FY + '-' + (FY + 1) + '.html', html, 'text/html');
};
V.fund = {
  render() {
    if (!S.fhead.length) seedHeads();
    const s = fundStats(), list = fundIn(), ex = list.filter(f => f.kind === 'exp');
    const q = toEn(FQ).toLowerCase(), qf = f => !q || [f.desc, f.vendor, f.vchNo, f.note, f.ref, fhead(f.head)?.name].join(' ').toLowerCase().includes(q);
    const heads = [...S.fhead].sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99));
    let body = '';
    if (FTAB === 'exp') body = `<input id="fq" value="${esc(FQ)}" placeholder="খুঁজুন: বিবরণ, দোকান, ভাউচার নম্বর" aria-label="খরচ খুঁজুন" style="margin-bottom:10px"><div class="scroll"><table class="stack"><thead><tr><th>তারিখ</th><th>বিবরণ</th><th class="n">বিল</th><th class="n">ভ্যাট</th><th class="n">আয়কর</th><th class="n">বিক্রেতা পাবেন</th><th>অবস্থা</th></tr></thead><tbody>${ex.filter(qf).sort((a, b) => b.date.localeCompare(a.date)).map(f => { const c = fexp(f); return `<tr><td>${dateBn(f.date)}</td><td data-act="fundEdit" data-id="${f.id}" style="cursor:pointer"><b>${esc(f.desc)}</b><br><span class="small muted">${esc(fhead(f.head)?.name || '')}${f.vendor ? ' · ' + esc(f.vendor) : ''}${f.vchNo ? ' · ভাউচার ' + esc(f.vchNo) : ''}</span></td><td class="n">${money(c.total)}</td><td class="n">${money(c.vat)}<br><span class="small muted">${bn(f.vat)}%</span></td><td class="n">${money(c.it)}<br><span class="small muted">${bn(f.it)}%</span></td><td class="n"><b>${money(c.net)}</b></td><td><button class="sm ${f.vch ? 'acc' : 'line'}" data-act="fundVch" data-id="${f.id}">${f.vch ? 'ভাউচার জমা' : 'ভাউচার বাকি'}</button>${c.vat && !f.vatDep ? ' <span class="tag r">ভ্যাট বাকি</span>' : ''}${c.it && !f.itDep ? ' <span class="tag r">আয়কর বাকি</span>' : ''}${f.src === 'own' ? ` <span class="tag ${f.reimb ? 'g' : 'y'}">${f.reimb ? 'নিজের টাকা ফেরত পেয়েছি' : 'নিজের টাকা, ফেরত বাকি'}</span>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">এই অর্থবছরে কোনো খরচ নেই</td></tr>'}</tbody></table></div>`;
    else if (FTAB === 'heads') body = `<p class="muted small" style="margin-bottom:8px">খাত বাছলেই বিলে এই হার বসে যায়, প্রতিটি বিলে আলাদা করে বদলানোও যায়। হারগুলো ২০২৬-২৭ অর্থবছরের প্রচলিত তালিকা থেকে নেওয়া। আপনার কলেজের হিসাব শাখা বা জেলা হিসাবরক্ষণ অফিসের সার্কুলারের সাথে একবার মিলিয়ে নিন।</p>${heads.map(h => { const sp = sum(ex.filter(f => f.head === h.id), f => fexp(f).total), p = h.budget ? sp / h.budget * 100 : 0; return `<div class="row" style="display:block;cursor:pointer" data-act="fheadEdit" data-id="${h.id}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(h.name)}${h.code ? ' <span class="muted small">' + esc(h.code) + '</span>' : ''}</b><span class="small">ভ্যাট <b>${bn(h.vat)}%</b> · আয়কর <b>${bn(h.it)}%</b> · খরচ <b class="num">${money(sp)}</b>${h.budget ? ' / ' + money(h.budget) : ''}</span></div>${h.budget ? `<div class="bar" style="margin-top:6px"><i class="${p >= 100 ? 'over' : p >= 80 ? 'near' : 'ok'}" style="width:${clamp(p, 0, 100)}%"></i></div>` : ''}</div>`; }).join('')}<p style="margin-top:12px"><button data-act="fheadNew">+ খাত</button></p>`;
    else if (FTAB === 'tax') { const pend = k => ex.filter(f => !f[k + 'Dep'] && fexp(f)[k] > 0); body = `<div class="grid two">${['vat', 'it'].map(k => { const p = pend(k), done = ex.filter(f => f[k + 'Dep'] && fexp(f)[k] > 0); return `<div class="card"><h3>${k === 'vat' ? 'ভ্যাট' : 'আয়কর'} <button class="sm acc" data-act="fundDeposit" data-k="${k}">জমা দিয়েছি</button></h3><p>জমা বাকি: <b class="num exp" style="font-size:22px">${money(sum(p, f => fexp(f)[k]))}</b> (${bn(p.length)}টি বিল)</p>${p.map(f => `<div class="row small"><span class="grow">${dateBn(f.date)} · ${esc(f.desc)}</span><span class="num">${money(fexp(f)[k])}</span></div>`).join('')}<p class="small muted" style="margin-top:8px">জমা হয়েছে: ${money(sum(done, f => fexp(f)[k]))}</p>${[...new Set(done.map(f => f[k + 'Ch']).filter(Boolean))].map(c => `<span class="tag">চালান ${esc(c)}</span>`).join('')}</div>`; }).join('')}</div>
      <div class="card plane section"><h3>হিসাবের নিয়ম</h3><p>বিলের টাকার মধ্যে ভ্যাট ধরা থাকলে: <b>ভ্যাট = বিল × হার ÷ (১০০ + হার)</b>। তারপর <b>আয়কর = (বিল − ভ্যাট) × হার</b>। বিক্রেতা পাবেন বিল − ভ্যাট − আয়কর। যেমন ১০,০০০ টাকার বিলে ১০% ভ্যাট ও ৫% আয়কর: ভ্যাট ${money(taxCalc(10000, 10, 5).vat)}, আয়কর ${money(taxCalc(10000, 10, 5).it)}, বিক্রেতা পাবেন ${money(taxCalc(10000, 10, 5).net)}।</p><p class="small muted">কর্তন করা ভ্যাট ও আয়কর ট্রেজারি চালান বা এ-চালানে সরকারি কোষাগারে জমা দিয়ে চালান নম্বর এখানে লিখে রাখুন।</p></div>`; }
    else body = `${list.filter(f => f.kind !== 'exp').sort((a, b) => b.date.localeCompare(a.date)).map(f => `<div class="row" data-act="fundEdit" data-id="${f.id}" style="cursor:pointer"><div class="grow"><b>${f.kind === 'in' ? FUND_INL[f.src] : 'ফান্ডে ফেরত / সমন্বয়'}</b><br><span class="small muted">${dateBn(f.date)}${f.ref ? ' · ' + esc(f.ref) : ''}${f.note ? ' · ' + esc(f.note) : ''}</span></div><b class="num ${f.kind === 'in' ? 'inc' : 'exp'}">${f.kind === 'in' ? '+' : '−'}${money(f.amt)}</b></div>`).join('') || '<div class="empty">কোনো প্রাপ্তি নেই</div>'}<p style="margin-top:12px"><button data-act="fundIn">+ প্রাপ্তি</button> <button class="line" data-act="fundRet">+ ফান্ডে ফেরত</button></p>`;
    return `<div class="vhead"><div><h1>রোভার স্কাউট ফান্ড</h1><p class="muted">অর্থবছর ${fyLabel(FY)} (১ জুলাই – ৩০ জুন) · ব্যক্তিগত হিসাব থেকে আলাদা</p></div><div class="acts"><span class="seg"><button class="line sm" data-act="fundFy" data-d="-1">আগের বছর</button><button class="line sm" data-act="fundFy" data-d="1">পরের বছর</button></span><button data-act="fundExp">+ খরচ (বিল)</button><button class="line" data-act="fundIn">+ প্রাপ্তি</button><button class="acc" data-act="scan" data-to="fund">ছবি থেকে</button></div></div>
    <div class="kpis"><div class="kpi"><div class="l">মোট প্রাপ্তি</div><div class="v num inc">${money(s.rec)}</div></div><div class="kpi"><div class="l">মোট খরচ (বিল)</div><div class="v num exp">${money(s.gross)}</div><div class="small muted">${bn(s.count)}টি বিল</div></div><div class="kpi hi"><div class="l">হাতে অবশিষ্ট</div><div class="v num">${money(s.hand)}</div><div class="small">এর মধ্যে কোষাগারে দিতে হবে ${money(s.vatDue + s.itDue)}</div></div>
      <div class="kpi"><div class="l">ভ্যাট জমা বাকি</div><div class="v num ${s.vatDue ? 'exp' : ''}">${money(s.vatDue)}</div></div><div class="kpi"><div class="l">আয়কর জমা বাকি</div><div class="v num ${s.itDue ? 'exp' : ''}">${money(s.itDue)}</div></div><div class="kpi"><div class="l">ভাউচার জমা বাকি</div><div class="v">${bn(s.vch)}টি</div></div>${s.own ? `<div class="kpi"><div class="l">নিজের পকেট থেকে, ফেরত পাওনা</div><div class="v num warn">${money(s.own)}</div></div>` : ''}</div>
    <div class="seg" style="margin-bottom:12px">${[['exp', 'খরচ ও বিল'], ['tax', 'ভ্যাট ও আয়কর'], ['heads', 'খাত ও হার'], ['in', 'প্রাপ্তি']].map(([k, l]) => `<button class="sm ${FTAB === k ? 'on' : ''}" data-act="fundTab" data-v="${k}">${l}</button>`).join('')}<button class="line sm" data-act="fundStatement">বিবরণী ডাউনলোড</button><button class="line sm" data-act="fundCsv">CSV (Excel)</button></div>
    ${body}`;
  },
  after() { const q = $('#fq'); if (q) q.oninput = () => { FQ = q.value; const pos = q.selectionStart; render(); const n = $('#fq'); n.focus(); n.setSelectionRange(pos, pos); }; }
};
