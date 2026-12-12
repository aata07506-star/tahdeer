/* تحضير v2 — التشغيل والخروج */
'use strict';
async function boot() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  if (!S.session) { S.kind = null; return location.hash === '#admin' ? adminLogin() : workerLogin(); }
  const email = S.session.user.email || '';
  if (email.endsWith('@' + DOMAIN)) { S.kind = 'worker'; return wStart(); }
  S.kind = 'staff'; return aStart();
}
window.addEventListener('hashchange', () => { if (!S.session) boot(); });

async function logout() {
  if (S.kind === 'worker') {
    await qLoad();
    // البيانات اللي ما انرسلت تبقى محفوظة في الجوال باسم العامل، وتنرسل لما يرجع يدخل بنفس الكود
    if (QCACHE.length && !await confirmSheet('فيه بيانات ما انرسلت. بتبقى محفوظة في الجوال وتنرسل لما ترجع تدخل بنفس الكود. تخرج؟')) return;
    QCACHE = [];
  }
  clearInterval(A.timer); clearInterval(W.tick); onFlushed = null;
  const k = S.kind; S.kind = null;
  await sb.auth.signOut();
  // نحتفظ بـ tz-cred-<code> عشان الجوال يبقى مربوط بالكود
  ['tz-me', 'tz-wcache'].forEach(x => localStorage.removeItem(x));
  Object.assign(A, { tab: 'today', view: null, slip: null, data: null });
  W.tab = 'home';
  if (typeof NAV !== 'undefined') { NAV.ak = null; NAV.wk = null; NAV.scroll = {}; }
  Object.assign(S, { session: null, me: null, st: null });
  location.hash = k === 'staff' ? '#admin' : '';
  boot();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && S.session) { S.session = null; S.kind = null; boot(); } });
boot().catch(e => { app().innerHTML = `<div class="login"><p class="err">تعذر التشغيل: ${esc(errMsg(e))}</p><button class="btn" onclick="location.reload()">إعادة المحاولة</button></div>`; });
