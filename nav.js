/* =====================================================================
   التنقل السلس: زر الرجوع في الجوال يرجع للصفحة السابقة أو يقفل النافذة،
   حفظ مكان التمرير، مؤشر تحميل علوي، منع الضغط المزدوج
   ===================================================================== */
'use strict';
const NAV = { ovs: [], ak: null, wk: null, pop: false, scroll: {} };

/* ---------- النوافذ المنبثقة ----------
   كل نافذة تاخذ خانة في سجل التصفح؛ زر الرجوع يقفلها.
   القفل من داخل التطبيق ما يرجع السجل (عشان النوافذ المتتالية ما تتلخبط)،
   والخانة الفاضية تنستخدم للنافذة الجاية أو يتخطاها زر الرجوع تلقائياً. */
function navPushOverlay(el) {
  const orig = el.close, n = NAV.ovs.length + 1, cur = history.state || {};
  NAV.ovs.push(el);
  if ((cur.ov || 0) >= n) history.replaceState(Object.assign({}, cur, { ov: n }), '');
  else history.pushState(Object.assign({}, cur, { ov: n }), '');
  el.close = () => { const i = NAV.ovs.indexOf(el); if (i >= 0) NAV.ovs.splice(i, 1); orig(); };
}
window.navPushOverlay = navPushOverlay;
const _sheetNav = sheet;
sheet = function (html, dir) { const el = _sheetNav(html, dir); navPushOverlay(el); return el; };

/* ---------- الصفحات ---------- */
const _aRenderNav = aRender;
aRender = function (silent) {
  const k = JSON.stringify([A.tab, A.view || null, A.slip || null]);
  let changed = false;
  if (k !== NAV.ak) {
    if (NAV.ak && !NAV.pop) { NAV.scroll[NAV.ak] = window.scrollY; history.pushState({ a: k }, ''); }
    else if (!NAV.ak) history.replaceState({ a: k }, '');
    NAV.ak = k; changed = true;
  }
  const pop = NAV.pop; NAV.pop = false;
  _aRenderNav(changed ? false : silent);
  if (pop) window.scrollTo(0, NAV.scroll[k] || 0);
};
const _wRenderNav = wRender;
wRender = function () {
  const k = W.tab;
  let changed = false;
  if (k !== NAV.wk) {
    if (NAV.wk && !NAV.pop) { NAV.scroll['w' + NAV.wk] = window.scrollY; history.pushState({ w: k }, ''); }
    else if (!NAV.wk) history.replaceState({ w: k }, '');
    NAV.wk = k; changed = true;
  }
  const pop = NAV.pop; NAV.pop = false;
  const y = window.scrollY;
  _wRenderNav.apply(this, arguments);
  const m = document.querySelector('.wbody');
  if (m && !changed) m.classList.remove('fade');
  if (pop) window.scrollTo(0, NAV.scroll['w' + k] || 0); else if (!changed) window.scrollTo(0, y);
};

window.addEventListener('popstate', e => {
  const st = e.state || {}, lvl = st.ov || 0;
  if (NAV.ovs.length > lvl) {
    while (NAV.ovs.length > lvl) {
      const top = NAV.ovs[NAV.ovs.length - 1];
      top._popped = true;
      const c = top.querySelector('[data-cancel]') || top.querySelector('.row2 > .ghost:first-child') || top.querySelector('#n');
      if (c && !c.disabled) c.click();
      if (NAV.ovs.includes(top)) top.close();
    }
    return;
  }
  if (S.kind === 'staff' && st.a) {
    if (st.a === NAV.ak) return history.back();   // خانة فاضية من نافذة مقفولة
    try { const [t, v, s] = JSON.parse(st.a); A.tab = t; A.view = v; A.slip = s; } catch (x) { return; }
    NAV.pop = true; aRender();
  } else if (S.kind === 'worker' && st.w) {
    if (st.w === NAV.wk) return history.back();
    W.tab = st.w; NAV.pop = true; wRender();
  }
});

/* ---------- مؤشر التحميل ---------- */
const pbar = (() => {
  let n = 0, el = null;
  return on => {
    if (!el) { el = document.createElement('div'); el.id = 'pbar'; document.body.append(el); }
    n = Math.max(0, n + (on ? 1 : -1));
    el.classList.toggle('on', n > 0);
  };
})();
const _aLoadNav = aLoad;
aLoad = async function () { pbar(1); try { return await _aLoadNav.apply(this, arguments); } finally { pbar(0); } };
const _wRefreshNav = wRefresh;
wRefresh = async function () { pbar(1); try { return await _wRefreshNav.apply(this, arguments); } finally { pbar(0); } };

/* ---------- العامل: منع الضغط المزدوج ---------- */
const _wActNav = wAct;
let wLast = { k: '', t: 0 };
wAct = function (act) { const now = Date.now(); if (wLast.k === act && now - wLast.t < 900) return; wLast = { k: act, t: now }; return _wActNav.apply(this, arguments); };
