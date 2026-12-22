'use strict';
/* ===== শুরু ===== */
function seedDefaults() {
  const E = [['খাবার ও বাজার', '#0a7d43', ['রেস্টুরেন্ট', 'নাস্তা']], ['যাতায়াত', '#2f6fd1', ['রিকশা/সিএনজি', 'বাস/ট্রেন', 'জ্বালানি']], ['বাড়িভাড়া', '#111110'], ['বিল', '#a35b00', ['বিদ্যুৎ', 'গ্যাস', 'পানি', 'ইন্টারনেট']], ['মোবাইল রিচার্জ', '#6b6b66'],
    ['শিক্ষা', '#8a3ffc'], ['স্বাস্থ্য ও ওষুধ', '#c62f2a'], ['পোশাক', '#d4508b'], ['কেনাকাটা', '#e07b00'], ['বিনোদন', '#0f8b8d'], ['পরিবার', '#3f7d20'], ['উপহার ও দান', '#ffe600'], ['সাবস্ক্রিপশন', '#2f6fd1'], ['অন্যান্য', '#6b6b66']];
  E.forEach(([name, color, subs]) => { const p = save('cat', {name, kind: 'exp', color, parent: ''}); (subs || []).forEach(s => save('cat', {name: s, kind: 'exp', color, parent: p.id})); });
  [['বেতন', '#0a7d43'], ['ব্যবসা', '#2f6fd1'], ['ফ্রিল্যান্স', '#8a3ffc'], ['উপহার', '#d4508b'], ['অন্যান্য আয়', '#6b6b66']].forEach(([name, color]) => save('cat', {name, kind: 'inc', color, parent: ''}));
  [['নগদ', 'cash', '#111110'], ['bKash', 'mobile', '#d4508b'], ['ব্যাংক', 'bank', '#2f6fd1']].forEach(([name, kind, color]) => save('acc', {name, kind, color, open: 0, sym: '৳', rate: 1}));
  [['কাজ', 1, '#111110'], ['পড়াশোনা', 1, '#8a3ffc'], ['ব্যায়াম', 1, '#0a7d43'], ['নামাজ/ইবাদত', 1, '#3f7d20'], ['ঘুম', 0, '#2f6fd1'], ['পরিবার', 0, '#d4508b'], ['যাতায়াত', 0, '#6b6b66'], ['বিনোদন', 0, '#0f8b8d'], ['সোশ্যাল মিডিয়া', -1, '#c62f2a'], ['অলস সময়', -1, '#e07b00']]
    .forEach(([name, prod, color]) => save('tcat', {name, prod, color}));
  S.settings.created = today(); saveSettings();
}
async function startApp() {
  const st = await loadAll();
  if (st === 'locked') { showLock(); return; }
  if (st === 'empty') seedDefaults();
  runRecurring();
  ready = true;
  $('#lockBtn').hidden = !META;
  route(); resetIdle();
  if (st === 'empty') setTimeout(() => openModal('জীবনখাতায় স্বাগতম', `<p>আপনার টাকা, সময়, কাজ, অভ্যাস আর মন: সব এক জায়গায়।</p><ol><li>প্রথমে <b>লেনদেন</b> পাতায় অ্যাকাউন্টগুলোর শুরুর ব্যালেন্স ঠিক করুন।</li><li>প্রতিদিন খরচ লিখুন, আর "প্রয়োজন / চাহিদা / অপচয়" বাছুন।</li><li><b>অভ্যাস</b> আর <b>কাজ</b> যোগ করুন, দিনে একবার মুড লিখুন।</li><li><b>সেটিং ও নিরাপত্তা</b> থেকে পিন চালু করুন।</li></ol><p class="muted small">${Store.mode === 'db' ? 'ডেটা আপনার Claude অ্যাকাউন্টের ব্যক্তিগত অংশে থাকে, অন্য কেউ দেখতে পায় না, আর যেকোনো ডিভাইস থেকে একই ডেটা পাবেন।' : Store.mode === 'supa' ? 'ডেটা আপনার নিজের Supabase ডেটাবেসে থাকে, শুধু আপনার লগইনে খোলে, আর যেকোনো ডিভাইস থেকে একই ডেটা পাবেন।' : 'এখন ডেটা শুধু এই ব্রাউজারে থাকবে। নিয়মিত ব্যাকআপ নিন।'}</p><div class="mfoot"><button class="acc" data-act="closeModal">শুরু করি</button></div>`), 300);
}
ACT.logout = async () => {
  if (!confirm('লগআউট করবেন? এই ডিভাইসে রাখা কপি মুছে যাবে, ডেটা Supabase-এ নিরাপদ থাকবে।')) return;
  if (Store.mode === 'supa' && !dirty.size && !saving && Object.keys(Store.pGet()).length) { toast('কিছু লেখা এখনো সার্ভারে যায়নি। নেট চালু করে পাতাটা রিফ্রেশ করুন, তারপর লগআউট করুন'); return; }
  if (dirty.size || saving) { toast('আগে সংরক্ষণ শেষ হোক, একটু পরে চেষ্টা করুন'); flush(); return; }
  try { await Store.supa.auth.signOut(); } catch (e) { console.warn(e); }
  try { localStorage.removeItem(Store.cacheKey()); localStorage.removeItem(Store.cacheKey() + '-pend'); localStorage.removeItem('jk-supa-user'); } catch (e) {}
  location.hash = ''; location.reload();
};
ACT.goProj = () => { TASKV = 'proj'; if (location.hash === '#tasks') render(); else location.hash = 'tasks'; };
(async () => {
  $('#bootMsg').textContent = 'আপনার ডেটা লোড হচ্ছে…';
  await Store.init();
  const go = async () => {
    try { await startApp(); }
    catch (e) {
      console.warn(e);
      $('#main').innerHTML = `<div class="boot"><p>ডেটা লোড করা যায়নি।</p><p class="muted small">ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন। আপনার ডেটা নিরাপদ আছে।</p><p><button id="retry">আবার চেষ্টা</button></p></div>`;
      $('#retry').onclick = () => { $('#main').innerHTML = '<div class="boot"><p>আবার চেষ্টা হচ্ছে…</p></div>'; go(); };
    }
  };
  if (Store.needLogin) showLogin(go); else go();
})();
