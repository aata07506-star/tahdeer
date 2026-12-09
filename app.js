/* تحضير — تطبيق حضور العمال (Supabase) */
'use strict';
const SB_URL = 'https://plahvnzvsqthbqbabtdq.supabase.co';
const SB_KEY = 'sb_publishable_f0TXpNjtUB9uCSh0GPUGaQ_9JYxCli5';
const DOMAIN = 'workers.tahdeer.app';
const wPass = c => 'tz#' + c + '#2026';
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

/* ---------- أدوات ---------- */
const $ = s => document.querySelector(s);
const app = () => $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const TZ = 'Asia/Riyadh';
const rDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d));
const rYM = d => rDate(d).slice(0, 7);
const at = (ds, t) => new Date(ds + 'T' + String(t).slice(0, 5) + ':00+03:00');
const isFri = ds => new Date(ds + 'T12:00:00Z').getUTCDay() === 5;
const addDays = (ds, n) => { const d = new Date(ds + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const daysTo = ds => Math.round((at(ds, '12:00') - at(rDate(), '12:00')) / 864e5);
const r2 = n => Math.round(n * 100) / 100;
const money = n => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const H = 36e5;
function fT(d, lg) {
  if (!d) return '—';
  return new Date(d).toLocaleTimeString(lg === 'en' ? 'en-US' : 'ar-SA-u-nu-latn', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
}
const HU = { ar: ['ساعة', 'دقيقة', 'و'], ur: ['گھنٹے', 'منٹ', ''], en: ['h', 'm', ''] };
function hT(ms, lg = 'ar') {
  const m = Math.max(0, Math.round(ms / 6e4)), h = Math.floor(m / 60), mm = m % 60, u = HU[lg] || HU.ar;
  if (lg === 'en') return h + 'h ' + mm + 'm';
  return (h ? h + ' ' + u[0] : '') + (h && mm ? ' ' + u[2] + ' ' : '') + (mm || !h ? mm + ' ' + u[1] : '');
}
const hShort = ms => { const m = Math.round(ms / 6e4); return Math.floor(m / 60) + ':' + pad(m % 60); };
function distM(a, b, c, d) {
  if (a == null || c == null) return null;
  const R = 6371000, r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
let toastT;
function toast(msg, bad) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.append(t); }
  t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 3200);
}
function dataURLtoBlob(u) {
  const [h, b] = u.split(','), mime = h.match(/:(.*?);/)[1], bin = atob(b), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
}
const blobToDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const errMsg = e => (e && (e.message || e.error_description || e.msg)) || String(e);

/* ---------- الحالة ---------- */
const S = { session: null, kind: null, me: null, st: null, lang: localStorage.getItem('tz-lang') || 'ar' };

/* ---------- نصوص إضافية ---------- */
const X = {
  ar: { gps: 'جاري تحديد موقعك…', noGps: 'ما قدرنا نحدد موقعك. شغّل الموقع (GPS) واسمح للتطبيق', outside: 'أنت بعيد عن الموقع ({d} متر). بيتم التسجيل وتنبيه الإدارة', noCam: 'ما قدرنا نفتح الكاميرا. اسمح للتطبيق باستخدام الكاميرا', snap: 'التقط', rec: 'ابدأ التسجيل', stopRec: 'إيقاف', voiceOk: 'تم التسجيل ✓', sending: 'جاري الإرسال…', netErr: 'تعذر الاتصال، حاول مرة ثانية', bad2: 'الكود غير صحيح أو موقوف', excuse: 'عذرك (يوصل للإدارة)', sendExc: 'إرسال العذر', month: 'الشهر', worked: 'ساعات العمل', days: 'أيام الحضور', send: 'إرسال', none: 'لا يوجد', openStop: 'توقف مفتوح منذ', endStop: 'انتهى التوقف — رجعت أشتغل', q: 'بانتظار الإرسال: {n}', install: 'ثبّت التطبيق على الشاشة', reason: 'السبب', decided: 'قرار الإدارة', admin: 'دخول الإدارة', mgmt: 'الإدارة', noShift: 'لم تسجل حضور اليوم' },
  en: { gps: 'Getting your location…', noGps: 'Could not get your location. Turn on GPS and allow the app', outside: 'You are far from the site ({d} m). It will be recorded and management alerted', noCam: 'Could not open the camera. Allow camera access', snap: 'Capture', rec: 'Start recording', stopRec: 'Stop', voiceOk: 'Recorded ✓', sending: 'Sending…', netErr: 'Connection failed, try again', bad2: 'Wrong or locked code', excuse: 'Your excuse (sent to management)', sendExc: 'Send excuse', month: 'Month', worked: 'Hours worked', days: 'Days present', send: 'Send', none: 'Nothing yet', openStop: 'Stopped since', endStop: 'Stop ended — back to work', q: 'Waiting to send: {n}', install: 'Install the app', reason: 'Reason', decided: 'Management decision', admin: 'Management login', mgmt: 'Management', noShift: 'Not checked in today' },
  ur: { gps: 'آپ کا مقام معلوم کیا جا رہا ہے…', noGps: 'مقام معلوم نہیں ہو سکا۔ GPS آن کریں اور اجازت دیں', outside: 'آپ سائٹ سے دور ہیں ({d} میٹر)۔ درج ہو جائے گا اور انتظامیہ کو اطلاع ملے گی', noCam: 'کیمرہ نہیں کھل سکا۔ کیمرے کی اجازت دیں', snap: 'تصویر لیں', rec: 'ریکارڈنگ شروع', stopRec: 'روکیں', voiceOk: 'ریکارڈ ہو گیا ✓', sending: 'بھیجا جا رہا ہے…', netErr: 'رابطہ نہیں ہو سکا، دوبارہ کوشش کریں', bad2: 'کوڈ غلط یا بند ہے', excuse: 'آپ کا عذر (انتظامیہ کو جائے گا)', sendExc: 'عذر بھیجیں', month: 'مہینہ', worked: 'کام کے گھنٹے', days: 'حاضری کے دن', send: 'بھیجیں', none: 'ابھی کچھ نہیں', openStop: 'کام رکا ہوا ہے از', endStop: 'رکاوٹ ختم — کام دوبارہ شروع', q: 'بھیجنے کے انتظار میں: {n}', install: 'ایپ انسٹال کریں', reason: 'وجہ', decided: 'انتظامیہ کا فیصلہ', admin: 'انتظامیہ', mgmt: 'انتظامیہ', noShift: 'آج حاضری نہیں لگی' }
};
for (const k in X) Object.assign(L[k], X[k]);
const t = () => L[S.lang] || L.ar;

/* ---------- قائمة الانتظار (بدون نت) ---------- */
const QK = 'tz-queue';
const Q = { get: () => JSON.parse(localStorage.getItem(QK) || '[]'), set: q => localStorage.setItem(QK, JSON.stringify(q)) };
function enqueue(op) {
  op.id = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  const q = Q.get(); q.push(op);
  try { Q.set(q); } catch (e) { toast('ذاكرة الجوال ممتلئة — اتصل بالإنترنت لإرسال البيانات', true); }
  flush();
}
let flushing = false;
async function flush() {
  if (flushing || !navigator.onLine || !S.me || S.kind !== 'worker') return;
  flushing = true;
  try {
    let q = Q.get();
    while (q.length) {
      const op = q[0];
      await runOp(op);
      q = Q.get(); q.shift(); Q.set(q);
    }
  } catch (e) { console.warn('flush', e); }
  flushing = false;
  if (S.kind === 'worker') wRefresh();
}
async function up(path, dataUrl) {
  const blob = dataURLtoBlob(dataUrl);
  const { error } = await sb.storage.from('media').upload(path, blob, { contentType: blob.type, upsert: false });
  if (error && !/exists|Duplicate/i.test(errMsg(error))) throw error;
  return path;
}
const extOf = u => u.startsWith('data:image') ? 'jpg' : (u.match(/audio\/(\w+)/)?.[1] || 'webm').replace('mpeg', 'mp3').replace('x-m4a', 'm4a');
async function runOp(op) {
  const c = S.me.code, base = `${c}/${op.ym}/${op.id}`;
  const files = {};
  for (const k in op.files || {}) files[k] = await up(`${base}-${k}.${extOf(op.files[k])}`, op.files[k]);
  let r;
  if (op.t === 'in') {
    r = await sb.from('attendance').insert({ code: c, day: op.day, in_at: op.at, in_photo: files.photo, in_lat: op.lat, in_lng: op.lng, checklist: op.checklist || null });
    if (r.error && r.error.code === '23505') r.error = null;
  } else if (op.t === 'out') {
    r = await sb.from('attendance').update({ out_at: op.at, out_photo: files.photo, out_lat: op.lat, out_lng: op.lng }).eq('code', c).eq('day', op.day);
  } else if (op.t === 'stop') {
    r = await sb.from('stops').insert({ code: c, day: op.day, reason: op.reason, note: op.note || null, started_at: op.at, voice_path: files.voice });
  } else if (op.t === 'stopEnd') {
    let qq = sb.from('stops').update({ ended_at: op.at }).eq('code', c).is('ended_at', null);
    r = op.sid ? await qq.eq('id', op.sid) : await qq.eq('started_at', op.start);
  } else if (op.t === 'excuse') {
    r = await sb.from('stops').update({ excuse: op.text }).eq('id', op.sid);
  } else if (op.t === 'msg') {
    r = await sb.from('messages').insert({ code: c, body: op.text || null, voice_path: files.voice || null });
  } else if (op.t === 'adv') {
    r = await sb.from('advances').insert({ code: c, amount: op.amount, month: op.ym, note: op.note || null });
  }
  if (r && r.error) {
    // أخطاء دائمة (صلاحيات/بيانات) لا نعيدها للأبد
    if (/violates|غير مصرح|invalid|check constraint/i.test(errMsg(r.error))) { console.warn('drop op', op.t, r.error); return; }
    throw r.error;
  }
}
window.addEventListener('online', flush);
setInterval(flush, 30000);

/* ---------- الدخول ---------- */
async function boot() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  if (!S.session) return location.hash === '#admin' ? adminLogin() : workerLogin();
  const email = S.session.user.email || '';
  if (email.endsWith('@' + DOMAIN)) { S.kind = 'worker'; return wStart(); }
  S.kind = 'staff'; return aStart();
}
window.addEventListener('hashchange', () => { if (!S.session) boot(); });

function langBar() {
  return `<div class="lg">${[['ar', 'عربي'], ['en', 'EN'], ['ur', 'اردو']].map(([x, l]) => `<button data-lang="${x}" class="${S.lang === x ? 'on' : ''}" lang="${x}">${l}</button>`).join('')}</div>`;
}
function bindLang(re) {
  app().querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { S.lang = b.dataset.lang; localStorage.setItem('tz-lang', S.lang); re(); });
}

function workerLogin(err) {
  const T = t();
  document.documentElement.dir = T.dir; document.documentElement.lang = S.lang;
  app().innerHTML = `<div class="login fade">
    <div class="hero"><div class="logo">${ICON.logo}</div><h1>${esc(T.app)}</h1>${langBar()}</div>
    <form class="card" id="lf">
      <label for="code">${esc(T.codeL)}</label>
      <input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" pattern="[0-9]*" class="codein" dir="ltr" placeholder="••••••••">
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <button class="btn big" id="lb">${esc(T.login)}</button>
    </form>
    <a class="adminlink" href="#admin">${esc(T.admin)}</a>
  </div>`;
  bindLang(() => workerLogin());
  const inp = $('#code'); inp.focus();
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const c = inp.value.replace(/\D/g, '');
    if (c.length !== 8) return workerLogin(T.bad);
    $('#lb').disabled = true; $('#lb').textContent = T.sending;
    const email = c + '@' + DOMAIN, password = wPass(c);
    let r = await sb.auth.signInWithPassword({ email, password });
    if (r.error && /invalid/i.test(errMsg(r.error))) r = await sb.auth.signUp({ email, password });
    if (r.error || !r.data.session) {
      const m = errMsg(r.error || {});
      return workerLogin(/fetch|network/i.test(m) ? T.netErr : T.bad2);
    }
    boot();
  };
}

function adminLogin(err, mode = 'in') {
  document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar';
  app().innerHTML = `<div class="login fade">
    <div class="hero"><div class="logo">${ICON.logo}</div><h1>لوحة الإدارة</h1></div>
    <form class="card" id="af">
      <div class="seg"><button type="button" data-m="in" class="${mode === 'in' ? 'on' : ''}">دخول</button><button type="button" data-m="up" class="${mode === 'up' ? 'on' : ''}">حساب جديد</button></div>
      ${mode === 'up' ? '<label>الاسم</label><input id="an" required>' : ''}
      <label>البريد الإلكتروني</label><input id="ae" type="email" dir="ltr" required autocomplete="email">
      <label>كلمة المرور</label><input id="ap" type="password" dir="ltr" required minlength="8" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}">
      ${mode === 'up' ? '<p class="hint">أول حساب يُنشأ يصبح <b>المالك</b>. الباقون يحتاجون دعوة من المالك.</p>' : ''}
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <button class="btn big" id="ab">${mode === 'up' ? 'إنشاء الحساب' : 'دخول'}</button>
    </form>
    <a class="adminlink" href="#">دخول العمال</a>
  </div>`;
  app().querySelectorAll('[data-m]').forEach(b => b.onclick = () => adminLogin('', b.dataset.m));
  $('#af').onsubmit = async e => {
    e.preventDefault();
    const email = $('#ae').value.trim().toLowerCase(), password = $('#ap').value;
    if (email.endsWith('@' + DOMAIN)) return adminLogin('بريد غير مسموح', mode);
    $('#ab').disabled = true;
    let r = mode === 'up'
      ? await sb.auth.signUp({ email, password, options: { data: { name: $('#an').value.trim() } } })
      : await sb.auth.signInWithPassword({ email, password });
    if (r.error) {
      const m = errMsg(r.error);
      return adminLogin(/database error/i.test(m) ? 'هذا البريد غير مدعو. اطلب من المالك إضافته في الإعدادات' : /invalid login/i.test(m) ? 'البريد أو كلمة المرور غير صحيحة' : /already/i.test(m) ? 'هذا البريد مسجل، استخدم «دخول»' : m, mode);
    }
    if (!r.data.session) return adminLogin('تأكيد البريد ما زال مفعّلاً في Supabase. أطفئ Confirm email ثم حاول', mode);
    boot();
  };
}
async function logout() {
  if (S.kind === 'worker' && Q.get().length && !confirm('فيه بيانات ما انرسلت. إذا خرجت راح تنحذف. متأكد؟')) return;
  clearInterval(A.timer); clearInterval(W.tick);
  await sb.auth.signOut(); localStorage.removeItem(QK); localStorage.removeItem('tz-me'); localStorage.removeItem('tz-wcache');
  A.tab = 'today'; A.worker = null; W.tab = 'home';
  Object.assign(S, { session: null, kind: null, me: null });
  location.hash = ''; boot();
}

/* ================= تطبيق العامل ================= */
const W = { tab: 'home', att: [], stops: [], msgs: [], advs: [], proj: null, ym: null };
async function wStart() {
  const uid = S.session.user.id;
  const [c, st] = await Promise.all([
    sb.from('codes').select('*').eq('user_id', uid).maybeSingle(),
    sb.from('settings').select('*').eq('id', 1).maybeSingle()
  ]);
  if (c.error && /fetch|network/i.test(errMsg(c.error))) {
    const cached = JSON.parse(localStorage.getItem('tz-me') || 'null');
    if (cached) { S.me = cached.me; S.st = cached.st; W.proj = cached.proj; return wRender(); }
  }
  if (!c.data || c.data.status !== 'active') { await sb.auth.signOut(); S.session = null; return workerLogin(t().locked); }
  S.me = c.data; S.st = st.data;
  if (S.me.lang && !localStorage.getItem('tz-lang')) S.lang = S.me.lang;
  if (S.me.project_id) W.proj = (await sb.from('projects').select('*').eq('id', S.me.project_id).maybeSingle()).data;
  localStorage.setItem('tz-me', JSON.stringify({ me: S.me, st: S.st, proj: W.proj }));
  W.ym = rYM();
  await wRefresh(true);
  flush();
}
async function wRefresh(first) {
  if (!S.me) return;
  const ym = W.ym || rYM(), from = ym + '-01', to = addDays(from, 40);
  try {
    const c = S.me.code;
    const [a, s, m, v] = await Promise.all([
      sb.from('attendance').select('*').eq('code', c).gte('day', addDays(from, -1)).lt('day', to).order('day'),
      sb.from('stops').select('*').eq('code', c).gte('day', addDays(from, -1)).lt('day', to).order('started_at'),
      sb.from('messages').select('*').eq('code', c).order('created_at', { ascending: false }).limit(40),
      sb.from('advances').select('*').eq('code', c).order('created_at', { ascending: false }).limit(20)
    ]);
    if (a.error) throw a.error;
    if (a.data) { W.att = a.data; W.stops = s.data || []; W.msgs = m.data || []; W.advs = v.data || []; }
    localStorage.setItem('tz-wcache', JSON.stringify({ att: W.att, stops: W.stops, msgs: W.msgs, advs: W.advs }));
    if (m.data) m.data.filter(x => x.from_staff && !x.read_at).forEach(x => sb.from('messages').update({ read_at: new Date().toISOString() }).eq('id', x.id));
  } catch (e) {
    const c = JSON.parse(localStorage.getItem('tz-wcache') || 'null'); if (c && first) Object.assign(W, c);
  }
  wRender();
}

/* دمج البيانات المحلية غير المرسلة */
function wView() {
  const q = Q.get(), att = W.att.map(a => ({ ...a })), stops = W.stops.map(s => ({ ...s }));
  for (const op of q) {
    if (op.t === 'in' && !att.some(a => a.day === op.day)) att.push({ day: op.day, in_at: op.at, status: 'present', pend: 1, checklist: op.checklist });
    if (op.t === 'out') { const a = att.find(a => a.day === op.day); if (a && !a.out_at) { a.out_at = op.at; a.pend = 1; } }
    if (op.t === 'stop') stops.push({ day: op.day, started_at: op.at, reason: op.reason, decision: 'pending', pend: 1 });
    if (op.t === 'stopEnd') { const s = stops.find(s => (op.sid && s.id === op.sid) || s.started_at === op.start); if (s) { s.ended_at = op.at; s.pend = 1; } }
  }
  return { att, stops, q };
}
function shiftDay() {   // يوم الشفت الحالي (الليلي يُحسب ليوم بدايته)
  const d = rDate();
  if (S.me.shift === 'night' && +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date()) < 12) return addDays(d, -1);
  return d;
}
function shiftBounds(ds) {
  const st = S.st || {};
  if (S.me.shift === 'night') return [at(ds, st.night_start || '18:00'), at(addDays(ds, 1), st.night_end || '05:00')];
  return [at(ds, st.day_start || '05:00'), at(ds, st.day_end || '18:30')];
}

function wRender() {
  const T = t(), me = S.me;
  document.documentElement.dir = T.dir; document.documentElement.lang = S.lang;
  const v = wView();
  const body = W.tab === 'sheet' ? wSheet(v) : W.tab === 'inbox' ? wInbox() : wHome(v);
  const unread = W.msgs.filter(m => m.from_staff && !m.read_at).length;
  app().innerHTML = `<div class="wk">
    <header class="whead"><div><h2>${esc(T.hello)} ${esc((me.name || '').split(' ')[0])}</h2>
      <small dir="ltr">#${esc(me.code)}${me.equipment_id ? ' · ' + esc(me.equipment_id) : ''}${W.proj ? ' · ' + esc(W.proj.name) : ''}</small></div>
      <div class="hr">${langBar()}<button class="ghost sm" id="lo">${esc(T.logout)}</button></div></header>
    ${!navigator.onLine ? `<div class="bar warn">${esc(T.offl)}</div>` : ''}
    ${v.q.length ? `<div class="bar">${esc(T.q.replace('{n}', v.q.length))}</div>` : ''}
    <main class="wbody fade">${body}</main>
    <nav class="tabs">${[['home', ICON.home, T.home], ['sheet', ICON.cal, T.sheet], ['inbox', ICON.chat, T.inbox]].map(([k, i, l]) =>
      `<button data-tab="${k}" class="${W.tab === k ? 'on' : ''}">${i}<span>${esc(l)}</span>${k === 'inbox' && unread ? `<b class="dot">${unread}</b>` : ''}</button>`).join('')}</nav>
  </div>`;
  bindLang(wRender);
  $('#lo').onclick = logout;
  app().querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { W.tab = b.dataset.tab; wRender(); });
  app().querySelectorAll('[data-act]').forEach(b => b.onclick = () => wAct(b.dataset.act, b.dataset));
  if (W.tab === 'inbox') bindInbox();
  if (W.tab === 'sheet') { const s = $('#wym'); if (s) s.onchange = () => { W.ym = s.value; wRefresh(); }; }
  clearInterval(W.tick); W.tick = setInterval(() => { const e = $('#live'); if (e) wRender(); }, 60000);
}

function wHome(v) {
  const T = t(), ds = shiftDay(), a = v.att.find(x => x.day === ds), lg = S.lang;
  const open = v.stops.find(s => !s.ended_at && s.day >= addDays(ds, -1));
  const [s0, s1] = shiftBounds(ds), shiftMs = s1 - s0, now = Date.now();
  let html = '';
  const exp = S.me.iqama_exp ? daysTo(S.me.iqama_exp) : null;
  if (exp != null && exp <= 30) html += `<div class="bar warn">${esc(T.iqExp.replace('{n}', Math.max(0, exp)))}</div>`;
  if (!a) {
    html += `<section class="hero2"><button class="ring" data-act="in">${ICON.cam}<span>${esc(T.checkIn)}</span></button><p class="mut">${esc(T.tapIn)}</p>
      <p class="mut sm">${esc(T.shiftH)}: ${fT(s0, lg)} – ${fT(s1, lg)}</p></section>`;
  } else {
    const end = a.out_at ? new Date(a.out_at) : new Date(), wk = end - new Date(a.in_at), left = s1 - now;
    html += `<section class="card state ${a.out_at ? 'done' : open ? 'stop' : 'on'}">
      <div class="pill">${a.out_at ? esc(T.doneDay) : open ? esc(T.stopped) : esc(T.working)}${a.pend ? ' · ⏳' : ''}</div>
      <div class="big" id="live">${hT(wk, lg)}</div><div class="mut">${esc(T.wk)}</div>
      <div class="grid3">
        <div><small>${esc(T.inAt)}</small><b>${fT(a.in_at, lg)}</b></div>
        <div><small>${esc(T.outAt)}</small><b>${a.out_at ? fT(a.out_at, lg) : '—'}</b></div>
        <div><small>${a.out_at ? esc(T.shiftH) : left >= 0 ? esc(T.left) : esc(T.extra)}</small><b>${a.out_at ? hT(shiftMs, lg) : hT(Math.abs(left), lg)}</b></div>
      </div>
      ${!a.out_at ? `<div class="prog"><i style="width:${Math.min(100, Math.max(0, (now - s0) / shiftMs * 100))}%"></i></div>` : ''}
    </section>`;
    if (!a.out_at) {
      if (open) html += `<div class="card warnc"><b>${esc(T.openStop)} ${fT(open.started_at, lg)}</b> — ${esc(T.r[open.reason] || open.reason)}
          <button class="btn green big" data-act="stopEnd" data-sid="${open.id || ''}" data-start="${esc(open.started_at)}">${esc(T.resume)}</button></div>`;
      else html += `<div class="row2"><button class="btn amber" data-act="stop">${ICON.pause}${esc(T.stop)}</button><button class="btn dark" data-act="out">${ICON.cam}${esc(T.checkOut)}</button></div>`;
    }
  }
  // توقفات اليوم مع العذر
  const todays = v.stops.filter(s => s.day === ds || s.day === rDate());
  if (todays.length) html += `<h3>${esc(T.stop)}</h3>` + todays.map(s => stopCard(s)).join('');
  // ملخص الشهر
  const p = payFor(S.me, rYM(), v.att, v.stops, W.advs);
  html += `<section class="card"><div class="sp"><b>${esc(T.payslip)} · ${rYM()}</b><small class="mut">${esc(T.soFar)}</small></div>
    <div class="grid3"><div><small>${esc(T.days)}</small><b>${p.pres}</b></div><div><small>${esc(T.absent)}</small><b>${p.abs}</b></div><div><small>${esc(T.net)}</small><b>${money(p.net)}</b></div></div></section>`;
  return html;
}
function stopCard(s) {
  const T = t(), lg = S.lang, dec = s.decision === 'worker' ? `<span class="tag red">${esc(T.charged)}</span>` : s.decision === 'not_worker' ? `<span class="tag green">${esc(T.notCharged)}</span>` : `<span class="tag">${esc(T.pending)}</span>`;
  return `<div class="card sm"><div class="sp"><b>${esc(T.r[s.reason] || s.reason)}</b>${dec}</div>
    <small class="mut">${fT(s.started_at, lg)} – ${s.ended_at ? fT(s.ended_at, lg) : '…'}${s.ended_at ? ' · ' + hT(new Date(s.ended_at) - new Date(s.started_at), lg) : ''}</small>
    ${s.decision_note ? `<p class="note">${esc(T.decided)}: ${esc(s.decision_note)}</p>` : ''}
    ${s.id && s.decision === 'pending' ? (s.excuse ? `<p class="note">${esc(T.excuse)}: ${esc(s.excuse)}</p>` : `<button class="ghost sm" data-act="excuse" data-sid="${s.id}">${esc(T.sendExc)}</button>`) : ''}</div>`;
}

function wSheet(v) {
  const T = t(), lg = S.lang, ym = W.ym || rYM(), nd = daysIn(ym), today = rDate();
  const p = payFor(S.me, ym, v.att, v.stops, W.advs);
  const opts = [0, 1, 2, 3].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return rYM(d); });
  let rows = '';
  for (let i = 1; i <= nd; i++) {
    const ds = `${ym}-${pad(i)}`; if (ds > today) break;
    const a = v.att.find(x => x.day === ds), fri = isFri(ds);
    const wk = a && a.in_at && a.out_at ? new Date(a.out_at) - new Date(a.in_at) : 0;
    const st = a ? (a.status === 'absent' ? `<span class="tag red">${esc(T.absent)}</span>` : a.status === 'leave' ? '<span class="tag">إجازة</span>' : `<b>${hT(wk, lg)}</b>`) : fri ? `<span class="tag">${esc(T.rest)}</span>` : ds === today ? '' : `<span class="tag red">${esc(T.absent)}</span>`;
    rows += `<div class="drow ${fri ? 'fri' : ''}"><span class="dn">${i}</span><span class="mut">${new Date(ds + 'T12:00:00Z').toLocaleDateString(lg === 'en' ? 'en-US' : lg === 'ur' ? 'ur' : 'ar-SA-u-nu-latn-ca-gregory', { weekday: 'short' })}</span>
      <span>${a?.in_at ? fT(a.in_at, lg) + ' – ' + (a.out_at ? fT(a.out_at, lg) : '…') : ''}</span><span class="end">${st}${fri && wk ? ` <span class="tag green">OT</span>` : ''}</span></div>`;
  }
  return `<div class="sp"><h3>${esc(T.sheet)}</h3><select id="wym">${opts.map(o => `<option ${o === ym ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
  <section class="card slip">
    <div class="li"><span>${esc(T.days)}</span><b>${p.pres}</b></div>
    <div class="li"><span>${esc(T.worked)}</span><b>${hT(p.ms, lg)}</b></div>
    <div class="li"><span>${esc(T.salary)}</span><b>${money(p.base)}</b></div>
    ${p.absDed ? `<div class="li"><span>${esc(T.absDed)} (${p.abs})</span><b class="red">−${money(p.absDed)}</b></div>` : ''}
    ${p.ot ? `<div class="li"><span>${esc(T.fridayOT)} (${r2(p.otH)} ${esc(T.h)})</span><b class="green">+${money(p.ot)}</b></div>` : ''}
    ${p.ded ? `<div class="li"><span>${esc(T.deduct)}</span><b class="red">−${money(p.ded)}</b></div>` : ''}
    ${p.adv ? `<div class="li"><span>${esc(T.advance)}</span><b class="red">−${money(p.adv)}</b></div>` : ''}
    <div class="li tot"><span>${esc(T.net)} ${p.done ? '' : '(' + esc(T.soFar) + ')'}</span><b>${money(p.net)} ${esc(T.sar)}</b></div>
  </section>
  <section class="card days">${rows || `<p class="mut">${esc(T.none)}</p>`}</section>`;
}

function wInbox() {
  const T = t(), lg = S.lang;
  const msgs = [...W.msgs].reverse().map(m => `<div class="msg ${m.from_staff ? 'them' : 'me'}">${m.body ? esc(m.body) : ''}${m.voice_path ? `<audio controls preload="none" data-path="${esc(m.voice_path)}"></audio>` : ''}<small>${new Date(m.created_at).toLocaleDateString('en-CA', { timeZone: TZ })} ${fT(m.created_at, lg)}</small></div>`).join('');
  const advs = W.advs.map(a => `<div class="li"><span>${money(a.amount)} ${esc(T.sar)} · ${a.month}</span><span class="tag ${a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : ''}">${esc(a.status === 'approved' ? T.approved : a.status === 'rejected' ? T.rejected : T.pending)}</span></div>`).join('');
  return `<section class="card"><h3>${esc(T.msgT)}</h3><div class="chat">${msgs || `<p class="mut">${esc(T.none)}</p>`}</div>
    <form id="mf" class="send"><input id="mt" placeholder="${esc(T.msgPh)}"><button class="btn">${esc(T.send)}</button></form></section>
  <section class="card"><h3>${esc(T.reqAdv)}</h3><form id="vf" class="send"><input id="va" type="number" min="1" inputmode="numeric" placeholder="${esc(T.amount)}" dir="ltr"><button class="btn">${esc(T.send)}</button></form>${advs}</section>`;
}
function bindInbox() {
  signMedia(app());
  $('#mf').onsubmit = e => { e.preventDefault(); const v = $('#mt').value.trim(); if (!v) return; enqueue({ t: 'msg', ym: rYM(), text: v }); W.msgs.unshift({ body: v, created_at: new Date().toISOString(), from_staff: false }); toast(t().sent); wRender(); };
  $('#vf').onsubmit = e => { e.preventDefault(); const v = +$('#va').value; if (!(v > 0)) return; enqueue({ t: 'adv', ym: rYM(), amount: v }); W.advs.unshift({ amount: v, month: rYM(), status: 'requested' }); toast(t().reqSent); wRender(); };
}

async function wAct(act, d) {
  const T = t(), ds = shiftDay();
  if (act === 'in' || act === 'out') {
    const loc = getLoc();
    const photo = await camera(); if (!photo) return;
    let checklist = null;
    if (act === 'in' && S.me.equipment_id) { checklist = await checklistSheet(); if (!checklist) return; }
    const p = await loc;
    if (p && W.proj?.lat != null) { const dd = distM(p.lat, p.lng, W.proj.lat, W.proj.lng); if (dd > (W.proj.radius_m || 300)) toast(T.outside.replace('{d}', dd), true); }
    if (!p) toast(T.noGps, true);
    enqueue({ t: act, ym: rYM(), day: ds, at: new Date().toISOString(), lat: p?.lat ?? null, lng: p?.lng ?? null, files: { photo }, checklist });
    toast(act === 'in' ? T.checkedIn : T.checkedOut); wRender();
  } else if (act === 'stop') {
    const r = await stopSheet(); if (!r) return;
    enqueue({ t: 'stop', ym: rYM(), day: ds, at: new Date().toISOString(), reason: r.reason, note: r.note, files: { voice: r.voice } });
    toast(T.stopSaved); wRender();
  } else if (act === 'stopEnd') {
    enqueue({ t: 'stopEnd', ym: rYM(), sid: d.sid ? +d.sid : null, start: d.start, at: new Date().toISOString() });
    toast(T.endStop); wRender();
  } else if (act === 'excuse') {
    const text = await promptSheet(T.excuse); if (!text) return;
    enqueue({ t: 'excuse', ym: rYM(), sid: +d.sid, text });
    const s = W.stops.find(s => s.id === +d.sid); if (s) s.excuse = text;
    toast(T.sent); wRender();
  }
}

/* ---------- الموقع ---------- */
function getLoc() {
  return new Promise(res => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), () => res(null), { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  });
}

/* ---------- نوافذ منبثقة ---------- */
function sheet(html) {
  const el = document.createElement('div'); el.className = 'ov'; el.innerHTML = `<div class="sheet" dir="${t().dir}">${html}</div>`;
  document.body.append(el); requestAnimationFrame(() => el.classList.add('in'));
  el.close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
  return el;
}
function promptSheet(title) {
  return new Promise(res => {
    const T = t(), el = sheet(`<h3>${esc(title)}</h3><textarea id="pt" rows="3"></textarea><div class="row2"><button class="ghost" id="pc">${esc(T.cancel)}</button><button class="btn" id="po">${esc(T.send)}</button></div>`);
    el.querySelector('#pc').onclick = () => { el.close(); res(null); };
    el.querySelector('#po').onclick = () => { const v = el.querySelector('#pt').value.trim(); el.close(); res(v || null); };
  });
}
function checklistSheet() {
  return new Promise(res => {
    const T = t(), items = Object.keys(T.ci), val = {};
    const el = sheet(`<h3>${esc(T.chkT)}</h3><p class="mut">${esc(T.chkHint)} · ${esc(S.me.equipment_id)}</p>
      ${items.map(k => `<div class="chk"><span>${esc(T.ci[k])}</span><div class="seg"><button data-k="${k}" data-v="ok">${esc(T.okk)}</button><button data-k="${k}" data-v="bad">${esc(T.badk)}</button></div></div>`).join('')}
      <div class="row2"><button class="ghost" id="cc">${esc(T.cancel)}</button><button class="btn" id="co" disabled>${esc(T.confirm)}</button></div>`);
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      val[b.dataset.k] = b.dataset.v;
      el.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach(x => x.className = x === b ? (b.dataset.v === 'ok' ? 'on' : 'on bad') : '');
      el.querySelector('#co').disabled = Object.keys(val).length < items.length;
    });
    el.querySelector('#cc').onclick = () => { el.close(); res(null); };
    el.querySelector('#co').onclick = () => { el.close(); res(val); };
  });
}

/* الكاميرا: تصوير مباشر فقط */
function camera() {
  return new Promise(async res => {
    const T = t();
    const el = sheet(`<h3>${esc(T.camT)}</h3><p class="mut sm">${esc(T.camHint)}</p>
      <div class="cam"><video playsinline autoplay muted></video><canvas hidden></canvas><img hidden alt=""></div>
      <p class="err" hidden></p>
      <div class="row2"><button class="ghost" id="cx">${esc(T.cancel)}</button><button class="btn" id="cs">${esc(T.snap)}</button></div>
      <input type="file" accept="image/*" capture="user" hidden id="cf">`);
    const video = el.querySelector('video'), canvas = el.querySelector('canvas'), img = el.querySelector('img'), err = el.querySelector('.err'), btn = el.querySelector('#cs');
    let stream = null, shot = null;
    const stop = () => stream && stream.getTracks().forEach(x => x.stop());
    const done = v => { stop(); el.close(); res(v); };
    el.querySelector('#cx').onclick = () => done(null);
    const fromImage = src => {
      const w = 480, h = Math.round(w * src.height / src.width) || 640;
      canvas.width = w; canvas.height = h; canvas.getContext('2d').drawImage(src, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.7);
    };
    const showShot = () => { img.src = shot; img.hidden = false; video.hidden = true; btn.textContent = T.confirm; };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false });
      video.srcObject = stream;
      btn.onclick = () => {
        if (shot) return done(shot);
        if (!video.videoWidth) return;
        canvas.width = 480; canvas.height = Math.round(480 * video.videoHeight / video.videoWidth);
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        shot = canvas.toDataURL('image/jpeg', 0.7); stop(); showShot();
        const rt = document.createElement('button'); rt.className = 'ghost'; rt.textContent = T.retake; rt.onclick = () => { el.close(); camera().then(res); };
        el.querySelector('#cx').replaceWith(rt);
      };
    } catch (e) {
      // بديل: كاميرا النظام مع رفض الصور القديمة
      video.hidden = true;
      const f = el.querySelector('#cf'); btn.textContent = T.openCam;
      btn.onclick = () => { if (shot) return done(shot); f.click(); };
      f.onchange = () => {
        const file = f.files[0]; if (!file) return;
        if (Date.now() - file.lastModified > 3 * 6e4) { err.textContent = T.oldPhoto; err.hidden = false; f.value = ''; return; }
        const im = new Image(); im.onload = () => { shot = fromImage(im); err.hidden = true; showShot(); }; im.src = URL.createObjectURL(file);
      };
    }
  });
}

/* التسجيل الصوتي الإلزامي */
function stopSheet() {
  return new Promise(res => {
    const T = t(), reasons = Object.keys(T.r);
    let reason = null, voice = null, rec = null, chunks = [], t0 = 0, timer;
    const el = sheet(`<h3>${esc(T.why)}</h3>
      <div class="chips">${reasons.map(k => `<button data-r="${k}">${esc(T.r[k])}</button>`).join('')}</div>
      <textarea id="sn" rows="2" placeholder="${esc(T.details)}"></textarea>
      <p class="mut sm">${esc(T.voiceReq)}</p>
      <div class="recbox"><button class="recb" id="rb">${ICON.mic}</button><span id="rs">${esc(T.tapRec)}</span></div>
      <audio controls hidden id="ra"></audio>
      <input type="file" accept="audio/*" capture hidden id="rf">
      <div class="row2"><button class="ghost" id="sc">${esc(T.cancel)}</button><button class="btn" id="so" disabled>${esc(T.confirm)}</button></div>`);
    const ok = () => el.querySelector('#so').disabled = !(reason && voice);
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { reason = b.dataset.r; el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); ok(); });
    const rs = el.querySelector('#rs'), rb = el.querySelector('#rb'), ra = el.querySelector('#ra');
    const setVoice = async blob => { voice = await blobToDataURL(blob); ra.src = URL.createObjectURL(blob); ra.hidden = false; rs.textContent = T.voiceOk; rb.classList.remove('on'); ok(); };
    rb.onclick = async () => {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return el.querySelector('#rf').click();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        rec = new MediaRecorder(stream); chunks = [];
        rec.ondataavailable = e => chunks.push(e.data);
        rec.onstop = () => { stream.getTracks().forEach(x => x.stop()); clearInterval(timer); setVoice(new Blob(chunks, { type: rec.mimeType || 'audio/webm' })); };
        rec.start(); t0 = Date.now(); rb.classList.add('on');
        timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); rs.textContent = T.recording + ' 0:' + pad(s); if (s >= 60) rec.stop(); }, 500);
      } catch (e) { el.querySelector('#rf').click(); }
    };
    el.querySelector('#rf').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (Date.now() - f.lastModified > 3 * 6e4) { rs.textContent = T.oldVoice; return; }
      if (f.size > 4.5e6) { rs.textContent = 'max 4MB'; return; }
      setVoice(f);
    };
    el.querySelector('#sc').onclick = () => { if (rec && rec.state === 'recording') rec.stop(); el.close(); res(null); };
    el.querySelector('#so').onclick = () => { el.close(); res({ reason, voice, note: el.querySelector('#sn').value.trim() }); };
  });
}

/* ---------- حساب الراتب ---------- */
function payFor(c, ym, att, stops, advs) {
  const st = S.st || { salary: 2300, daily_rate: 76.66, ot_rate: 10, stop_rate: 9.58 };
  const nd = daysIn(ym), today = rDate(), daily = +st.daily_rate, sal = +(c.salary || st.salary);
  const start = c.join_date || (c.assigned_at ? rDate(c.assigned_at) : null);
  const by = {}; att.forEach(a => { if (a.code === undefined || a.code === c.code) by[a.day] = a; });
  let paid = 0, abs = 0, pres = 0, otMs = 0, ms = 0;
  const days = [];
  for (let i = 1; i <= nd; i++) {
    const ds = `${ym}-${pad(i)}`, a = by[ds], fri = isFri(ds);
    const wk = a && a.in_at && a.out_at ? new Date(a.out_at) - new Date(a.in_at) : 0;
    let kind = '';
    if (ds > today || (start && ds < start)) kind = 'na';
    else if (a && a.status === 'absent') kind = fri ? 'rest' : 'abs';
    else if (a && a.status === 'leave') kind = 'leave';
    else if (a) kind = fri ? 'fwork' : 'work';
    else kind = fri ? 'rest' : ds === today ? 'na' : 'abs';
    if (kind === 'work') { paid++; pres++; ms += wk; }
    else if (kind === 'fwork') { paid++; otMs += wk; ms += wk; }
    else if (kind === 'rest' || kind === 'leave') paid++;
    else if (kind === 'abs') abs++;
    days.push({ ds, a, fri, kind, wk });
  }
  const last = `${ym}-${pad(nd)}`, done = last < today, full = !start || start <= `${ym}-01`;
  const base = r2(done && full ? Math.max(0, sal - abs * daily) : Math.min(sal, paid * daily));
  const otH = Math.round(otMs / H * 2) / 2, ot = r2(otH * st.ot_rate);
  const dedMs = stops.filter(s => (s.code === undefined || s.code === c.code) && s.day?.startsWith(ym) && s.decision === 'worker')
    .reduce((n, s) => n + ((s.ended_at ? new Date(s.ended_at) : new Date()) - new Date(s.started_at)), 0);
  const dedH = Math.round(dedMs / H * 2) / 2, ded = r2(dedH * st.stop_rate);
  const adv = advs.filter(a => (a.code === undefined || a.code === c.code) && a.month === ym && a.status === 'approved').reduce((n, a) => n + +a.amount, 0);
  return { days, paid, abs, pres, otH, ot, dedH, ded, adv, base, ms, done, full, absDed: r2(done && full ? abs * daily : 0), net: r2(base + ot - ded - adv) };
}

/* ---------- روابط الصور والأصوات الخاصة ---------- */
const urlCache = {};
async function signMedia(root) {
  const els = [...root.querySelectorAll('[data-path]')];
  const need = [...new Set(els.map(e => e.dataset.path).filter(p => p && !urlCache[p]))];
  if (need.length) {
    const { data } = await sb.storage.from('media').createSignedUrls(need, 3600);
    (data || []).forEach(d => { if (d.signedUrl) urlCache[d.path] = d.signedUrl; });
  }
  els.forEach(e => { const u = urlCache[e.dataset.path]; if (u) e.src = u; });
}

/* ================= لوحة الإدارة ================= */
const A = { tab: 'today', ym: null, data: null, worker: null, filter: 'all' };
const isOwner = () => S.me?.role === 'owner';
async function aStart() {
  const { data, error } = await sb.from('staff').select('*').eq('id', S.session.user.id).maybeSingle();
  if (!data) { await sb.auth.signOut(); S.session = null; return adminLogin(error ? 'خطأ في قاعدة البيانات: ' + errMsg(error) : 'هذا الحساب غير مسجل في الإدارة'); }
  S.me = data; A.ym = rYM();
  await aLoad(); aRender();
  clearInterval(A.timer);
  A.timer = setInterval(async () => { if (S.kind === 'staff' && document.visibilityState === 'visible' && !document.querySelector('.ov')) { await aLoad(); if (S.kind === 'staff') aRender(true); } }, 90000);
}
async function aLoad() {
  const ym = A.ym, from = ym + '-01', to = addDays(from, 40), today = rDate();
  const lo = from < addDays(today, -1) ? from : addDays(today, -1);
  const qs = await Promise.all([
    sb.from('settings').select('*').eq('id', 1).single(),
    sb.from('codes').select('*').order('code'),
    sb.from('projects').select('*').order('id'),
    sb.from('equipment').select('*').order('id'),
    sb.from('attendance').select('*').gte('day', lo).lt('day', to > addDays(today, 1) ? to : addDays(today, 1)),
    sb.from('stops').select('*').gte('day', lo).order('started_at', { ascending: false }),
    sb.from('advances').select('*').order('created_at', { ascending: false }).limit(300),
    sb.from('messages').select('*').order('created_at', { ascending: false }).limit(300),
    sb.from('staff').select('*'),
    sb.from('staff_invites').select('*'),
    isOwner() ? sb.from('worker_bank').select('*') : Promise.resolve({ data: [] }),
    sb.from('code_log').select('*').order('at', { ascending: false }).limit(200)
  ]);
  const bad = qs.find(q => q.error); if (bad) toast('خطأ في التحميل: ' + errMsg(bad.error), true);
  const [st, codes, projects, equipment, att, stops, advs, msgs, staff, invites, bank, log] = qs.map(q => q.data || []);
  S.st = st;
  A.data = { codes, projects, equipment, att, stops, advs, msgs, staff, invites, bank, log };
}
const cName = c => (A.data.codes.find(x => x.code === c) || {}).name || c;
const pName = id => (A.data.projects.find(p => p.id === id) || {}).name || '—';

function aRender(silent) {
  document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar';
  const D = A.data, today = rDate();
  const al = alerts();
  const tabs = [['today', 'اليوم'], ['alerts', 'التنبيهات' + (al.length ? ` <b class="dot">${al.length}</b>` : '')], ['ts', 'جدول الدوام'], ['exc', 'التوقفات'], ['msgs', 'الرسائل والسلف'], ['docs', 'الوثائق'], ['codes', 'الرموز والعمال'], ['proj', 'المشاريع والمعدات'], ['set', 'الإعدادات']];
  if (isOwner()) tabs.push(['owner', 'مدد (خاص)']);
  const body = { today: aToday, alerts: () => aAlerts(al), ts: aTs, exc: aExc, msgs: aMsgs, docs: aDocs, codes: aCodes, proj: aProj, set: aSet, owner: aOwner }[A.tab] || aToday;
  const y = window.scrollY;
  app().innerHTML = `<div class="adm">
    <header class="ahead"><div class="brand">${ICON.logo}<div><b>${esc(S.st?.company || 'تحضير')}</b><small>${esc(S.me.name || S.me.email)} · ${isOwner() ? 'المالك' : 'إدارة'}</small></div></div>
      <div class="hr"><button class="ghost sm" id="rf">تحديث</button><button class="ghost sm" id="lo">خروج</button></div></header>
    <nav class="atabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${A.tab === k ? 'on' : ''}">${l}</button>`).join('')}</nav>
    <main class="abody ${silent ? '' : 'fade'}">${A.worker ? aWorker(A.worker) : body()}</main></div>`;
  if (silent) window.scrollTo(0, y);
  $('#lo').onclick = logout;
  $('#rf').onclick = async () => { await aLoad(); aRender(); toast('تم التحديث'); };
  app().querySelectorAll('[data-t]').forEach(b => b.onclick = () => { A.tab = b.dataset.t; A.worker = null; aRender(); window.scrollTo(0, 0); });
  app().querySelectorAll('[data-w]').forEach(b => b.onclick = () => { A.worker = b.dataset.w; aRender(); window.scrollTo(0, 0); });
  app().querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => { const s = sheet(`<img class="zoom" src="${b.src}" alt=""><button class="btn" style="width:100%">إغلاق</button>`); s.querySelector('button').onclick = s.close; });
  app().querySelectorAll('[data-a]').forEach(b => b.onclick = e => aAct(b.dataset.a, b.dataset, b, e));
  app().querySelectorAll('form[data-f]').forEach(f => f.onsubmit = e => { e.preventDefault(); aAct(f.dataset.f, f.dataset, f, e); });
  const ym = $('#ym'); if (ym) ym.onchange = async () => { A.ym = ym.value; await aLoad(); aRender(); };
  signMedia(app());
}
function monthSel() {
  const o = []; for (let i = 0; i < 12; i++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); o.push(rYM(d)); }
  return `<select id="ym">${o.map(x => `<option ${x === A.ym ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
}
const activeCodes = () => A.data.codes.filter(c => c.status === 'active');
const thumb = (p, cls = 'th') => p ? `<img class="${cls}" data-path="${esc(p)}" data-zoom alt="صورة" loading="lazy">` : `<span class="${cls} empty"></span>`;
function attOf(code, ds) { return A.data.att.find(a => a.code === code && a.day === ds); }

function aToday() {
  const D = A.data, ds = rDate(), y = addDays(ds, -1), lg = 'ar';
  const list = activeCodes();
  const rows = list.map(c => {
    const day = c.shift === 'night' && +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date()) < 12 ? y : ds;
    const a = attOf(c.code, day), p = D.projects.find(p => p.id === (a?.project_id || c.project_id));
    const open = D.stops.find(s => s.code === c.code && !s.ended_at);
    let st = isFri(day) ? '<span class="tag">جمعة</span>' : '<span class="tag red">لم يحضر</span>';
    if (a) st = a.status === 'absent' ? '<span class="tag red">غياب</span>' : a.status === 'leave' ? '<span class="tag">إجازة</span>' : open ? '<span class="tag amber">متوقف</span>' : a.out_at ? `<span class="tag">انصرف · ${hT(new Date(a.out_at) - new Date(a.in_at))}</span>` : '<span class="tag green">يعمل</span>';
    const far = a && a.in_dist != null && p && a.in_dist > (p.radius_m || 300);
    return `<div class="wrow">${thumb(a?.in_photo)}
      <div class="grow"><button class="lnk" data-w="${c.code}">${esc(c.name || c.code)}</button><small class="mut">${esc(c.equipment_id || '')} · ${esc(p?.name || '')}${c.shift === 'night' ? ' · 🌙 ليلي' : ''}</small>
      <small>${a?.in_at ? 'حضور ' + fT(a.in_at) : ''}${a?.out_at ? ' · انصراف ' + fT(a.out_at) : ''}${a?.in_dist != null ? ` · <span class="${far ? 'red' : ''}">${a.in_dist} م</span>` : a?.in_at ? ' · <span class="red">بدون موقع</span>' : ''}</small></div>
      <div class="end">${st}${a?.in_photo && a.photo_ok == null ? `<div class="mini"><button class="ok" data-a="photo" data-id="${a.id}" data-v="1" title="الصورة مطابقة">✓</button><button class="no" data-a="photo" data-id="${a.id}" data-v="0" title="غير مطابقة">✗</button></div>` : a?.photo_ok === false ? '<span class="tag red">صورة مرفوضة</span>' : ''}
      ${!a && !isFri(day) ? `<button class="ghost xs" data-a="mark" data-c="${c.code}" data-d="${day}" data-s="absent">غياب</button>` : ''}</div></div>`;
  }).join('');
  const att = list.map(c => attOf(c.code, ds)).filter(a => a && a.status === 'present').length;
  const stopped = D.stops.filter(s => !s.ended_at).length;
  return `<div class="kpis"><div><small>حاضرون</small><b>${att}<i>/${list.length}</i></b></div><div><small>متوقفون الآن</small><b>${stopped}</b></div><div><small>لم يحضروا</small><b>${isFri(ds) ? '—' : list.length - list.filter(c => attOf(c.code, ds)).length}</b></div></div>
    <p class="mut sm">راجع صورة كل عامل: اضغط على الصورة لتكبيرها، ثم ✓ إذا كانت للعامل نفسه.</p>
    <section class="card">${rows || '<p class="mut">لا يوجد عمال مفعّلون. روح لتبويب «الرموز والعمال» وعيّن رمزاً لكل عامل.</p>'}</section>`;
}

function alerts() {
  const D = A.data, ds = rDate(), out = [];
  if (!D) return out;
  const nowH = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date());
  activeCodes().forEach(c => {
    if (c.shift === 'day' && !isFri(ds) && nowH >= 6 && !attOf(c.code, ds)) out.push(['late', `${c.name || c.code} لم يسجل حضور اليوم`, c.code]);
    const a = attOf(c.code, ds), p = D.projects.find(p => p.id === (a?.project_id));
    if (a && a.in_dist != null && p && a.in_dist > (p.radius_m || 300)) out.push(['far', `${c.name} سجل حضور بعيداً عن الموقع (${a.in_dist} م)`, c.code]);
    if (a && a.in_at && !a.out_at && Date.now() - new Date(a.in_at) > 15 * H) out.push(['out', `${c.name} لم يسجل انصراف منذ ${hT(Date.now() - new Date(a.in_at))}`, c.code]);
    [['iqama_exp', 'الإقامة'], ['license_exp', 'رخصة القيادة']].forEach(([k, l]) => { if (c[k] && daysTo(c[k]) <= 30) out.push(['doc', `${l} — ${c.name}: ${daysTo(c[k]) < 0 ? 'منتهية' : 'تنتهي خلال ' + daysTo(c[k]) + ' يوم'}`, c.code]); });
  });
  D.equipment.forEach(e => { if (e.istimara_exp && daysTo(e.istimara_exp) <= 30) out.push(['doc', `استمارة ${e.id}: ${daysTo(e.istimara_exp) < 0 ? 'منتهية' : 'تنتهي خلال ' + daysTo(e.istimara_exp) + ' يوم'}`]); });
  D.att.filter(a => a.checklist && Object.values(a.checklist).includes('bad') && a.day >= addDays(ds, -1)).forEach(a => out.push(['chk', `فحص المعدة ${a.equipment_id || ''} (${cName(a.code)}): ${Object.entries(a.checklist).filter(x => x[1] === 'bad').map(x => L.ar.ci[x[0]] || x[0]).join('، ')}`, a.code]));
  const ps = D.stops.filter(s => s.decision === 'pending' && s.ended_at).length; if (ps) out.push(['stop', `${ps} توقف بانتظار قرارك`]);
  const pa = D.advs.filter(a => a.status === 'requested').length; if (pa) out.push(['adv', `${pa} طلب سلفة بانتظار الموافقة`]);
  const um = D.msgs.filter(m => !m.from_staff && !m.read_at).length; if (um) out.push(['msg', `${um} رسالة جديدة من العمال`]);
  const pr = D.att.filter(a => a.in_photo && a.photo_ok == null && a.day >= addDays(ds, -3)).length; if (pr) out.push(['ph', `${pr} صورة حضور بانتظار المراجعة`]);
  return out;
}
function aAlerts(al) {
  const ic = { late: '⏰', far: '📍', out: '🚪', doc: '📄', chk: '🔧', stop: '⛔', adv: '💵', msg: '💬', ph: '📷' };
  return `<h2>التنبيهات</h2><section class="card">${al.map(([k, m, c]) => `<div class="li"><span>${ic[k]} ${esc(m)}</span>${c ? `<button class="ghost xs" data-w="${c}">فتح</button>` : ''}</div>`).join('') || '<p class="mut">لا توجد تنبيهات 👍</p>'}</section>`;
}

function aTs() {
  const D = A.data, ym = A.ym, nd = daysIn(ym), list = D.codes.filter(c => c.status !== 'free');
  let head = '<th class="nm">العامل</th>';
  for (let i = 1; i <= nd; i++) head += `<th class="${isFri(`${ym}-${pad(i)}`) ? 'fri' : ''}">${i}</th>`;
  head += '<th>حضور</th><th>غياب</th><th>ساعات</th><th>الصافي</th>';
  const rows = list.map(c => {
    const p = payFor(c, ym, D.att.filter(a => a.code === c.code), D.stops.filter(s => s.code === c.code), D.advs.filter(a => a.code === c.code));
    return `<tr><td class="nm"><button class="lnk" data-w="${c.code}">${esc(c.name || c.code)}</button><small>${esc(c.equipment_id || '')}${c.status === 'locked' ? ' · موقوف' : ''}</small></td>${p.days.map(d => {
      const v = d.kind === 'work' || d.kind === 'fwork' ? (d.wk ? (Math.round(d.wk / H * 10) / 10) : '✓') : d.kind === 'abs' ? 'غ' : d.kind === 'rest' ? 'ج' : d.kind === 'leave' ? 'إ' : '';
      return `<td class="k-${d.kind}${d.fri ? ' fri' : ''}" title="${d.ds}${d.a?.in_at ? ' ' + fT(d.a.in_at) + '–' + fT(d.a.out_at) : ''}">${v}</td>`;
    }).join('')}<td>${p.pres}</td><td>${p.abs}</td><td>${Math.round(p.ms / H)}</td><td><b>${money(p.net)}</b></td></tr>`;
  }).join('');
  return `<div class="sp"><h2>جدول الدوام الشهري</h2>${monthSel()}</div>
    <p class="mut sm">الرقم = ساعات العمل في اليوم · غ = غياب · ج = جمعة (راحة مدفوعة) · إ = إجازة · الجمعة الملونة بالأخضر = أوفر تايم. اضغط اسم العامل لكشفه الكامل.</p>
    <div class="tsw"><table class="ts"><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td colspan="${nd + 5}">لا يوجد عمال</td></tr>`}</tbody></table></div>
    <button class="btn" data-a="csvTs">تنزيل الجدول (Excel)</button>`;
}

function aWorker(code) {
  const D = A.data, c = D.codes.find(x => x.code === code); if (!c) { A.worker = null; return aToday(); }
  const ym = A.ym, att = D.att.filter(a => a.code === code), stops = D.stops.filter(s => s.code === code), advs = D.advs.filter(a => a.code === code);
  const p = payFor(c, ym, att, stops, advs), first = att.filter(a => a.in_photo).sort((a, b) => a.day < b.day ? -1 : 1)[0];
  const lbl = { work: '', fwork: 'جمعة · أوفر تايم', abs: 'غياب', rest: 'جمعة', leave: 'إجازة', na: '' };
  const rows = p.days.filter(d => d.kind !== 'na' || d.a).map(d => {
    const a = d.a, ss = stops.filter(s => s.day === d.ds);
    return `<div class="drow2 k-${d.kind}"><div><b>${d.ds.slice(8)}</b> <small class="mut">${new Date(d.ds + 'T12:00:00Z').toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'long' })}</small></div>
      <div class="ph2">${thumb(a?.in_photo)}${thumb(a?.out_photo)}</div>
      <div class="grow">${a?.in_at ? `${fT(a.in_at)} – ${a.out_at ? fT(a.out_at) : '…'} · <b>${hT(d.wk)}</b>` : ''} ${lbl[d.kind] ? `<span class="tag">${lbl[d.kind]}</span>` : ''}
        ${a?.in_dist != null ? `<small class="mut"> · ${a.in_dist} م</small>` : ''}${a?.note ? `<small class="mut"> · ${esc(a.note)}</small>` : ''}
        ${ss.map(s => `<div class="sm">⛔ ${esc(L.ar.r[s.reason] || s.reason)} ${fT(s.started_at)}–${s.ended_at ? fT(s.ended_at) : '…'} ${s.decision === 'worker' ? '<span class="tag red">يُخصم</span>' : ''}</div>`).join('')}</div>
      <div class="end"><button class="ghost xs" data-a="editDay" data-c="${code}" data-d="${d.ds}">تعديل</button></div></div>`;
  }).join('');
  return `<button class="ghost sm" data-a="back">→ رجوع</button>
    <section class="card prof">${thumb(first?.in_photo, 'av')}<div><h2>${esc(c.name || '—')}</h2><small class="mut" dir="ltr">#${c.code}</small>
      <small class="mut">${esc(c.equipment_id || '')} · ${esc(pName(c.project_id))} · ${c.shift === 'night' ? 'ليلي' : 'نهاري'} · ${c.sponsored ? 'على الكفالة' : 'خارج الكفالة'}</small></div></section>
    <div class="sp"><h3>كشف الشهر</h3>${monthSel()}</div>
    <section class="card slip">
      <div class="li"><span>أيام الحضور</span><b>${p.pres}</b></div><div class="li"><span>أيام الغياب</span><b>${p.abs}</b></div>
      <div class="li"><span>مجموع الساعات</span><b>${hT(p.ms)}</b></div>
      <div class="li"><span>الراتب الأساسي المستحق</span><b>${money(p.base)}</b></div>
      ${p.absDed ? `<div class="li"><span>منها خصم الغياب</span><b class="red">−${money(p.absDed)}</b></div>` : ''}
      <div class="li"><span>أوفر تايم الجمعة (${p.otH} س × ${S.st.ot_rate})</span><b class="green">+${money(p.ot)}</b></div>
      <div class="li"><span>خصم التوقفات (${p.dedH} س)</span><b class="red">−${money(p.ded)}</b></div>
      <div class="li"><span>السلف</span><b class="red">−${money(p.adv)}</b></div>
      <div class="li tot"><span>الصافي ${p.done ? '' : '(حتى اليوم)'}</span><b>${money(p.net)} ريال</b></div>
    </section>
    <button class="btn" data-a="slip" data-c="${code}">طباعة كشف الراتب</button>
    <section class="card">${rows}</section>`;
}

function aExc() {
  const D = A.data;
  const card = s => `<div class="card sm"><div class="sp"><b>${esc(cName(s.code))} — ${esc(L.ar.r[s.reason] || s.reason)}</b><span class="tag ${s.decision === 'worker' ? 'red' : s.decision === 'not_worker' ? 'green' : 'amber'}">${s.decision === 'worker' ? 'على العامل' : s.decision === 'not_worker' ? 'ليس على العامل' : 'بانتظار القرار'}</span></div>
    <small class="mut">${s.day} · ${fT(s.started_at)} – ${s.ended_at ? fT(s.ended_at) : 'مستمر'}${s.ended_at ? ' · ' + hT(new Date(s.ended_at) - new Date(s.started_at)) : ''}</small>
    ${s.note ? `<p>${esc(s.note)}</p>` : ''}${s.voice_path ? `<audio controls preload="none" data-path="${esc(s.voice_path)}"></audio>` : ''}
    ${s.excuse ? `<p class="note">عذر العامل: ${esc(s.excuse)}</p>` : ''}
    ${s.decision_note ? `<p class="note">السبب: ${esc(s.decision_note)}</p>` : ''}
    ${s.decision === 'pending' ? `<form data-f="decide" data-id="${s.id}" class="dec"><input name="n" placeholder="اكتب سبب القرار (إلزامي)" required>
      <div class="row2"><button class="btn green" name="v" value="not_worker">ليس على العامل</button><button class="btn red" name="v" value="worker">على العامل (يُخصم)</button></div></form>`
      : `<button class="ghost xs" data-a="undecide" data-id="${s.id}">إعادة فتح القرار</button>`}</div>`;
  const pend = D.stops.filter(s => s.decision === 'pending'), done = D.stops.filter(s => s.decision !== 'pending');
  return `<h2>التوقفات</h2><p class="mut sm">الخصم ما يُحسب إلا إذا اخترت «على العامل» وكتبت السبب. اسمع التسجيل وعذر العامل أولاً.</p>
    <h3>بانتظار القرار (${pend.length})</h3>${pend.map(card).join('') || '<p class="mut">لا يوجد</p>'}
    <h3>تم البت فيها</h3>${done.slice(0, 50).map(card).join('') || '<p class="mut">لا يوجد</p>'}`;
}

function aMsgs() {
  const D = A.data, by = {};
  D.msgs.forEach(m => (by[m.code] = by[m.code] || []).push(m));
  const sel = A.chat || Object.keys(by)[0];
  const thread = (by[sel] || []).slice().reverse().map(m => `<div class="msg ${m.from_staff ? 'me' : 'them'}">${esc(m.body || '')}${m.voice_path ? `<audio controls preload="none" data-path="${esc(m.voice_path)}"></audio>` : ''}<small>${new Date(m.created_at).toLocaleDateString('en-CA', { timeZone: TZ })} ${fT(m.created_at)}</small></div>`).join('');
  const advs = D.advs.map(a => `<div class="li"><span>${esc(cName(a.code))} · <b>${money(a.amount)}</b> ريال · ${a.month}</span>${a.status === 'requested' ? `<span><button class="btn green xs" data-a="adv" data-id="${a.id}" data-v="approved">موافقة</button> <button class="btn red xs" data-a="adv" data-id="${a.id}" data-v="rejected">رفض</button></span>` : `<span class="tag ${a.status === 'approved' ? 'green' : 'red'}">${a.status === 'approved' ? 'موافق' : 'مرفوض'}</span>`}</div>`).join('');
  return `<h2>الرسائل</h2><div class="sp"><select id="chatSel" onchange="A.chat=this.value;aRender()">${activeCodes().map(c => `<option value="${c.code}" ${c.code === sel ? 'selected' : ''}>${esc(c.name || c.code)}${(by[c.code] || []).some(m => !m.from_staff && !m.read_at) ? ' ●' : ''}</option>`).join('')}</select></div>
    <section class="card"><div class="chat">${thread || '<p class="mut">لا توجد رسائل</p>'}</div>
    <form data-f="msg" data-c="${sel || ''}" class="send"><input name="b" placeholder="اكتب رسالة للعامل…" required><button class="btn">إرسال</button></form>
    <button class="ghost xs" data-a="msgAll">رسالة لجميع العمال</button></section>
    <h2>السلف</h2><form data-f="advAdd" class="card send"><select name="c">${activeCodes().map(c => `<option value="${c.code}">${esc(c.name || c.code)}</option>`).join('')}</select><input name="a" type="number" min="1" placeholder="المبلغ" required dir="ltr"><input name="m" value="${rYM()}" dir="ltr" style="max-width:100px"><button class="btn">إضافة سلفة</button></form>
    <section class="card">${advs || '<p class="mut">لا توجد سلف</p>'}</section>`;
}

function aDocs() {
  const D = A.data, cls = d => !d ? '' : daysTo(d) < 0 ? 'red' : daysTo(d) <= 30 ? 'amber' : 'green';
  const cell = d => d ? `<span class="tag ${cls(d)}">${d}</span>` : '<span class="mut">—</span>';
  return `<h2>الوثائق</h2><p class="mut sm">أحمر = منتهية · برتقالي = تنتهي خلال 30 يوم. التعديل من «الرموز والعمال» و«المشاريع والمعدات».</p>
    <section class="card"><h3>العمال</h3><div class="tsw"><table class="tbl"><tr><th>العامل</th><th>رقم الإقامة</th><th>انتهاء الإقامة</th><th>انتهاء الرخصة</th></tr>
    ${activeCodes().map(c => `<tr><td><button class="lnk" data-a="editCode" data-c="${c.code}">${esc(c.name)}</button></td><td dir="ltr">${esc(c.iqama_no || '—')}</td><td>${cell(c.iqama_exp)}</td><td>${cell(c.license_exp)}</td></tr>`).join('')}</table></div></section>
    <section class="card"><h3>المعدات</h3><div class="tsw"><table class="tbl"><tr><th>المعدة</th><th>النوع</th><th>الاستمارة</th><th>التأمين</th></tr>
    ${D.equipment.map(e => `<tr><td>${esc(e.id)}</td><td>${esc(e.kind || '')}</td><td>${cell(e.istimara_exp)}</td><td>${cell(e.insurance_exp)}</td></tr>`).join('')}</table></div></section>`;
}

function aCodes() {
  const D = A.data, f = A.filter;
  const list = D.codes.filter(c => f === 'all' || c.status === f);
  const n = s => D.codes.filter(c => c.status === s).length;
  return `<h2>الرموز والعمال</h2>
    <p class="mut sm">${isOwner() ? 'اضغط على أي رمز لتعيينه لعامل أو تعديل بياناته أو قفله. الرمز يبقى مرتبطاً بالعامل للأرشيف.' : 'تعيين الرموز وقفلها خاص بالمالك.'}</p>
    <div class="seg wide">${[['all', 'الكل ' + D.codes.length], ['active', 'مفعّل ' + n('active')], ['free', 'متاح ' + n('free')], ['locked', 'موقوف ' + n('locked')]].map(([k, l]) => `<button data-a="filter" data-v="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="codes">${list.map(c => `<button class="code s-${c.status}" data-a="editCode" data-c="${c.code}"><b dir="ltr">${c.code}</b><span>${esc(c.name || 'غير معيّن')}</span><small>${c.status === 'active' ? (c.user_id ? 'مفعّل · دخل التطبيق' : 'مفعّل · لم يدخل بعد') : c.status === 'locked' ? 'موقوف' : 'متاح'}</small></button>`).join('')}</div>
    ${isOwner() ? '<button class="ghost" data-a="addCodes">إضافة 10 رموز جديدة</button>' : ''}
    <h3>سجل الرموز</h3><section class="card">${D.log.slice(0, 30).map(l => `<div class="li sm"><span dir="ltr">${l.code}</span><span>${esc({ 'free→active': 'تعيين', 'active→locked': 'قفل', 'locked→active': 'فتح', login_linked: 'أول دخول', rename: 'تغيير اسم' }[l.action] || l.action)} ${esc(l.detail || '')}</span><small class="mut">${rDate(l.at)}</small></div>`).join('') || '<p class="mut">—</p>'}</section>`;
}

function codeForm(c) {
  const D = A.data, ro = isOwner() ? '' : 'disabled';
  const v = k => esc(c[k] ?? '');
  return `<h3>الرمز <span dir="ltr">${c.code}</span></h3>
  <form id="cf2" class="frm">
    <label>اسم العامل (عربي)<input name="name" value="${v('name')}" ${ro} required></label>
    <label>الاسم بالإنجليزي<input name="name_en" value="${v('name_en')}" dir="ltr" ${ro}></label>
    <label>الجوال<input name="phone" value="${v('phone')}" dir="ltr" inputmode="tel" ${ro}></label>
    <label>الجنسية<input name="nationality" value="${v('nationality')}" ${ro}></label>
    <label>لغة التطبيق<select name="lang" ${ro}>${[['ar', 'عربي'], ['en', 'English'], ['ur', 'اردو']].map(([k, l]) => `<option value="${k}" ${c.lang === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>الكفالة<select name="sponsored" ${ro}><option value="true" ${c.sponsored ? 'selected' : ''}>على الكفالة</option><option value="false" ${!c.sponsored ? 'selected' : ''}>خارج الكفالة</option></select></label>
    <label>الشفت<select name="shift" ${ro}><option value="day" ${c.shift === 'day' ? 'selected' : ''}>نهاري</option><option value="night" ${c.shift === 'night' ? 'selected' : ''}>ليلي</option></select></label>
    <label>المشروع<select name="project_id" ${ro}><option value="">—</option>${D.projects.map(p => `<option value="${p.id}" ${c.project_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    <label>المعدة<select name="equipment_id" ${ro}><option value="">—</option>${D.equipment.map(e => `<option ${c.equipment_id === e.id ? 'selected' : ''}>${esc(e.id)}</option>`).join('')}</select></label>
    <label>الراتب الشهري<input name="salary" type="number" value="${v('salary')}" dir="ltr" ${ro}></label>
    <label>رقم الإقامة<input name="iqama_no" value="${v('iqama_no')}" dir="ltr" ${ro}></label>
    <label>انتهاء الإقامة<input name="iqama_exp" type="date" value="${v('iqama_exp')}" ${ro}></label>
    <label>انتهاء الرخصة<input name="license_exp" type="date" value="${v('license_exp')}" ${ro}></label>
    <label>تاريخ بداية العمل<input name="join_date" type="date" value="${v('join_date')}" ${ro}></label>
  </form>
  ${isOwner() ? `<div class="row2">
    <button class="btn" id="cs2">${c.status === 'free' ? 'حفظ وتفعيل الرمز' : 'حفظ'}</button>
    ${c.status === 'active' ? '<button class="btn red" id="cl2">قفل الرمز</button>' : c.status === 'locked' ? '<button class="btn green" id="cu2">فتح الرمز</button>' : ''}</div>
    ${c.status === 'active' ? `<p class="hint">أرسل للعامل: رابط التطبيق + الرمز <b dir="ltr">${c.code}</b> <button class="ghost xs" id="share2">نسخ رسالة</button></p>` : ''}` : ''}
  <button class="ghost" id="cc2" style="width:100%">إغلاق</button>`;
}

function dayForm(code, ds) {
  const a = attOf(code, ds) || {}, tm = d => d ? new Date(d).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : '';
  return `<h3>${esc(cName(code))} — ${ds}</h3><form id="df" class="frm">
    <label>الحالة<select name="status">${[['present', 'حضور'], ['manual', 'حضور يدوي'], ['absent', 'غياب'], ['leave', 'إجازة مدفوعة']].map(([k, l]) => `<option value="${k}" ${(a.status || 'manual') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>وقت الحضور<input name="in" type="time" value="${tm(a.in_at)}"></label>
    <label>وقت الانصراف<input name="out" type="time" value="${tm(a.out_at)}"></label>
    <label>ملاحظة الإدارة<input name="note" value="${esc(a.note || '')}"></label></form>
    <div class="row2"><button class="ghost" id="dx">إلغاء</button><button class="btn" id="ds">حفظ</button></div>
    ${a.id && isOwner() ? '<button class="ghost xs red" id="dd">حذف السجل</button>' : ''}`;
}

function aProj() {
  const D = A.data;
  return `<h2>المشاريع</h2><section class="card">${D.projects.map(p => `<div class="li"><span><b>${esc(p.name)}</b> <small class="mut">نطاق ${p.radius_m} م${p.lat == null ? ' · <span class="red">بدون موقع</span>' : ''}</small></span><span><button class="ghost xs" data-a="projLoc" data-id="${p.id}">موقعي الحالي هو الموقع</button> <button class="ghost xs" data-a="projEdit" data-id="${p.id}">تعديل</button></span></div>`).join('') || '<p class="mut">أضف أول مشروع</p>'}
    <form data-f="projAdd" class="send"><input name="n" placeholder="اسم المشروع" required><input name="r" type="number" value="300" dir="ltr" style="max-width:90px" title="النطاق بالمتر"><button class="btn">إضافة</button></form>
    <p class="hint">وأنت واقف في موقع المشروع اضغط «موقعي الحالي هو الموقع» ليتم التحقق من مكان العامل عند الحضور. أو اكتب الإحداثيات في «تعديل».</p></section>
    <h2>المعدات</h2><section class="card">${D.equipment.map(e => `<div class="li"><span><b dir="ltr">${esc(e.id)}</b> ${esc(e.kind || '')} <small class="mut">${esc(pName(e.project_id))} · استمارة ${e.istimara_exp || '—'}</small></span><button class="ghost xs" data-a="eqEdit" data-id="${esc(e.id)}">تعديل</button></div>`).join('') || '<p class="mut">أضف المعدات (رقم الشاحنة/اللوحة)</p>'}
    <form data-f="eqAdd" class="send"><input name="eid" placeholder="رقم المعدة/اللوحة" required><input name="k" placeholder="النوع (قلاب، بوكلين…)"><button class="btn">إضافة</button></form></section>`;
}

function aSet() {
  const D = A.data, st = S.st, ro = isOwner() ? '' : 'disabled';
  return `<h2>الإعدادات</h2><form data-f="settings" class="card frm">
    <label>اسم المؤسسة<input name="company" value="${esc(st.company)}" ${ro}></label>
    <label>الراتب الافتراضي<input name="salary" type="number" step="0.01" value="${st.salary}" dir="ltr" ${ro}></label>
    <label>اليومية (خصم يوم الغياب)<input name="daily_rate" type="number" step="0.01" value="${st.daily_rate}" dir="ltr" ${ro}></label>
    <label>أوفر تايم الجمعة (ريال/ساعة)<input name="ot_rate" type="number" step="0.01" value="${st.ot_rate}" dir="ltr" ${ro}></label>
    <label>خصم ساعة التوقف على العامل<input name="stop_rate" type="number" step="0.01" value="${st.stop_rate}" dir="ltr" ${ro}></label>
    <label>بداية الشفت النهاري<input name="day_start" type="time" value="${String(st.day_start).slice(0, 5)}" ${ro}></label>
    <label>نهاية الشفت النهاري (المغرب)<input name="day_end" type="time" value="${String(st.day_end).slice(0, 5)}" ${ro}></label>
    <label>بداية الشفت الليلي<input name="night_start" type="time" value="${String(st.night_start).slice(0, 5)}" ${ro}></label>
    <label>نهاية الشفت الليلي<input name="night_end" type="time" value="${String(st.night_end).slice(0, 5)}" ${ro}></label>
    ${isOwner() ? '<button class="btn">حفظ الإعدادات</button>' : ''}</form>
    <h2>فريق الإدارة</h2><section class="card">${D.staff.map(s => `<div class="li"><span>${esc(s.name || '')} <small class="mut" dir="ltr">${esc(s.email)}</small></span><span>${s.role === 'owner' ? '<span class="tag green">المالك</span>' : isOwner() ? `<button class="ghost xs red" data-a="staffDel" data-id="${s.id}">إزالة</button>` : ''}</span></div>`).join('')}
    ${D.invites.map(i => `<div class="li"><span dir="ltr">${esc(i.email)}</span><span><span class="tag amber">مدعو — لم يسجل بعد</span>${isOwner() ? ` <button class="ghost xs" data-a="invDel" data-e="${esc(i.email)}">إلغاء</button>` : ''}</span></div>`).join('')}
    ${isOwner() ? `<form data-f="invite" class="send"><input name="e" type="email" placeholder="بريد الشخص" dir="ltr" required><button class="btn">دعوة</button></form><p class="hint">بعد الدعوة، يفتح الشخص رابط الإدارة ويختار «حساب جديد» بنفس البريد.</p>` : ''}</section>
    <h2>التطبيق</h2><section class="card"><p>رابط العمال: <b dir="ltr">${esc(location.origin + location.pathname)}</b></p><p>رابط الإدارة: <b dir="ltr">${esc(location.origin + location.pathname)}#admin</b></p></section>`;
}

function aOwner() {
  if (!isOwner()) return '';
  const D = A.data, ym = A.ym;
  const rows = D.codes.filter(c => c.status !== 'free').map(c => {
    const p = payFor(c, ym, D.att.filter(a => a.code === c.code), D.stops.filter(s => s.code === c.code), D.advs.filter(a => a.code === c.code));
    const b = D.bank.find(x => x.code === c.code) || {};
    return `<tr><td>${esc(c.name)}<small class="mut" dir="ltr">${c.code}</small></td><td dir="ltr">${esc(c.iqama_no || '—')}</td>
      <td><input class="cell" data-bank="${c.code}" data-k="bank" value="${esc(b.bank || '')}" placeholder="البنك"></td>
      <td><input class="cell" data-bank="${c.code}" data-k="iban" value="${esc(b.iban || '')}" placeholder="SA…" dir="ltr"></td>
      <td>${money(p.base)}</td><td>${money(p.ot)}</td><td>${money(p.ded + p.adv)}</td><td><b>${money(p.net)}</b></td></tr>`;
  }).join('');
  const cur = ym === rYM();
  return `<div class="sp"><h2>مدد — خاص بالمالك</h2>${monthSel()}</div>
    ${cur ? '<div class="bar warn">هذا الشهر لم يكتمل بعد. اختر الشهر السابق للرواتب النهائية.</div>' : ''}
    <p class="mut sm">هذا القسم لا يتصل بمنصة مدد. هو كشف تجهيزي لك فقط: تحفظ فيه البنك والآيبان، وتنزّل ملف Excel ترفعه أو تنسخ منه في مدد بنفسك. لا يراه أحد غيرك.</p>
    <div class="tsw"><table class="tbl"><tr><th>العامل</th><th>الإقامة</th><th>البنك</th><th>الآيبان</th><th>الأساسي</th><th>إضافي</th><th>خصومات</th><th>الصافي</th></tr>${rows}</table></div>
    <div class="row2"><button class="btn" data-a="saveBank">حفظ البنوك</button><button class="btn green" data-a="csvMudad">تنزيل ملف الرواتب (Excel)</button></div>`;
}

function csvDownload(name, rows) {
  const s = '﻿' + rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click();
}

async function aAct(act, d, el, ev) {
  const D = A.data;
  const run = async (p, ok) => { const r = await p; if (r.error) { toast(errMsg(r.error), true); return false; } if (ok) toast(ok); await aLoad(); aRender(true); return true; };
  switch (act) {
    case 'back': A.worker = null; return aRender();
    case 'filter': A.filter = d.v; return aRender();
    case 'photo': return run(sb.from('attendance').update({ photo_ok: d.v === '1' }).eq('id', d.id), d.v === '1' ? 'تم اعتماد الصورة' : 'تم رفض الصورة');
    case 'mark': return run(sb.from('attendance').insert({ code: d.c, day: d.d, status: d.s }), 'تم تسجيل الغياب');
    case 'adv': return run(sb.from('advances').update({ status: d.v }).eq('id', d.id), 'تم');
    case 'undecide': return run(sb.from('stops').update({ decision: 'pending', decision_note: null }).eq('id', d.id));
    case 'decide': {
      const v = ev.submitter?.value, n = el.n.value.trim(); if (!v || !n) return toast('اكتب السبب', true);
      return run(sb.from('stops').update({ decision: v, decision_note: n }).eq('id', d.id), 'تم حفظ القرار');
    }
    case 'msg': { if (!d.c) return; await run(sb.from('messages').insert({ code: d.c, body: el.b.value.trim() }), 'أُرسلت'); return; }
    case 'msgAll': {
      const b = prompt('نص الرسالة لجميع العمال:'); if (!b) return;
      return run(sb.from('messages').insert(activeCodes().map(c => ({ code: c.code, body: b }))), 'أُرسلت للجميع');
    }
    case 'advAdd': return run(sb.from('advances').insert({ code: el.c.value, amount: +el.a.value, month: el.m.value, status: 'approved' }), 'أضيفت السلفة');
    case 'editCode': {
      const c = D.codes.find(x => x.code === d.c), s = sheet(codeForm(c)); s.querySelector('.sheet').dir = 'rtl';
      s.querySelector('#cc2').onclick = s.close;
      const vals = () => { const f = s.querySelector('#cf2'), o = {}; new FormData(f).forEach((v, k) => o[k] = v === '' ? null : v); o.sponsored = o.sponsored === 'true'; o.project_id = o.project_id ? +o.project_id : null; o.salary = +o.salary || 2300; return o; };
      const save = async extra => { const o = { ...vals(), ...extra }; if (!o.name) return toast('اكتب اسم العامل', true); if (await run(sb.from('codes').update(o).eq('code', c.code), 'تم الحفظ')) s.close(); };
      s.querySelector('#cs2') && (s.querySelector('#cs2').onclick = () => save(c.status === 'free' ? { status: 'active' } : {}));
      s.querySelector('#cl2') && (s.querySelector('#cl2').onclick = () => confirm('قفل الرمز؟ العامل ما يقدر يدخل التطبيق، وبياناته تبقى محفوظة.') && save({ status: 'locked' }));
      s.querySelector('#cu2') && (s.querySelector('#cu2').onclick = () => save({ status: 'active' }));
      s.querySelector('#share2') && (s.querySelector('#share2').onclick = () => {
        const m = `السلام عليكم ${c.name}\nرابط تطبيق الحضور: ${location.origin + location.pathname}\nرمزك الشخصي: ${c.code}\nلا تعطي رمزك لأحد.`;
        navigator.share ? navigator.share({ text: m }).catch(() => { }) : navigator.clipboard.writeText(m).then(() => toast('تم النسخ'));
      });
      return;
    }
    case 'addCodes': {
      const have = new Set(D.codes.map(c => c.code)), add = [];
      while (add.length < 10) { const c = String(Math.floor(1e7 + Math.random() * 9e7)); if (!have.has(c)) { have.add(c); add.push({ code: c }); } }
      return run(sb.from('codes').insert(add), 'أضيفت 10 رموز');
    }
    case 'editDay': {
      const s = sheet(dayForm(d.c, d.d)); s.querySelector('.sheet').dir = 'rtl';
      s.querySelector('#dx').onclick = s.close;
      const a = attOf(d.c, d.d);
      s.querySelector('#ds').onclick = async () => {
        const f = s.querySelector('#df').elements, o = { status: f.status.value, note: f.note.value || null };
        o.in_at = f.in.value ? at(d.d, f.in.value).toISOString() : null;
        o.out_at = f.out.value ? (() => { let x = at(d.d, f.out.value); if (o.in_at && x < new Date(o.in_at)) x = at(addDays(d.d, 1), f.out.value); return x.toISOString(); })() : null;
        if (o.status === 'present' && !a) o.status = 'manual';
        const ok = await run(a ? sb.from('attendance').update(o).eq('id', a.id) : sb.from('attendance').insert({ ...o, code: d.c, day: d.d }), 'تم الحفظ');
        if (ok) s.close();
      };
      s.querySelector('#dd') && (s.querySelector('#dd').onclick = async () => { if (confirm('حذف سجل هذا اليوم؟') && await run(sb.from('attendance').delete().eq('id', a.id), 'حُذف')) s.close(); });
      return;
    }
    case 'slip': return printSlip(d.c);
    case 'projAdd': return run(sb.from('projects').insert({ name: el.n.value.trim(), radius_m: +el.r.value || 300 }), 'أضيف المشروع');
    case 'projLoc': {
      toast('جاري تحديد موقعك…'); const p = await getLoc(); if (!p) return toast('شغّل الموقع واسمح للمتصفح', true);
      return run(sb.from('projects').update({ lat: p.lat, lng: p.lng }).eq('id', d.id), `تم حفظ الموقع (دقة ${Math.round(p.acc)} م)`);
    }
    case 'projEdit': {
      const p = D.projects.find(x => x.id === +d.id);
      const s = sheet(`<h3>تعديل المشروع</h3><form class="frm" id="pf"><label>الاسم<input name="name" value="${esc(p.name)}"></label><label>خط العرض<input name="lat" value="${p.lat ?? ''}" dir="ltr"></label><label>خط الطول<input name="lng" value="${p.lng ?? ''}" dir="ltr"></label><label>النطاق (متر)<input name="radius_m" type="number" value="${p.radius_m}" dir="ltr"></label><label>نشط<select name="active"><option value="true">نعم</option><option value="false" ${p.active ? '' : 'selected'}>لا</option></select></label></form><div class="row2"><button class="ghost" id="px">إلغاء</button><button class="btn" id="ps">حفظ</button></div>`);
      s.querySelector('.sheet').dir = 'rtl'; s.querySelector('#px').onclick = s.close;
      s.querySelector('#ps').onclick = async () => { const f = s.querySelector('#pf').elements; if (await run(sb.from('projects').update({ name: f.name.value, lat: f.lat.value ? +f.lat.value : null, lng: f.lng.value ? +f.lng.value : null, radius_m: +f.radius_m.value || 300, active: f.active.value === 'true' }).eq('id', p.id), 'تم')) s.close(); };
      return;
    }
    case 'eqAdd': return run(sb.from('equipment').insert({ id: el.elements.eid.value.trim(), kind: el.elements.k.value.trim() || null }), 'أضيفت المعدة');
    case 'eqEdit': {
      const e = D.equipment.find(x => x.id === d.id);
      const s = sheet(`<h3>المعدة ${esc(e.id)}</h3><form class="frm" id="ef"><label>النوع<input name="kind" value="${esc(e.kind || '')}"></label><label>المشروع<select name="project_id"><option value="">—</option>${D.projects.map(p => `<option value="${p.id}" ${e.project_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label>انتهاء الاستمارة<input name="istimara_exp" type="date" value="${e.istimara_exp || ''}"></label><label>انتهاء التأمين<input name="insurance_exp" type="date" value="${e.insurance_exp || ''}"></label><label>ملاحظة<input name="note" value="${esc(e.note || '')}"></label></form><div class="row2"><button class="ghost" id="ex">إلغاء</button><button class="btn" id="es">حفظ</button></div>`);
      s.querySelector('.sheet').dir = 'rtl'; s.querySelector('#ex').onclick = s.close;
      s.querySelector('#es').onclick = async () => { const f = s.querySelector('#ef'), o = {}; new FormData(f).forEach((v, k) => o[k] = v || null); o.project_id = o.project_id ? +o.project_id : null; if (await run(sb.from('equipment').update(o).eq('id', e.id), 'تم')) s.close(); };
      return;
    }
    case 'settings': { const o = {}; new FormData(el).forEach((v, k) => o[k] = v); return run(sb.from('settings').update(o).eq('id', 1), 'تم حفظ الإعدادات'); }
    case 'invite': return run(sb.from('staff_invites').insert({ email: el.e.value.trim().toLowerCase() }), 'تمت الدعوة');
    case 'invDel': return run(sb.from('staff_invites').delete().eq('email', d.e));
    case 'staffDel': return confirm('إزالة هذا الشخص من الإدارة؟') && run(sb.from('staff').delete().eq('id', d.id), 'تمت الإزالة');
    case 'saveBank': {
      const by = {}; app().querySelectorAll('[data-bank]').forEach(i => { (by[i.dataset.bank] = by[i.dataset.bank] || { code: i.dataset.bank })[i.dataset.k] = i.value.trim().replace(/\s/g, i.dataset.k === 'iban' ? '' : ' ') || null; });
      return run(sb.from('worker_bank').upsert(Object.values(by)), 'تم حفظ البنوك');
    }
    case 'csvMudad': {
      const rows = [['الرمز', 'الاسم', 'الاسم بالإنجليزي', 'رقم الإقامة', 'الجنسية', 'البنك', 'الآيبان', 'الراتب الأساسي', 'أيام الحضور', 'أيام الغياب', 'خصم الغياب', 'أوفر تايم', 'خصم التوقف', 'السلف', 'الصافي']];
      D.codes.filter(c => c.status !== 'free').forEach(c => {
        const p = payFor(c, A.ym, D.att.filter(a => a.code === c.code), D.stops.filter(s => s.code === c.code), D.advs.filter(a => a.code === c.code)), b = D.bank.find(x => x.code === c.code) || {};
        rows.push([c.code, c.name, c.name_en, c.iqama_no, c.nationality, b.bank, b.iban, c.salary, p.pres, p.abs, p.absDed, p.ot, p.ded, p.adv, p.net]);
      });
      return csvDownload(`رواتب-${A.ym}.csv`, rows);
    }
    case 'csvTs': {
      const nd = daysIn(A.ym), rows = [['الرمز', 'الاسم', 'المعدة', ...Array.from({ length: nd }, (_, i) => i + 1), 'حضور', 'غياب', 'ساعات', 'أوفر تايم', 'الصافي']];
      D.codes.filter(c => c.status !== 'free').forEach(c => {
        const p = payFor(c, A.ym, D.att.filter(a => a.code === c.code), D.stops.filter(s => s.code === c.code), D.advs.filter(a => a.code === c.code));
        rows.push([c.code, c.name, c.equipment_id, ...p.days.map(x => x.kind === 'abs' ? 'غ' : x.kind === 'rest' ? 'ج' : x.kind === 'leave' ? 'إ' : x.wk ? Math.round(x.wk / H * 10) / 10 : x.kind === 'work' ? '✓' : ''), p.pres, p.abs, Math.round(p.ms / H * 10) / 10, p.otH, p.net]);
      });
      return csvDownload(`دوام-${A.ym}.csv`, rows);
    }
  }
}

function printSlip(code) {
  const D = A.data, c = D.codes.find(x => x.code === code);
  const p = payFor(c, A.ym, D.att.filter(a => a.code === code), D.stops.filter(s => s.code === code), D.advs.filter(a => a.code === code));
  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>كشف راتب ${esc(c.name)}</title><style>body{font-family:Tahoma,sans-serif;padding:24px;max-width:700px;margin:auto}table{width:100%;border-collapse:collapse;margin-top:12px}td,th{border:1px solid #999;padding:6px 8px;text-align:right}th{background:#eee}.t{font-size:18px;font-weight:bold}</style></head><body>
  <h2>${esc(S.st.company)} — كشف راتب ${A.ym}</h2><p>العامل: <b>${esc(c.name)}</b> ${esc(c.name_en || '')} · الرمز ${c.code} · الإقامة ${esc(c.iqama_no || '—')} · المعدة ${esc(c.equipment_id || '—')}</p>
  <table><tr><th>البند</th><th>القيمة</th></tr><tr><td>أيام الحضور</td><td>${p.pres}</td></tr><tr><td>أيام الغياب</td><td>${p.abs}</td></tr><tr><td>مجموع الساعات</td><td>${hT(p.ms)}</td></tr>
  <tr><td>الراتب الأساسي المستحق</td><td>${money(p.base)}</td></tr><tr><td>أوفر تايم الجمعة (${p.otH} ساعة)</td><td>+${money(p.ot)}</td></tr><tr><td>خصم التوقفات (${p.dedH} ساعة)</td><td>−${money(p.ded)}</td></tr><tr><td>السلف</td><td>−${money(p.adv)}</td></tr><tr class="t"><td>الصافي</td><td>${money(p.net)} ريال</td></tr></table>
  <table><tr><th>اليوم</th><th>الحضور</th><th>الانصراف</th><th>الساعات</th><th>ملاحظة</th></tr>${p.days.filter(x => x.kind !== 'na').map(x => `<tr><td>${x.ds}</td><td>${x.a?.in_at ? fT(x.a.in_at) : ''}</td><td>${x.a?.out_at ? fT(x.a.out_at) : ''}</td><td>${x.wk ? hT(x.wk) : ''}</td><td>${{ abs: 'غياب', rest: 'جمعة', leave: 'إجازة', fwork: 'جمعة - أوفر تايم', work: '' }[x.kind] || ''}</td></tr>`).join('')}</table>
  <p style="margin-top:40px">توقيع العامل: ____________ &nbsp;&nbsp; توقيع الإدارة: ____________</p><script>print()<\/script></body></html>`);
  w.document.close();
}

/* ---------- أيقونات ---------- */
const ICON = {
  logo: '<svg viewBox="0 0 48 48" class="lg-ic"><rect width="48" height="48" rx="14" fill="#0f766e"/><path d="M14 25l7 7 13-15" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3m-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zm-2 8h14v10H5z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 1-2"/></svg>'
};

/* ---------- تشغيل ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && S.session) { S.session = null; boot(); } });
boot().catch(e => { app().innerHTML = `<div class="login"><p class="err">تعذر التشغيل: ${esc(errMsg(e))}</p><button class="btn" onclick="location.reload()">إعادة المحاولة</button></div>`; });
