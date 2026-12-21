'use strict';
/* ===== মোবাইল সময়: Android অ্যাপ "জীবনখাতা সময়" যা পাঠায় ===== */
const SCR_GROUPS = [
  ['social', 'সোশ্যাল মিডিয়া', '#2f6fd1', ['com.facebook.katana', 'com.facebook.lite', 'com.instagram', 'com.twitter', 'com.zhiliaoapp', 'com.ss.android.ugc', 'com.snapchat', 'com.linkedin', 'com.reddit', 'com.pinterest', 'com.likee', 'video.like']],
  ['chat', 'মেসেজিং ও কল', '#0a7d43', ['com.whatsapp', 'com.facebook.orca', 'com.facebook.mlite', 'com.imo.android', 'org.telegram', 'com.viber', 'org.thoughtcrime.securesms', 'im.thebot', 'com.google.android.apps.messaging', 'com.samsung.android.messaging', 'com.google.android.dialer', 'com.android.dialer', 'com.samsung.android.dialer', 'us.zoom', 'com.google.android.apps.meetings']],
  ['video', 'ভিডিও ও বিনোদন', '#c62f2a', ['com.google.android.youtube', 'app.revanced', 'com.netflix', 'com.amazon.avod', 'com.hoichoi', 'com.bongo', 'com.toffee', 'com.chorki', 'com.mxtech', 'com.spotify', 'com.google.android.apps.youtube.music']],
  ['ai', 'AI সহকারী', '#8a3ffc', ['com.anthropic', 'com.openai', 'com.google.android.apps.bard', 'ai.perplexity', 'com.microsoft.copilot', 'com.deepseek']],
  ['news', 'খবর ও পত্রিকা', '#a35b00', ['prothomalo', 'bdnews24', 'jugantor', 'kalerkantho', 'thedailystar', 'ittefaq', 'samakal', 'bbc', 'com.google.android.apps.magazines', 'news', 'dhakatribune', 'banglanews', 'jagonews', 'somoynews']],
  ['web', 'ব্রাউজার', '#0f8b8d', ['com.android.chrome', 'org.mozilla', 'com.opera', 'com.microsoft.emmx', 'com.sec.android.app.sbrowser', 'com.brave', 'com.UCMobile', 'com.duckduckgo']],
  ['study', 'পড়াশোনা ও কাজ', '#3f7d20', ['com.duolingo', 'tenminuteschool', 'classroom', 'com.google.android.apps.docs', 'com.microsoft.office', 'com.adobe.reader', 'com.google.android.keep', 'org.wikipedia', 'quran', 'com.google.android.gm']],
  ['game', 'গেম', '#e07b00', ['game', 'com.supercell', 'com.tencent.ig', 'com.dts.freefire', 'com.king.', 'com.miniclip', 'com.garena', 'com.activision', 'com.pubg']]
];
const SCR_OTHER = ['other', 'অন্যান্য', '#6b6b66'];
function scrGroup(pkg) {
  for (const g of SCR_GROUPS) if (g[3].some(k => pkg.includes(k))) return g;
  return SCR_OTHER;
}
let SCR = {rows: null, loading: false, err: '', at: 0, days: 7, timer: null};
async function scrLoad(force) {
  if (Store.mode !== 'supa' || SCR.loading) return;
  if (!force && SCR.at && Date.now() - SCR.at < 60000) return;
  SCR.loading = true;
  try {
    const from = addDays(today(), -60), out = [], step = 1000;
    for (let i = 0; ; i += step) {
      const {data, error} = await Store.supa.from('jk_usage').select('device,day,pkg,app,secs,opens').gte('day', from).order('day').range(i, i + step - 1);
      if (error) throw error;
      out.push(...data);
      if (data.length < step) break;
    }
    SCR.rows = out; SCR.err = ''; SCR.at = Date.now();
  } catch (e) {
    console.warn(e);
    SCR.err = /jk_usage/.test(String(e && e.message)) ? 'Supabase-এ jk_usage টেবিল এখনো তৈরি হয়নি (supabase/usage.sql চালান)' : !navigator.onLine ? 'ইন্টারনেট সংযোগ নেই' : 'তথ্য আনা যায়নি';
  }
  SCR.loading = false; SCR.at = Date.now();
  if (VIEW === 'screen') render();
}
const scrMin = s => (+s || 0) / 60;
ACT.scrDays = d => { SCR.days = +d.n; render(); };
ACT.scrRefresh = () => { scrLoad(true); toast('হালনাগাদ হচ্ছে…'); };
V.screen = {
  render() {
    const head = `<div class="vhead"><div><h1>মোবাইল সময়</h1><p class="muted">ফোনে কোন অ্যাপে কতক্ষণ, নিজে থেকে লেখা</p></div><div class="acts"><span class="seg">${[[1, 'আজ'], [7, '৭ দিন'], [30, '৩০ দিন']].map(([n, l]) => `<button class="${SCR.days === n ? '' : 'line '}sm" data-act="scrDays" data-n="${n}">${l}</button>`).join('')}</span><button class="line sm" data-act="scrRefresh">হালনাগাদ</button></div></div>`;
    if (Store.mode !== 'supa') return head + `<div class="card accb"><h3>Supabase লগইন লাগবে</h3><p>ফোনের অ্যাপ-ব্যবহারের হিসাব Supabase-এ জমা হয়। জীবনখাতার অনলাইন সংস্করণে (mamunurbangla.github.io/jibonkhata) লগইন করে এই পাতা খুলুন।</p></div>`;
    if (!SCR.rows) { scrLoad(); return head + `<div class="card"><p>${SCR.err ? esc(SCR.err) : 'তথ্য আনা হচ্ছে…'}</p></div>`; }
    const to = today(), from = addDays(to, -(SCR.days - 1));
    const rows = SCR.rows.filter(r => r.day >= from && r.day <= to);
    const total = sum(rows, r => scrMin(r.secs));
    const devices = [...new Set(SCR.rows.map(r => r.device))];
    if (!SCR.rows.length) return head + `<div class="card accb"><h3>এখনো কোনো তথ্য আসেনি</h3><ol><li>ফোনে <b>জীবনখাতা সময়</b> অ্যাপটি ইনস্টল করুন (github.com/Mamunurbangla/jibonkhata/releases)।</li><li>এই একই ইমেইল-পাসওয়ার্ডে লগইন করুন।</li><li>"Usage access" অনুমতি দিন, তারপর <b>এখনই সিঙ্ক</b> চাপুন।</li></ol>${SCR.err ? `<p class="small muted">${esc(SCR.err)}</p>` : ''}</div>`;
    const byApp = {}, byGroup = {}, byDay = {};
    rows.forEach(r => {
      const a = byApp[r.pkg] || (byApp[r.pkg] = {l: r.app, v: 0, o: 0, g: scrGroup(r.pkg)});
      a.v += scrMin(r.secs); a.o += +r.opens || 0;
      const g = scrGroup(r.pkg); byGroup[g[0]] = (byGroup[g[0]] || 0) + scrMin(r.secs);
      byDay[r.day] = (byDay[r.day] || 0) + scrMin(r.secs);
    });
    const apps = Object.values(byApp).sort((a, b) => b.v - a.v);
    const opens = sum(apps, a => a.o);
    const groups = [...SCR_GROUPS, SCR_OTHER].filter(g => byGroup[g[0]]).map(g => ({l: g[1], v: byGroup[g[0]], c: g[2], dot: 1})).sort((a, b) => b.v - a.v);
    const prevFrom = addDays(from, -SCR.days), prevTo = addDays(from, -1);
    const prevRows = SCR.rows.filter(r => r.day >= prevFrom && r.day <= prevTo);
    // আগের সময়ের পুরো হিসাব থাকলেই তুলনা দেখাই
    const prev = new Set(prevRows.map(r => r.day)).size >= SCR.days ? sum(prevRows, r => scrMin(r.secs)) : 0;
    const days = SCR.days === 1 ? [] : Array.from({length: SCR.days}, (_, i) => addDays(from, i));
    const social = (byGroup.social || 0) + (byGroup.video || 0) + (byGroup.game || 0);
    return head + `
    <div class="kpis">
      <div class="kpi"><div class="l">${SCR.days === 1 ? 'আজ মোট' : 'দৈনিক গড়'}</div><div class="v num">${hrs(total / SCR.days)}</div>${prev ? `<div class="small muted">আগের ${SCR.days === 1 ? 'দিনের' : bn(SCR.days) + ' দিনের'} চেয়ে ${total >= prev ? bn(Math.round((total - prev) / prev * 100)) + '% বেশি' : bn(Math.round((prev - total) / prev * 100)) + '% কম'}</div>` : ''}</div>
      <div class="kpi"><div class="l">সোশ্যাল, ভিডিও ও গেম</div><div class="v num">${hrs(social / SCR.days)}</div><div class="small muted">মোট সময়ের ${bn(total ? Math.round(social / total * 100) : 0)}%</div></div>
      <div class="kpi"><div class="l">অ্যাপ খোলা</div><div class="v num">${bn(Math.round(opens / SCR.days))} বার</div><div class="small muted">${SCR.days === 1 ? 'আজ' : 'দিনে গড়ে'}</div></div>
    </div>
    ${days.length ? `<div class="section"><h2>দিনভিত্তিক</h2>${cols(days.map(d => ({l: SCR.days <= 7 ? dayLabel(d).slice(0, 6) : (d.endsWith('01') || d === from ? bn(+d.slice(8)) : ''), t: d + ': ' + hrs(byDay[d] || 0), a: byDay[d] || 0})), ['a'])}</div>` : ''}
    <div class="grid two">
      <div class="section"><h2>ধরন অনুযায়ী</h2>${bars(groups, hrs)}</div>
      <div class="section"><h2>সবচেয়ে বেশি সময় যেসব অ্যাপে</h2>${bars(apps.slice(0, 15).map(a => ({l: a.l, v: a.v, c: a.g[2], dot: 1})), hrs)}</div>
    </div>
    <p class="small muted" style="margin-top:14px">ডিভাইস: ${devices.map(esc).join(', ')} · ${SCR.at ? 'হালনাগাদ ' + (d => bn(pad(d.getHours()) + ':' + pad(d.getMinutes())))(new Date(SCR.at)) : ''} · ফোন প্রতি ১৫ মিনিটে তথ্য পাঠায়। ব্রাউজারে পত্রিকা পড়লে সেটি "ব্রাউজার"-এ গোনা হয়।</p>`;
  },
  after() {
    clearInterval(SCR.timer);
    SCR.timer = setInterval(() => { if (VIEW === 'screen' && !document.hidden) scrLoad(true); else clearInterval(SCR.timer); }, 120000);
    scrLoad();
  }
};
