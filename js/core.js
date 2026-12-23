'use strict';
/* ===== জীবনখাতা: মূল অংশ (ইউটিলিটি, এনক্রিপশন, সংরক্ষণ, UI সহায়ক) ===== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today = () => dstr(new Date());
const nowTime = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const pd = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, (m||1)-1, d||1); };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate()+n); return dstr(d); };
const addMonths = (s, n) => { const d = pd(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+n); const last = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate(); d.setDate(Math.min(day, last)); return dstr(d); };
const curYM = () => today().slice(0, 7);
const shiftYM = (m, n) => addMonths(m + '-01', n).slice(0, 7);
const daysIn = m => new Date(+m.slice(0,4), +m.slice(5,7), 0).getDate();
const diffDays = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const sum = (a, f = x => x) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const groupSum = (a, k, v) => a.reduce((o, x) => { const key = k(x); o[key] = (o[key]||0) + (+v(x)||0); return o; }, {});
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const BN = '০১২৩৪৫৬৭৮৯';
const MONTHS = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
const WD = ['রবি','সোম','মঙ্গল','বুধ','বৃহস্পতি','শুক্র','শনি'];
const bn = s => (S.settings.bnDigits === false ? String(s) : String(s).replace(/\d/g, d => BN[d]));
const toEn = s => String(s ?? '').replace(/[০-৯]/g, c => BN.indexOf(c));
const fmtN = (n, dp = 0) => bn((+n || 0).toLocaleString('en-IN', {maximumFractionDigits: dp, minimumFractionDigits: 0}));
const money = (n, sym = '৳') => (n < 0 ? '−\u2060' : '') + sym + '\u202f' + fmtN(Math.abs(Math.round((+n||0)*100)/100), 2);
const pct = n => bn(Math.round(n)) + '%';
const monthName = m => MONTHS[+m.slice(5,7)-1] + ' ' + bn(m.slice(0,4));
const dateBn = s => { if (!s) return ''; const d = pd(s); return bn(d.getDate()) + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + bn(d.getFullYear()) : ''); };
const dayLabel = s => { const t = today(); if (s === t) return 'আজ'; if (s === addDays(t, -1)) return 'গতকাল'; if (s === addDays(t, 1)) return 'আগামীকাল'; return WD[pd(s).getDay()] + 'বার, ' + dateBn(s); };
const hrs = min => { min = Math.round(min); const h = Math.floor(min/60), m = min%60; return (h ? bn(h) + ' ঘ ' : '') + bn(m) + ' মি'; };
const PALETTE = ['#111110','#ffe600','#c62f2a','#0a7d43','#2f6fd1','#a35b00','#8a3ffc','#0f8b8d','#d4508b','#6b6b66','#e07b00','#3f7d20'];

/* ===== হিসাব-যন্ত্র: "১২০+৫০*২" ধরনের লেখা থেকে সংখ্যা ===== */
function calc(str) {
  const s = toEn(str).replace(/[,\s৳]/g, '').replace(/×/g, '*').replace(/÷/g, '/');
  if (!s) return NaN;
  if (!/^[\d+\-*/().]+$/.test(s)) return NaN;
  let i = 0;
  const num = () => { if (s[i] === '(') { i++; const v = expr(); i++; return v; } if (s[i] === '-') { i++; return -num(); } let j = i; while (i < s.length && /[\d.]/.test(s[i])) i++; return parseFloat(s.slice(j, i)); };
  const term = () => { let v = num(); while (s[i] === '*' || s[i] === '/') { const o = s[i++]; const r = num(); v = o === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const v = expr();
  return i === s.length && isFinite(v) ? Math.round(v * 100) / 100 : NaN;
}

/* ===== সাধারণ ভাষা থেকে তারিখ: "কাল ৫টায় ডাক্তার !১ #বাড়ি" ===== */
function parseTask(text) {
  let t = ' ' + toEn(text) + ' ', due = '', time = '', pr = 0, proj = '';
  const td = today();
  const rules = [
    [/\s(আজ|today)\s/i, () => td], [/\s(আগামীকাল|কাল|tomorrow)\s/i, () => addDays(td, 1)], [/\s(পরশু)\s/, () => addDays(td, 2)],
    [/\s(আগামী সপ্তাহে|next week)\s/i, () => addDays(td, 7)]
  ];
  for (const [re, f] of rules) if (re.test(t)) { due = f(); t = t.replace(re, ' '); break; }
  if (!due) {
    const names = ['রবি','সোম','মঙ্গল','বুধ','বৃহস্পতি','শুক্র','শনি'];
    names.forEach((n, k) => { const re = new RegExp('\\s' + n + 'বার\\s'); if (!due && re.test(t)) { let d = td; for (let x = 1; x <= 7; x++) { d = addDays(td, x); if (pd(d).getDay() === k) break; } due = d; t = t.replace(re, ' '); } });
  }
  const dm = t.match(/\s(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{4}))?\s/);
  if (!due && dm) { const y = dm[3] || td.slice(0,4); due = `${y}-${pad(dm[2])}-${pad(dm[1])}`; t = t.replace(dm[0], ' '); }
  const tm = t.match(/\s(?:(সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)\s*)?(\d{1,2})(?::(\d{2}))?\s*(টায়|টা|am|pm)\s/i);
  if (tm) { let h = +tm[2]; const part = tm[1] || '', ap = (tm[4]||'').toLowerCase();
    if (ap === 'pm' || /দুপুর|বিকাল|বিকেল|সন্ধ্যা/.test(part) || (part === 'রাত' && h < 12 && h > 4)) { if (h < 12) h += 12; }
    else if (!part && ap !== 'am' && h >= 1 && h <= 6) h += 12;
    time = pad(h % 24) + ':' + (tm[3] || '00'); t = t.replace(tm[0], ' '); if (!due) due = td; }
  const pm = t.match(/\s!([1-4])\s/); if (pm) { pr = +pm[1]; t = t.replace(pm[0], ' '); }
  const pj = t.match(/\s#(\S+)\s/); if (pj) { proj = pj[1]; t = t.replace(pj[0], ' '); }
  return { title: t.replace(/\s+/g, ' ').trim(), due, time, pr, proj };
}

/* ===== এনক্রিপশন (AES-256-GCM, PBKDF2) ===== */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const Cry = {
  key: null,
  async kek(pass, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']);
  },
  async wrap(dk, pass) {
    const salt = rnd(16), iv = rnd(12), k = await this.kek(pass, salt);
    const w = new Uint8Array(await crypto.subtle.wrapKey('raw', dk, k, {name: 'AES-GCM', iv}));
    return b64(salt) + '.' + b64(iv) + '.' + b64(w);
  },
  async unwrap(blob, pass) {
    const [s, i, w] = blob.split('.').map(unb64);
    const k = await this.kek(pass, s);
    return crypto.subtle.unwrapKey('raw', w, k, {name: 'AES-GCM', iv: i}, {name: 'AES-GCM', length: 256}, true, ['encrypt', 'decrypt']);
  },
  newKey() { return crypto.subtle.generateKey({name: 'AES-GCM', length: 256}, true, ['encrypt', 'decrypt']); },
  async enc(obj, key = this.key) {
    const iv = rnd(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify(obj))));
    return b64(iv) + '.' + b64(ct);
  },
  async dec(s, key = this.key) {
    const [iv, ct] = s.split('.').map(unb64);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv}, key, ct)));
  },
  async passEnc(obj, pass) { const salt = rnd(16), k = await this.kek(pass, salt); return b64(salt) + '|' + await this.enc(obj, k); },
  async passDec(s, pass) { const [salt, rest] = s.split('|'); const k = await this.kek(pass, unb64(salt)); return this.dec(rest, k); },
  recoveryCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = rnd(20); let c = ''; for (let i = 0; i < 20; i++) { c += A[r[i] % 32]; if (i % 5 === 4 && i < 19) c += '-'; } return c; }
};

/* ===== সংরক্ষণ: Claude ব্যক্তিগত ডেটাবেস, নয়তো Supabase, নয়তো এই ব্রাউজার ===== */
const SUPA_TABLE = 'jk_data';
const supaCfg = () => { const c = window.JK_SUPABASE || {}; return c.url && c.anonKey ? c : null; };
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('script ' + src)); document.head.appendChild(s); });
}
const Store = {
  mode: 'local', db: null, uid: null, chains: {}, supa: null, email: '', offline: false, needLogin: false,
  async init() {
    try {
      const c = window.claude;
      if (c && c.use) {
        const to = ms => new Promise(r => setTimeout(() => r(null), ms));
        const db = await Promise.race([c.use('db'), to(20000)]);
        const user = db && await Promise.race([c.use('user'), to(10000)]);
        const id = user && await Promise.race([user.id(), to(10000)]);
        if (db && id) { this.db = db; this.uid = id; this.mode = 'db'; return; }
      }
    } catch (e) { console.warn(e); }
    const cfg = supaCfg();
    if (!cfg) return;
    try {
      if (!window.supabase) await loadScript(cfg.sdk || 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js');
      this.supa = window.supabase.createClient(cfg.url, cfg.anonKey, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
      this.mode = 'supa';
      const {data} = await this.supa.auth.getSession();
      if (data && data.session) this.setUser(data.session.user);
      else { const last = !navigator.onLine && this.cacheUser(); if (last) { this.uid = last.id; this.email = last.email; this.offline = true; } else this.needLogin = true; }
    } catch (e) {
      // নেট নেই বা SDK আসেনি: আগে লগইন করা থাকলে এই ডিভাইসের কপি দেখাই
      console.warn(e);
      const last = this.cacheUser();
      if (last) { this.mode = 'supa'; this.uid = last.id; this.email = last.email; this.offline = true; }
    }
  },
  setUser(u) { this.uid = u.id; this.email = u.email || ''; this.needLogin = false; try { localStorage.setItem('jk-supa-user', JSON.stringify({id: u.id, email: this.email})); } catch (e) {} },
  cacheUser() { try { return JSON.parse(localStorage.getItem('jk-supa-user') || 'null'); } catch (e) { return null; } },
  cacheKey() { return 'jk-supa-' + this.uid; },
  cGet() { try { return JSON.parse(localStorage.getItem(this.cacheKey()) || '{}'); } catch (e) { return {}; } },
  // যা এখনো সার্ভারে পৌঁছায়নি: {id: সার্ভারের শেষ জানা কপি}
  pGet() { try { return JSON.parse(localStorage.getItem(this.cacheKey() + '-pend') || '{}'); } catch (e) { return {}; } },
  pSet(o) { try { localStorage.setItem(this.cacheKey() + '-pend', JSON.stringify(o)); } catch (e) {} },
  seq: {},
  // আগে ডিভাইসে লিখি, তারপর সার্ভারে; সফল হলে তবেই "বাকি" তালিকা থেকে নামাই
  push(id, v) {
    const c = this.cGet(), p = this.pGet(), n = this.seq[id] = (this.seq[id] || 0) + 1;
    if (!(id in p)) { p[id] = c[id] || null; this.pSet(p); }
    if (v === undefined) delete c[id]; else c[id] = v;
    this.cSet(c);
    return (this.chains[id] = (this.chains[id] || Promise.resolve()).catch(() => {}).then(() => v === undefined ? this.supaDel(id) : this.supaPut(id, v)).then(() => {
      if (this.seq[id] === n) { const q = this.pGet(); delete q[id]; this.pSet(q); }
    }));
  },
  // ত্রিমুখী মেলানো: base = শেষ জানা, mine = এই ডিভাইস, srv = সার্ভার (অন্য ডিভাইসের লেখাও থাকে)
  merge(base, mine, srv) {
    const arr = x => x && Array.isArray(x.v) ? x.v : null;
    if (!srv || !arr(srv) || (mine && !arr(mine)) || (base && !arr(base))) return mine;
    const map = x => new Map((x ? x.v : []).map(r => [r.id, r])), B = map(base), M = map(mine), out = new Map();
    for (const [id, r] of map(srv)) { const m = M.get(id); if (m) out.set(id, (m.u || 0) >= (r.u || 0) ? m : r); else if (!B.has(id) || (r.u || 0) > (B.get(id).u || 0)) out.set(id, r); }
    for (const [id, m] of M) if (!out.has(id) && (!B.has(id) || (m.u || 0) > (B.get(id).u || 0))) out.set(id, m);
    return out.size ? {t: srv.t, v: [...out.values()]} : undefined;
  },
  async pushPending(docs) {
    const p = this.pGet(), ids = Object.keys(p); if (!ids.length) return docs;
    const c = this.cGet(), D = new Map(docs);
    if (!Object.keys(c).length) { this.pSet({}); return docs; } // ডিভাইসের কপি নেই: ভুলে সার্ভারের কিছু মুছব না
    for (const id of ids) {
      const v = this.merge(p[id], c[id], D.get(id));
      if (v === undefined) { await this.supaDel(id); D.delete(id); } else { await this.supaPut(id, v); D.set(id, v); }
    }
    this.pSet({}); return [...D];
  },
  cSet(o) { try { localStorage.setItem(this.cacheKey(), JSON.stringify(o)); } catch (e) {} },
  col() { return this.db.collection('data/users/' + this.uid); },
  lsGet() { try { return JSON.parse(localStorage.getItem('jk-data') || '{}'); } catch (e) { return {}; } },
  lsSet(o) { try { localStorage.setItem('jk-data', JSON.stringify(o)); } catch (e) { toast('এই ব্রাউজারে জায়গা নেই, ব্যাকআপ নিন'); } },
  async supaAll() {
    if (!this.supa || !navigator.onLine) throw {code: 'offline'};
    const rows = [], step = 500;
    for (let from = 0; ; from += step) {
      const {data, error} = await this.supa.from(SUPA_TABLE).select('id,data').order('id').range(from, from + step - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < step) break;
    }
    return rows.map(r => [r.id, r.data]);
  },
  async supaPut(id, v) {
    const {error} = await this.supa.from(SUPA_TABLE).upsert({user_id: this.uid, id, data: v, updated_at: new Date().toISOString()}, {onConflict: 'user_id,id'});
    if (error) throw error;
  },
  async supaDel(id) {
    const {error} = await this.supa.from(SUPA_TABLE).delete().eq('user_id', this.uid).eq('id', id);
    if (error) throw error;
  },
  async all() {
    if (this.mode === 'supa') {
      try {
        let docs = await this.supaAll();
        // প্রথমবার: সার্ভার ফাঁকা আর এই ব্রাউজারে আগের ডেটা থাকলে তুলে দিই
        if (!docs.length) {
          const old = Object.entries(this.lsGet());
          if (old.length) { for (const [id, v] of old) await this.supaPut(id, v); docs = old; setTimeout(() => toast('এই ব্রাউজারের আগের ডেটা Supabase-এ তোলা হলো'), 1200); }
        }
        docs = await this.pushPending(docs);
        this.offline = false; this.cSet(Object.fromEntries(docs));
        return docs;
      } catch (e) {
        console.warn(e);
        const cache = Object.entries(this.cGet());
        if (cache.length) { this.offline = true; return cache; }
        throw e;
      }
    }
    if (this.mode !== 'db') return Promise.resolve(Object.entries(this.lsGet()));
    return new Promise((res, rej) => {
      let last = null, un = null;
      const timer = setTimeout(() => { un && un(); last ? res(Object.assign(last, {stale: true})) : rej({code: 'timeout'}); }, 12000);
      un = this.col().onSnapshot(snap => {
        last = snap.docs.map(d => [d.id, d.data()]);
        if (!snap.metadata.fromCache) { clearTimeout(timer); setTimeout(() => un && un(), 0); res(last); }
      }, e => { clearTimeout(timer); rej(e); });
    });
  },
  put(id, v) {
    if (this.mode === 'supa') {
      return this.push(id, v);
    }
    if (this.mode !== 'db') { const o = this.lsGet(); o[id] = v; this.lsSet(o); return Promise.resolve(); }
    const run = () => this.col().doc(id).set(v).catch(e => { if (e && e.code === 'unavailable') return new Promise(r => setTimeout(r, 800 + Math.random()*800)).then(() => this.col().doc(id).set(v)); throw e; });
    return (this.chains[id] = (this.chains[id] || Promise.resolve()).catch(() => {}).then(run));
  },
  del(id) {
    if (this.mode === 'supa') {
      return this.push(id);
    }
    if (this.mode !== 'db') { const o = this.lsGet(); delete o[id]; this.lsSet(o); return Promise.resolve(); }
    return (this.chains[id] = (this.chains[id] || Promise.resolve()).catch(() => {}).then(() => this.col().doc(id).delete()));
  }
};

/* ===== Supabase লগইন ===== */
function showLogin(onDone, signup = false, msg = '') {
  const L = $('#lock'); L.hidden = false;
  L.innerHTML = `<form class="lbox login" id="lgF"><div class="brand" style="margin-bottom:24px"><span class="mark"></span>জীবনখাতা</div>
  <h1 style="margin-bottom:14px">${signup ? 'নতুন অ্যাকাউন্ট' : 'লগইন'}</h1>
  <input id="lgE" type="email" autocomplete="email" placeholder="ইমেইল" aria-label="ইমেইল" required>
  <input id="lgP" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)" aria-label="পাসওয়ার্ড" minlength="6" required style="margin-top:10px">
  <p id="lgMsg" class="muted" style="min-height:1.6em;margin:10px 0">${esc(msg)}</p>
  <button class="acc" type="submit" style="width:100%">${signup ? 'অ্যাকাউন্ট খুলুন' : 'লগইন'}</button>
  <p style="margin-top:16px"><button type="button" class="ghost" style="color:var(--bg)" id="lgAlt">${signup ? 'আগে থেকে অ্যাকাউন্ট আছে? লগইন' : 'নতুন? অ্যাকাউন্ট খুলুন'}</button></p></form>`;
  $('#lgE').focus();
  $('#lgAlt').onclick = () => showLogin(onDone, !signup);
  $('#lgF').onsubmit = async e => {
    e.preventDefault();
    const email = $('#lgE').value.trim(), password = $('#lgP').value, m = $('#lgMsg');
    m.textContent = 'অপেক্ষা করুন…';
    try {
      const r = signup ? await Store.supa.auth.signUp({email, password, options: {emailRedirectTo: location.origin + location.pathname}})
                       : await Store.supa.auth.signInWithPassword({email, password});
      if (r.error) throw r.error;
      if (!r.data.session) { showLogin(onDone, false, 'ইমেইলে একটি লিংক গেছে। সেটিতে ক্লিক করে নিশ্চিত করুন, তারপর এখানে লগইন করুন।'); return; }
      Store.setUser(r.data.session.user); L.hidden = true; L.innerHTML = ''; onDone();
    } catch (err) {
      console.warn(err);
      const t = String(err && err.message || '');
      m.textContent = /invalid login/i.test(t) ? 'ইমেইল বা পাসওয়ার্ড ভুল' : /not confirmed/i.test(t) ? 'ইমেইল এখনো নিশ্চিত করা হয়নি, ইনবক্স দেখুন' : /already registered/i.test(t) ? 'এই ইমেইলে আগেই অ্যাকাউন্ট আছে, লগইন করুন' : !navigator.onLine ? 'ইন্টারনেট সংযোগ নেই' : 'হয়নি: ' + t;
    }
  };
}

function storeLabel() {
  if (Store.mode === 'db') return 'আপনার Claude অ্যাকাউন্টের ব্যক্তিগত ডেটাবেসে (সব ডিভাইসে একই)';
  if (Store.mode === 'supa') return 'আপনার নিজের Supabase ডেটাবেসে (সব ডিভাইসে একই)' + (Store.offline ? ', এখন অফলাইন: এই ডিভাইসের কপি দেখানো হচ্ছে' : '');
  return 'শুধু এই ব্রাউজারে';
}
/* ===== অবস্থা (state) ===== */
const TYPES = ['acc','cat','tx','tpl','bud','evb','rec','debt','goal','asset','task','proj','tl','tcat','block','hab','mood','lg','wheel','review','ftx','fhead'];
const DEF_SETTINGS = {name: '', bnDigits: true, autoLock: 5, prayer: true, nisab: 0, timer: null, pomo: {work: 25, brk: 5}, moodActs: ['কাজ','পরিবার','বন্ধু','ব্যায়াম','পড়া','নামাজ/ইবাদত','ভ্রমণ','কেনাকাটা','অসুস্থ','ভালো ঘুম','খারাপ ঘুম','সোশ্যাল মিডিয়া'], created: ''};
let S = {settings: {...DEF_SETTINGS}};
TYPES.forEach(t => S[t] = []);
let META = null; // এনক্রিপশন তথ্য
const byId = (t, id) => S[t].find(r => r.id === id);

function bucketOf(t, r) {
  if (t === 'tx') return 'tx-' + (r.date || '0000-00').slice(0, 7);
  if (t === 'ftx') return 'ftx-' + (r.date || '0000-00').slice(0, 7);
  if (t === 'tl') return 'tl-' + (r.start || '0000-00').slice(0, 7);
  if (t === 'mood') return 'mood-' + (r.date || '0000').slice(0, 4);
  if (t === 'task') return 'task-' + (r.c || '0000').slice(0, 4);
  if (t === 'hab') return 'hab-' + r.id;
  return t;
}
const typeOfBucket = b => b.split('-')[0];

const dirty = new Set(); let flushT = null, saving = 0, offTold = false;
addEventListener('online', () => { offTold = false; if (Store.mode === 'supa' && !Store.supa) toast('নেট এসেছে: পাতাটা রিফ্রেশ করলে সব সার্ভারে যাবে'); else if (dirty.size) flush(); });
function markDirty(b) { dirty.add(b); clearTimeout(flushT); flushT = setTimeout(flush, 400); setSaveState(); }
async function payload(t, data) { return Cry.key ? {t, e: await Cry.enc(data)} : {t, v: data}; }
async function flush() {
  const list = [...dirty]; dirty.clear();
  // একসাথে পাঠাই, যাতে প্রতিটি অংশ সাথে সাথে ডিভাইসে লেখা হয়ে যায়
  const one = async b => {
    saving++; setSaveState();
    try {
      if (b === 'set') await Store.put('set', await payload('set', S.settings));
      else {
        const t = typeOfBucket(b), recs = S[t].filter(r => bucketOf(t, r) === b);
        if (recs.length) await Store.put(b, await payload(t, recs)); else await Store.del(b);
      }
    } catch (e) {
      console.warn(e); dirty.add(b);
      const off = Store.mode === 'supa' && (!navigator.onLine || !Store.supa);
      if (!off || !offTold) toast(off ? 'অফলাইন: এই ডিভাইসে রাখা হলো, নেট এলে সার্ভারে যাবে' : e && e.code === 'quota_exceeded' ? 'ডেটাবেস পূর্ণ: পুরোনো ডেটা মুছে বা ব্যাকআপ নিয়ে জায়গা করুন' : 'সংরক্ষণ হয়নি, আবার চেষ্টা হচ্ছে…');
      offTold = off; clearTimeout(flushT); flushT = setTimeout(flush, off ? 20000 : 5000);
    }
    saving--; setSaveState();
  };
  if (Store.mode === 'db') for (const b of list) await one(b); else await Promise.all(list.map(one));
}
addEventListener('visibilitychange', () => { if (document.hidden && dirty.size) flush(); });
function setSaveState() { const el = $('#saveState'); if (el) el.textContent = (saving || dirty.size) ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষিত'; }
function allBuckets() { const b = new Set(['set']); TYPES.forEach(t => S[t].forEach(r => b.add(bucketOf(t, r)))); return b; }

function save(t, rec) {
  rec.u = Date.now();
  if (!rec.id) rec.id = uid();
  if (!rec.c) rec.c = today();
  const i = S[t].findIndex(r => r.id === rec.id);
  if (i >= 0) { const old = bucketOf(t, S[t][i]); S[t][i] = rec; if (old !== bucketOf(t, rec)) markDirty(old); }
  else S[t].push(rec);
  markDirty(bucketOf(t, rec));
  return rec;
}
function del(t, id) { const r = byId(t, id); if (!r) return; S[t] = S[t].filter(x => x.id !== id); markDirty(bucketOf(t, r)); }
function saveSettings() { markDirty('set'); }

async function loadAll() {
  const docs = await Store.all();
  if (docs.stale) throw {code: 'stale'};
  TYPES.forEach(t => S[t] = []); S.settings = {...DEF_SETTINGS};
  META = null;
  const m = docs.find(([id]) => id === '_meta'); if (m) META = m[1];
  if (META && !Cry.key) return 'locked';
  let found = false;
  for (const [id, d] of docs) {
    if (id === '_meta' || !d) continue;
    found = true;
    let v = d.v;
    if (d.e) { if (!Cry.key) continue; try { v = await Cry.dec(d.e); } catch (e) { console.warn('dec', id); continue; } }
    if (d.t === 'set') S.settings = {...DEF_SETTINGS, ...v};
    else if (S[d.t] && Array.isArray(v)) S[d.t].push(...v);
  }
  return found ? 'ok' : 'empty';
}

/* ===== UI সহায়ক ===== */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

let modalClose = null;
function openModal(title, html, mount) {
  const nb = document.createElement('div'); nb.id = 'mbody'; $('#mbody').replaceWith(nb); // পুরোনো ইভেন্ট মুছে নতুন পাত্র
  $('#mtitle').textContent = title; nb.innerHTML = html; $('#modal').hidden = false; $('.mbox').scrollTop = 0; document.body.classList.add('sheet');
  try { if (!(history.state && history.state.jk)) history.pushState({jk: 1}, ''); } catch (e) { }
  modalClose = null; if (mount) mount($('#mbody'));
  const f = $('#mbody').querySelector('input:not([type=checkbox]),select,textarea'); if (f && window.innerWidth > 700) f.focus();
}
addEventListener('popstate', () => { if (!$('#modal').hidden) closeModal(); });
function closeModal() { $('#modal').hidden = true; document.body.classList.remove('sheet'); $('#mbody').innerHTML = ''; if (modalClose) modalClose(); modalClose = null; }
function ask(msg, yes, label = 'হ্যাঁ, মুছুন') {
  openModal('নিশ্চিত করুন', `<p>${esc(msg)}</p><div class="mfoot"><button class="danger" id="askY">${esc(label)}</button><button class="line" data-act="closeModal">না</button></div>`,
    b => b.querySelector('#askY').onclick = () => { closeModal(); yes(); });
}

/* সাধারণ ফর্ম: fields = [{k,l,type,opts,req,show,full,ph,step}] */
function form(title, fields, vals, onSave, opt = {}) {
  vals = {...vals};
  const inp = f => {
    const v = vals[f.k] ?? f.def ?? '', id = 'f_' + f.k, ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
    if (f.type === 'select') return `<select id="${id}">${f.opts.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(v) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
    if (f.type === 'textarea') return `<textarea id="${id}"${ph}>${esc(v)}</textarea>`;
    if (f.type === 'check') return `<label class="check"><input type="checkbox" id="${id}"${v ? ' checked' : ''}> ${esc(f.l)}</label>`;
    if (f.type === 'chips') { const arr = v || []; return `<div class="chips" id="${id}">${f.opts.map(o => `<button type="button" data-v="${esc(o)}" class="${arr.includes(o) ? 'on' : ''}">${esc(o)}</button>`).join('')}</div>`; }
    if (f.type === 'seg') return `<div class="seg" id="${id}">${f.opts.map(o => `<button type="button" data-v="${esc(o[0])}" class="${String(o[0]) === String(v) ? 'on' : ''}">${esc(o[1])}</button>`).join('')}</div>`;
    if (f.type === 'subs') { const arr = v || []; return `<div class="subs" id="${id}">${arr.map(s => subRow(s)).join('')}<button type="button" class="line sm" data-addsub>+ ধাপ যোগ</button></div>`; }
    if (f.type === 'html') return '';
    if (f.type === 'calc') return `<input id="${id}" inputmode="decimal" autocomplete="off" value="${esc(v === '' ? '' : v)}"${ph}>`;
    if (f.type === 'color') return `<div class="chips" id="${id}">${PALETTE.map(c => `<button type="button" data-v="${c}" class="${c === v ? 'on' : ''}" aria-label="রং ${c}" style="min-width:44px"><span class="dot" style="background:${c};width:18px;height:18px;outline:1px solid var(--line)"></span></button>`).join('')}</div>`;
    return `<input id="${id}" type="${f.type || 'text'}"${f.step ? ` step="${f.step}"` : ''}${f.type === 'number' ? ' inputmode="decimal"' : ''} value="${esc(v)}"${ph} autocomplete="off">`;
  };
  const subRow = s => `<div class="srow"><input type="checkbox"${s.d ? ' checked' : ''}><input value="${esc(s.x)}" placeholder="ধাপ"><button type="button" class="ghost sm" data-rmsub aria-label="মুছুন">মুছুন</button></div>`;
  const html = `<form id="gform" novalidate${opt.more ? ' class="more"' : ''}><div class="fgrid">${fields.map(f => `<div class="${f.full || ['textarea','chips','subs','seg','color','html'].includes(f.type) ? 'full' : ''} ${f.cls || ''}" data-fk="${f.k}"${f.adv ? ' data-adv' : ''}>${f.type === 'check' ? '' : `<label for="f_${f.k}">${esc(f.l)}</label>`}${inp(f)}${f.hint ? `<p class="muted small">${esc(f.hint)}</p>` : ''}</div>`).join('')}</div>${fields.some(f => f.adv) && !opt.more ? '<button type="button" class="line sm" id="fMore">' + esc(opt.moreLabel || 'আরও অপশন (সময়, ট্যাগ, ভাগাভাগি)') + '</button>' : ''}
  <div class="mfoot"><button type="submit" class="acc">${esc(opt.saveLabel || 'সংরক্ষণ')}</button>${opt.again ? '<button type="submit" class="line" data-again>রেখে আরেকটা</button>' : ''}${opt.onDelete ? '<button type="button" class="danger" id="fDel">মুছুন</button>' : ''}${(opt.extra || []).map((x, i) => `<button type="button" class="line" data-extra="${i}">${esc(x[0])}</button>`).join('')}<button type="button" class="ghost" data-act="closeModal">বাতিল</button></div></form>`;
  const read = b => {
    const o = {};
    for (const f of fields) {
      const el = b.querySelector('#f_' + f.k); if (!el) continue;
      if (f.type === 'check') o[f.k] = el.checked;
      else if (f.type === 'chips') o[f.k] = [...el.querySelectorAll('button.on')].map(x => x.dataset.v);
      else if (f.type === 'seg' || f.type === 'color') o[f.k] = el.querySelector('button.on')?.dataset.v ?? '';
      else if (f.type === 'subs') o[f.k] = [...el.querySelectorAll('.srow')].map(r => ({d: r.children[0].checked, x: r.children[1].value.trim()})).filter(s => s.x);
      else if (f.type === 'number') o[f.k] = el.value === '' ? '' : +toEn(el.value);
      else if (f.type === 'calc') o[f.k] = el.value.trim() === '' ? '' : calc(el.value);
      else o[f.k] = el.value.trim();
    }
    return o;
  };
  const vis = b => { const cur = {...vals, ...read(b)}; fields.forEach(f => { if (f.show) b.querySelector(`[data-fk="${f.k}"]`).hidden = !f.show(cur); }); };
  openModal(title, html, b => {
    b.addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.id === 'fMore') { b.querySelector('#gform').classList.add('more'); return; }
      const wrap = btn.parentElement;
      if (wrap.classList.contains('seg') || (wrap.classList.contains('chips') && fields.find(f => 'f_' + f.k === wrap.id)?.type === 'color')) { wrap.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn)); vis(b); if (opt.onChange) opt.onChange(read(b), b); }
      else if (wrap.classList.contains('chips')) { btn.classList.toggle('on'); }
      else if (btn.hasAttribute('data-addsub')) { btn.insertAdjacentHTML('beforebegin', subRow({x: '', d: false})); btn.previousElementSibling.children[1].focus(); }
      else if (btn.hasAttribute('data-rmsub')) btn.parentElement.remove();
      else if (btn.dataset.extra) opt.extra[+btn.dataset.extra][1](read(b));
    });
    b.addEventListener('change', () => { vis(b); if (opt.onChange) opt.onChange(read(b), b); });
    b.querySelector('#gform').addEventListener('submit', e => {
      e.preventDefault();
      const o = read(b);
      for (const f of fields) {
        const hidden = b.querySelector(`[data-fk="${f.k}"]`).hidden;
        if (!hidden && f.req && (o[f.k] === '' || o[f.k] == null || (typeof o[f.k] === 'number' && isNaN(o[f.k])))) { toast(f.l + ' দিন'); b.querySelector('#f_' + f.k)?.focus(); return; }
        if (!hidden && (f.type === 'calc') && o[f.k] !== '' && isNaN(o[f.k])) { toast(f.l + ' ঠিক নয়'); return; }
      }
      const again = opt.again && e.submitter && e.submitter.hasAttribute('data-again');
      if (onSave(o) !== false) { closeModal(); render(); if (again) opt.again(o); }
    });
    if (opt.onDelete) b.querySelector('#fDel').onclick = () => ask('এটি মুছে ফেলবেন?', () => { opt.onDelete(); render(); });
    vis(b);
    if (opt.mount) opt.mount(b);
  });
}

/* ===== ফাইল ডাউনলোড ===== */
async function saveFile(filename, text, mime = 'text/plain') {
  if (!window.claude) { // Claude-এর বাইরে (যেমন GitHub Pages): সাধারণ ব্রাউজার ডাউনলোড
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: mime})); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('ডাউনলোড হয়েছে: ' + filename); return; } catch (e) { }
  }
  try {
    const d = window.claude && await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 3000))]);
    if (d) { await d.save({filename, data: new Blob([text], {type: mime})}); toast('ফাইল সংরক্ষিত: ' + filename); return; }
  } catch (e) { if (e && e.code && !/not_granted|unavailable|capability/.test(e.code)) { toast('ডাউনলোড বাতিল হয়েছে'); return; } }
  openModal('কপি করুন', `<p class="muted small">এই ব্রাউজারে সরাসরি ডাউনলোড হয়নি। নিচের লেখা কপি করে <b>${esc(filename)}</b> নামে ফাইলে রাখুন।</p><textarea id="cpTxt" style="min-height:240px">${esc(text)}</textarea><div class="mfoot"><button class="acc" id="cpBtn">কপি</button></div>`,
    b => b.querySelector('#cpBtn').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('কপি হয়েছে'); } catch (e) { b.querySelector('#cpTxt').select(); toast('লেখা নির্বাচন করা হয়েছে, কপি করুন'); } });
}

/* ===== রাউটার ও অ্যাকশন ===== */
const V = {};   // view: {title, nav, render, after}
const ACT = {}; // data-act হ্যান্ডলার
let VIEW = 'home';
const ICON = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5.5h4V20', tx: 'M4 8h15M15.5 4.5 19 8l-3.5 3.5M20 16H5M8.5 12.5 5 16l3.5 3.5',
  budget: 'M12 3a9 9 0 1 0 9 9h-9zM16 3.5A9 9 0 0 1 20.5 8H16z', bills: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  debts: 'M8 11a3.2 3.2 0 1 0 0-6.400A3.2 3.2 0 0 0 8 11zM2.5 20c.3-4 2.3-6 5.5-6s5.2 2 5.5 6M16 5l4 3-4 3M20 8h-5M21 17h-5', wealth: 'M4 10h16v10H4zM12 10v10M4 14h16M12 10C8 10 6.5 8.5 7 6.5S11 5 12 10c1-5 4.5-5.5 5-3.5S16 10 12 10',
  fund: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM9 12l2.2 2.2L15.5 10', tasks: 'M4 6l1.5 1.5L8 5M4 12.5 5.5 14 8 11.5M4 19l1.5 1.5L8 18M11.5 6.5H20M11.5 13H20M11.5 19.5H20',
  time: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.5l3.5 2', screen: 'M7 2.5h10v19H7zM11 18.5h2M10 13v-3M12 13V8M14 13v-2',
  habits: 'M12 21c4 0 6.5-2.700 6.5-6.3 0-3.2-2-5-3.2-7C14.600 9.5 14 10 13 10.5 13.5 7 12 4.5 9.5 3c.3 3.5-4 6-4 11.5C5.5 18.3 8 21 12 21z', mood: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14c1.800 2.600 5.2 2.600 7 0M9 9.5v.5M15 9.5v.5',
  life: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12v.01', reports: 'M4 20h16M7 16v-4M12 16V6M17 16V9',
  setup: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', more: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z', image: 'M4 5h16v14H4zM4 16l4.5-4.5 4 4L15 13l5 4.5M15.5 9v.01',
  plus: 'M12 5v14M5 12h14', out: 'M7 17 17 7M9 7h8v8', in: 'M17 7 7 17M15 17H7V9', bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', warn: 'M12 4 2.5 20h19zM12 10v4.5M12 17v.3'
};
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const NAVG = [
  ['', [['home', 'হোম', 'এক নজরে সব'], ['reports', 'রিপোর্ট', 'চার্ট, প্রিন্ট ও PDF']]],
  ['টাকা-পয়সা', [['tx', 'লেনদেন', 'আয়, ব্যয়, ট্রান্সফার'], ['budget', 'বাজেট', 'মাসিক সীমা ও খাম'], ['bills', 'বিল ও নিয়মিত', 'বিল, ভাড়া, সাবস্ক্রিপশন'], ['debts', 'ধার-দেনা', 'পাবো ও দেবো'], ['wealth', 'সঞ্চয় ও সম্পদ', 'লক্ষ্য, নেট ওয়ার্থ, যাকাত'], ['fund', 'স্কাউট ফান্ড', 'বিল, ভ্যাট ও আয়কর']]],
  ['কাজ ও সময়', [['tasks', 'কাজ', 'টু-ডু, ম্যাট্রিক্স, বোর্ড'], ['time', 'সময়', 'টাইমার, পোমোডোরো'], ['screen', 'মোবাইল সময়', 'ফোনে কোন অ্যাপে কতক্ষণ']]],
  ['নিজের যত্ন', [['habits', 'অভ্যাস', 'স্ট্রিক, নামাজ, লেভেল'], ['mood', 'মন ও স্বাস্থ্য', 'মুড, ডায়েরি'], ['life', 'জীবনের লক্ষ্য', 'লক্ষ্য, জীবনের চাকা']]],
  ['অ্যাপ', [['setup', 'সেটিং ও নিরাপত্তা', 'পিন, ব্যাকআপ, ক্যাটাগরি']]]
];
const BOTTOM = [['home', 'হোম'], ['tx', 'লেনদেন'], null, ['tasks', 'কাজ'], ['more', 'আরও']];
/* + বোতাম যে পাতায় আছেন সেই পাতার জিনিস যোগ করে; অন্য পাতায় বাছাইয়ের তালিকা খোলে */
const ADD = {tx: 'newTx', budget: 'newTx', bills: 'newRec', debts: 'newDebt', wealth: 'newGoal', fund: 'fundExp', tasks: 'newTask', time: 'newTl', habits: 'newHab', life: 'newLg'};
ACT.add = () => ACT[ADD[VIEW] || 'quick']({});
ACT.quick = () => openModal('কী লিখবেন?', `<button class="scanbtn" data-act="scan">${ic('camera')}ছবি বা লেখা থেকে হিসাব</button><div class="mgrid">${[['newTx', 'out', 'ব্যয়', 'exp'], ['newTx', 'in', 'আয়', 'inc'], ['newDebt', 'debts', 'ধার-দেনা'], ['newTx', 'tx', 'ট্রান্সফার', 'tr'], ['newTask', 'tasks', 'কাজ'], ['newTl', 'time', 'সময়'], ['newHab', 'habits', 'অভ্যাস'], ['fundExp', 'fund', 'স্কাউট খরচ']].map(([a, i, l, k]) => `<button data-act="${a}"${k ? ` data-kind="${k}"` : ''}>${ic(i)}${l}</button>`).join('')}</div>`);
function drawNav() {
  const link = ([k, l]) => `<a href="#${k}" class="${k === VIEW ? 'on' : ''}"${k === VIEW ? ' aria-current="page"' : ''}>${ic(k)}<span>${l}</span></a>`;
  $('#side').innerHTML = NAVG.map(([g, items]) => (g ? `<p class="navg">${g}</p>` : '<p></p>') + items.map(link).join('')).join('') + '<p class="muted small" style="padding:10px 22px" id="saveState"></p>';
  const inBottom = BOTTOM.some(b => b && b[0] === VIEW);
  $('#bottom').innerHTML = BOTTOM.map(b => b ? `<a href="#${b[0]}" class="${b[0] === VIEW || (b[0] === 'more' && !inBottom) ? 'on' : ''}">${ic(b[0])}${b[1]}</a>` : `<button class="plus" data-act="add" aria-label="নতুন যোগ করুন">${ic('plus')}</button>`).join('');
  setSaveState();
}
function route() {
  let h = location.hash.slice(1);
  if (!V[h]) h = 'home';
  VIEW = h; render(); window.scrollTo(0, 0);
}
let ready = false;
function render() {
  if (!ready) return;
  drawNav();
  const v = V[VIEW];
  $('#main').innerHTML = v.render();
  // ফোনে টেবিল কার্ডের মতো দেখায়, তাই প্রতিটি ঘরে কলামের নাম বসাই
  document.querySelectorAll('#main table.stack').forEach(t => { const h = [...t.querySelectorAll('thead th')].map(x => x.textContent); t.querySelectorAll('tbody tr').forEach(r => { if (r.children.length === h.length) [...r.children].forEach((c, i) => { c.dataset.l = h[i]; }); }); });
  if (v.after) v.after();
  updateBell();
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  e.preventDefault(); f(el.dataset, el, e);
});
ACT.closeModal = closeModal;
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
addEventListener('hashchange', route);

V.more = { render: () => `<div class="vhead"><h1>সব অংশ</h1></div>${NAVG.map(([g, items]) => `${g ? `<h2 style="margin-bottom:10px">${g}</h2>` : ''}<div class="mgrid">${items.map(([k, l, d]) => `<a href="#${k}">${ic(k)}${l}<span>${d}</span></a>`).join('')}</div>`).join('')}` };

/* ===== ছোট চার্ট সহায়ক (HTML) ===== */
function bars(items, fmt = money) { // items: [{l, v, c?}]
  const max = Math.max(1, ...items.map(i => i.v));
  return items.length ? items.map(i => `<div class="brow"><span>${i.dot ? `<span class="dot" style="background:${esc(i.c)}"></span> ` : ''}${esc(i.l)}</span><div class="bar"><i style="width:${(i.v / max * 100).toFixed(1)}%;${i.c ? 'background:' + esc(i.c) : ''}"></i></div><span class="num">${fmt(i.v)}</span></div>`).join('') : '<div class="empty">এখনো কোনো তথ্য নেই</div>';
}
function cols(items, keys, labels) { // items: [{l, a, b}] keys: ['a','b'] classes
  const max = Math.max(1, ...items.flatMap(i => keys.map(k => i[k] || 0)));
  return `<div class="cols">${items.map(i => `<div class="c" title="${esc(i.t || i.l)}">${keys.map(k => `<i class="${k}" style="height:${((i[k] || 0) / max * 100).toFixed(1)}%"></i>`).join('')}</div>`).join('')}</div><div class="clabels">${items.map(i => `<span>${esc(i.l)}</span>`).join('')}</div>${labels ? `<p class="small muted">${labels}</p>` : ''}`;
}
function monthNav(m, act) { return `<div class="seg"><button class="line sm" data-act="${act}" data-d="-1" aria-label="আগের মাস">আগের</button><button class="sm" data-act="${act}" data-d="0">${monthName(m)}</button><button class="line sm" data-act="${act}" data-d="1" aria-label="পরের মাস">পরের</button></div>`; }
