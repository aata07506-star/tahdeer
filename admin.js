/* تحضير v2 — لوحة الإدارة */
'use strict';
const A = { tab: 'today', ym: null, day: null, proj: '', data: null, view: null, slip: null, filter: 'active', slipFilter: 'all', sec: 'data', wend: null, excF: 'pending' };
const ROLE_AR = { owner: 'رئيس', exec: 'المدير التنفيذي', supervisor: 'مشرف ميدان', accountant: 'محاسب' };
const role = () => S.me?.role;
const isMgr = () => ['owner', 'exec'].includes(role());
const canMoney = () => ['owner', 'exec', 'accountant'].includes(role());
const isOwnerR = () => role() === 'owner';
const supScope = () => role() === 'supervisor' && S.me.projects && S.me.projects.length ? S.me.projects : null;

function adminLogin(err, mode = 'in') {
  document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar';
  app().innerHTML = `<div class="login fade">
    <div class="hero">${brandStripe()}<div class="blogo">${logoWord(54)}</div><b class="bname">${BRAND.ar}</b><h1>لوحة الإدارة</h1></div>
    <form class="card" id="af">
      <div class="seg"><button type="button" data-m="in" class="${mode === 'in' ? 'on' : ''}">دخول</button><button type="button" data-m="up" class="${mode === 'up' ? 'on' : ''}">حساب جديد</button></div>
      ${mode === 'up' ? '<label>الاسم</label><input id="an" required>' : ''}
      <label>البريد الإلكتروني</label><input id="ae" type="email" dir="ltr" required autocomplete="email">
      <label>كلمة المرور</label><input id="ap" type="password" dir="ltr" required minlength="8" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}">
      ${mode === 'up' ? '<p class="hint">الحساب الجديد يحتاج دعوة من الرئيس بنفس البريد.</p>' : ''}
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
    const r = mode === 'up' ? await sb.auth.signUp({ email, password, options: { data: { name: $('#an').value.trim() } } }) : await sb.auth.signInWithPassword({ email, password });
    if (r.error) {
      const m = errMsg(r.error);
      return adminLogin(/database error/i.test(m) ? 'هذا البريد غير مدعو. اطلب من الرئيس إضافته في الإعدادات' : /invalid login/i.test(m) ? 'البريد أو كلمة المرور غير صحيحة' : /already/i.test(m) ? 'هذا البريد مسجل، استخدم «دخول»' : m, mode);
    }
    if (!r.data.session) return adminLogin('تأكيد البريد ما زال مفعّلاً في Supabase. أطفئ Confirm email ثم حاول', mode);
    boot();
  };
}

async function aStart() {
  const { data, error } = await sb.from('staff').select('*').eq('id', S.session.user.id).maybeSingle();
  if (!data || data.active === false) { await sb.auth.signOut(); S.session = null; return adminLogin(error ? 'خطأ في قاعدة البيانات: ' + errMsg(error) : data ? 'حسابك موقوف' : 'هذا الحساب غير مسجل في الإدارة'); }
  S.me = data; A.ym = rYM(); A.day = rDate(); A.wend = rDate();
  if (role() === 'accountant') A.tab = 'slips';
  if (role() === 'exec') A.tab = 'xw';
  await aLoad(); aRender();
  clearInterval(A.timer);
  A.timer = setInterval(async () => { if (S.kind === 'staff' && document.visibilityState === 'visible' && !document.querySelector('.ov') && !document.activeElement?.matches('input,textarea,select')) { await aLoad(); if (S.kind === 'staff') aRender(true); } }, 120000);
}
async function aLoad() {
  const today = rDate(), ym = A.ym;
  const lo = [ym + '-01', addDays(A.day, -1), addDays(A.wend, -7), addDays(today, -8)].sort()[0];
  const hi = [addDays(ym + '-01', 32), addDays(today, 2), addDays(A.day, 2)].sort().pop();
  const none = Promise.resolve({ data: [] });
  const qs = await Promise.all([
    sb.from('settings').select('*').eq('id', 1).single(),
    sb.from('codes').select('*').order('code'),
    sb.from('projects').select('*').order('id'),
    sb.from('equipment').select('*').order('id'),
    sb.from('shifts').select('*').order('id'),
    sb.from('ot_windows').select('*').order('from_day', { ascending: false }),
    sb.from('attendance').select('*').gte('day', lo).lt('day', hi),
    sb.from('stops').select('*').gte('day', lo).lt('day', hi).order('started_at'),
    sb.from('excuses').select('*').gte('day', lo).lt('day', hi),
    sb.from('leaves').select('*').order('from_day', { ascending: false }),
    canMoney() ? sb.from('advances').select('*').order('created_at', { ascending: false }).limit(500) : none,
    sb.from('messages').select('*').order('created_at', { ascending: false }).limit(400),
    sb.from('staff').select('*'),
    sb.from('staff_invites').select('*'),
    canMoney() ? sb.from('payslips').select('*').eq('month', ym) : none,
    canMoney() ? sb.from('payslip_items').select('*').eq('month', ym) : none,
    isOwnerR() ? sb.from('worker_bank').select('*') : none,
    sb.from('code_log').select('*').order('at', { ascending: false }).limit(300),
    sb.from('documents').select('*').order('created_at', { ascending: false }),
    isMgr() ? sb.from('audit').select('*').order('at', { ascending: false }).limit(300) : none,
    sb.from('jobs').select('*').gte('day', lo).lt('day', hi).order('created_at', { ascending: false }),
    sb.from('custody').select('*').order('given_day', { ascending: false }),
    sb.from('fuel').select('*').gte('day', lo).lt('day', hi).order('day', { ascending: false }),
    sb.from('warnings').select('*').order('day', { ascending: false }).limit(1000),
    sb.from('violations').select('*').order('at', { ascending: false }).limit(1000),
    sb.from('accidents').select('*').order('at', { ascending: false }).limit(500),
    sb.rpc('maint_status'),
    sb.from('maint_plans').select('*').order('id'),
    sb.from('maint_log').select('*').order('day', { ascending: false }).limit(1000)
  ]);
  const bad = qs.find(q => q.error); if (bad) toast('خطأ في التحميل: ' + errMsg(bad.error) + (/relation|column|function/i.test(errMsg(bad.error)) ? ' — شغّل ملف التحديث fix2.sql' : ''), true);
  const k = ['st', 'codes', 'projects', 'equipment', 'shifts', 'wins', 'att', 'stops', 'excuses', 'leaves', 'advs', 'msgs', 'staff', 'invites', 'slips', 'items', 'bank', 'log', 'docs', 'audit', 'jobs', 'custody', 'fuel', 'warns', 'viols', 'accs', 'mstat', 'mplans', 'mlog'];
  const D = {}; k.forEach((x, i) => D[x] = qs[i].data || []);
  S.st = D.st && !Array.isArray(D.st) ? D.st : S.st;
  const sc = supScope();
  if (sc) { D.codes = D.codes.filter(c => !c.project_id || sc.includes(c.project_id)); const ok = new Set(D.codes.map(c => c.code)); ['att', 'stops', 'excuses', 'leaves', 'msgs', 'custody', 'warns', 'fuel', 'accs'].forEach(x => D[x] = D[x].filter(r => ok.has(r.code))); D.jobs = D.jobs.filter(j => ok.has(j.code) || ok.has(j.tech_code) || D.codes.some(c => c.is_tech && c.code === j.tech_code)); }
  A.data = D;
}
const D_ = () => A.data;
const cOf = code => D_().codes.find(c => c.code === code) || {};
const cName = code => cOf(code).name || code;
const pName = id => (D_().projects.find(p => p.id === id) || {}).name || '—';
const eqOf = id => D_().equipment.find(e => e.id === id);
const activeCodes = () => D_().codes.filter(c => c.status === 'active');
const attOf = (code, ds) => D_().att.find(a => a.code === code && a.day === ds);
const ctxFor = c => ({ att: D_().att.filter(a => a.code === c.code), stops: D_().stops.filter(s => s.code === c.code), excuses: D_().excuses.filter(e => e.code === c.code), leaves: D_().leaves.filter(l => l.code === c.code), items: D_().items.filter(i => i.code === c.code), advs: D_().advs.filter(a => a.code === c.code), shifts: D_().shifts, wins: D_().wins, slip: D_().slips.find(s => s.code === c.code), warns: (D_().warns || []).filter(w => w.code === c.code) });
const payOf = (c, ym = A.ym) => payCalc(c, ym, ctxFor(c));
const thumb = (p, cls = 'th') => mediaTag(p, cls);

const AIC = {
  today: '<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  alerts: '<path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6m-2 15a2 2 0 0 0 4 0z"/>',
  workers: '<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m-7 9a7 7 0 0 1 14 0zm15-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6m1 2c2.8.5 4 2.9 4 7h-4c0-3-1-5.2-2.6-6.5.8-.3 1.7-.5 2.6-.5"/>',
  trucks: '<path d="M2 6h11v9H2zm11 3h4l4 4v2h-8zM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4m11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4"/>',
  field: '<path d="M12 2 2 21h20zm0 6 1 7h-2zm0 9a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4"/>',
  exc: '<path d="M5 3h10l4 4v14H5zm9 1v4h4M8 12h8v2H8zm0 4h6v2H8z"/>',
  slips: '<path d="M3 6h18v12H3zm9 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 9v6"/>',
  reports: '<path d="M4 20V10h3v10zm6.5 0V4h3v16zM17 20v-7h3v7z"/>',
  archive: '<path d="M3 4h18v4H3zm1 5h16v11H4zm5 3v2h6v-2z"/>',
  msgs: '<path d="M4 4h16v12H8l-4 4z"/>',
  proj: '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7m0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5"/>',
  set: '<path d="m19.4 13 .1-1-.1-1 2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1L15 3h-4l-.3 2.5a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11l-.1 1 .1 1-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.7 1L11 21h4l.3-2.5a7 7 0 0 0 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7"/>',
  audit: '<path d="M12 3a9 9 0 1 0 9 9h-2a7 7 0 1 1-2-5l-2 2h6V3l-2.3 2.3A9 9 0 0 0 12 3m-1 4v6l5 3 1-1.6-4-2.4V7z"/>',
  owner: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5zm-1 14-4-4 1.4-1.4 2.6 2.6 5.6-5.6L18 9z"/>',
  more: '<path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z"/>'
};
// عمال المشروع (غير الفاضية) على نفس نوع الشفت وليسوا عليه
const shiftTargets = (pid, kind, sid) => D_().codes.filter(c => c.status !== 'free' && c.project_id === pid && (c.shift || 'day') === kind && c.shift_id !== sid);
const aic = k => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${AIC[k] || AIC.more}</svg>`;
function aRender(silent) {
  document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar';
  const al = alerts();
  const pendExc = D_().excuses.filter(e => e.decision === 'pending').length;
  const all = [['today', 'الرئيسية'], ['alerts', 'التنبيهات', al.length], ['workers', 'العمال'], ['field', 'الميدان', fieldBadge()], ['trucks', 'المعدات'], ['exc', 'الأعذار', pendExc], ['slips', 'التماشيط'], ['reports', 'التقارير'], ['archive', 'الأرشيف'], ['msgs', 'الرسائل والسلف'], ['proj', 'المشاريع والشفتات'], ['set', 'الإعدادات'], ['audit', 'سجل التعديلات'], ['owner', 'مدد (خاص)']];
  const allow = { owner: all.map(x => x[0]), exec: all.map(x => x[0]).filter(x => x !== 'owner'), supervisor: ['today', 'alerts', 'trucks', 'workers', 'exc', 'field', 'archive', 'reports', 'msgs'], accountant: ['today', 'slips', 'reports', 'exc', 'field', 'archive', 'msgs'] }[role()] || ['today'];
  const tabs = all.filter(x => allow.includes(x[0]));
  if (A.tab !== 'more' && !allow.includes(A.tab)) A.tab = allow[0];
  const primK = (role() === 'accountant' ? ['today', 'slips', 'exc', 'field'] : ['today', 'alerts', 'workers', 'field']).filter(k => allow.includes(k));
  const prim = primK.map(k => tabs.find(x => x[0] === k)), rest = tabs.filter(x => !primK.includes(x[0]));
  const restBadge = rest.reduce((n, x) => n + (x[2] || 0), 0);
  const cur = tabs.find(x => x[0] === A.tab);
  const sub = A.view || A.slip;
  const body = A.view ? aManage(A.view) : A.slip ? aSlip(A.slip) : A.tab === 'more' ? aMore(rest) : ({ today: aToday, alerts: () => aAlerts(al), trucks: aTrucks, workers: aWorkers, exc: aExc, slips: aSlips, reports: () => aReports() + aReportsField(), field: aField, archive: aArchive, msgs: aMsgs, proj: aProj, set: aSet, audit: aAudit, owner: aOwner }[A.tab])();
  const y = window.scrollY;
  const moreOn = A.tab === 'more' || !primK.includes(A.tab);
  app().innerHTML = `<div class="adm">${brandStripe()}
    <header class="ahead">${sub ? `<button class="icb" data-back aria-label="رجوع"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 5 16 12l-7 7-1.4-1.4L13.2 12 7.6 6.4z"/></svg></button>` : ''}
      <div class="brand">${sub ? '' : ICON.logo}<div><b>${esc(sub ? (A.view ? cName(A.view) : 'التمشيط') : A.tab === 'more' ? 'المزيد' : cur ? cur[1] : '')}</b><small>${esc(st().company || 'تحضير')} · ${esc(S.me.name || S.me.email)}</small></div></div>
      <button class="icb" id="rf" aria-label="تحديث"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4a8 8 0 0 1 7.4 5H17v2h6V5h-2v2.3A10 10 0 1 0 22 12h-2a8 8 0 1 1-8-8"/></svg></button></header>
    <main class="abody ${silent ? '' : 'fade'}">${body}</main>
    <nav class="bnav">${prim.map(([k, l, n]) => `<button data-t="${k}" class="${A.tab === k && !sub ? 'on' : ''}">${aic(k)}<span>${l}</span>${n ? `<b class="dot">${n > 99 ? '99+' : n}</b>` : ''}</button>`).join('')}
      <button data-t="more" class="${moreOn && !sub ? 'on' : ''}">${aic('more')}<span>${moreOn && cur && A.tab !== 'more' ? cur[1] : 'المزيد'}</span>${restBadge ? `<b class="dot">${restBadge}</b>` : ''}</button></nav></div>`;
  if (silent) window.scrollTo(0, y);
  $('#rf').onclick = async () => { await aLoad(); aRender(true); toast('تم التحديث'); };
  app().querySelectorAll('[data-back]').forEach(b => b.onclick = () => history.back());
  const lo = $('#lo'); if (lo) lo.onclick = logout;
  app().querySelectorAll('[data-t]').forEach(b => b.onclick = () => { A.tab = b.dataset.t; A.view = null; A.slip = null; aRender(); window.scrollTo(0, 0); });
  app().querySelectorAll('[data-w]').forEach(b => b.onclick = () => { A.view = b.dataset.w; A.slip = null; A.sec = 'data'; aRender(); window.scrollTo(0, 0); });
  app().querySelectorAll('[data-s]').forEach(b => b.onclick = () => { A.slip = b.dataset.s; A.view = null; aRender(); window.scrollTo(0, 0); });
  app().querySelectorAll('img[data-zoom]').forEach(b => b.onclick = () => { const s = sheet(`<img class="zoom" src="${b.src}" alt=""><button class="btn" style="width:100%" data-cancel>إغلاق</button>`, 'rtl'); s.q('button').onclick = s.close; });
  const busy = async (b, f) => { if (b.classList.contains('busy')) return; b.classList.add('busy'); try { await f(); } finally { b.classList.remove('busy'); } };
  app().querySelectorAll('[data-a]').forEach(b => b.onclick = e => busy(b, () => aAct(b.dataset.a, b.dataset, b, e)));
  app().querySelectorAll('form[data-f]').forEach(f => f.onsubmit = e => { e.preventDefault(); const sb2 = f.querySelector('.btn:not([type=button])') || f; busy(sb2, () => aAct(f.dataset.f, f.dataset, f, e)); });
  app().querySelectorAll('[data-ch]').forEach(i => i.onchange = async () => { A[i.dataset.ch] = i.value; if (['ym', 'day', 'wend'].includes(i.dataset.ch)) await aLoad(); aRender(true); });
  signMedia(app());
}
function aMore(rest) {
  return `<div class="tiles">${rest.map(([k, l, n]) => `<button data-t="${k}" class="tile">${aic(k)}<span>${l}</span>${n ? `<b class="dot">${n}</b>` : ''}</button>`).join('')}</div>
    <section class="card me"><div class="sp"><span><b>${esc(S.me.name || '')}</b><small class="mut" dir="ltr"> ${esc(S.me.email || '')}</small><br><span class="tag">${ROLE_AR[role()] || ''}</span></span><button class="ghost red" id="lo">تسجيل خروج</button></div></section>`;
}
function monthSel() {
  const o = []; for (let i = 0; i < 12; i++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); o.push(rYM(d)); }
  return `<select data-ch="ym" class="auto">${o.map(x => `<option ${x === A.ym ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
}
const projSel = (ch = 'proj') => `<select data-ch="${ch}" class="auto"><option value="">كل المشاريع</option>${D_().projects.map(p => `<option value="${p.id}" ${String(A[ch]) === String(p.id) ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`;
const shiftDayOf = (c, sh) => sh.kind === 'night' && rHour() < 12 && A.day === rDate() ? addDays(A.day, -1) : A.day;

/* ---------- اليوم ---------- */
function aToday() {
  const D = D_(), list = activeCodes().filter(c => !A.proj || String(c.project_id) === String(A.proj));
  const cnt = { on: 0, stop: 0, done: 0, abs: 0, leave: 0, none: 0 };
  const cards = list.map(c => {
    const sh = shiftOf(c, D.shifts), ds = shiftDayOf(c, sh), a = attOf(c.code, ds), p = D.projects.find(p => p.id === (a?.project_id || c.project_id));
    const stops = D.stops.filter(s => s.code === c.code && s.day === ds), open = stops.find(s => !s.ended_at), ex = D.excuses.find(e => e.code === c.code && e.day === ds), lv = leaveOn(D.leaves.filter(l => l.code === c.code), ds);
    let stt, k;
    if (lv) { stt = '<span class="tag blue">🌴 إجازة</span>'; k = 'leave'; }
    else if (!a) { if (ex) { stt = `<span class="tag red">${ex.kind === 'sick' ? '🩺 مريض' : '✕ غائب بعذر'}</span>`; k = 'abs'; } else { stt = isFri(ds) ? '<span class="tag">☆ جمعة</span>' : '<span class="tag red">لم يسجل</span>'; k = 'none'; } }
    else if (!a.out_at) { stt = open ? '<span class="tag amber">⏸ متوقف</span>' : '<span class="tag green">● على رأس العمل</span>'; k = open ? 'stop' : 'on'; }
    else { stt = `<span class="tag">أنهى · ${hT(netMs(a, sh, D.stops))}</span>`; k = 'done'; }
    cnt[k]++;
    const far = a && a.in_dist != null && p && a.in_dist > (p.radius_m || 300);
    const lateMin = a?.in_at ? Math.round((new Date(a.in_at) - at(ds, sh.start)) / 6e4) : 0;
    const ended = a && !a.out_at && Date.now() > +shiftEnd(ds, sh) + 2 * H;
    return `<div class="wcard k-${k}">
      <div class="wtop"><div class="ph2">${thumb(a?.in_photo)}${a?.out_photo ? thumb(a.out_photo) : ''}</div>
        <div class="grow"><button class="lnk" data-w="${c.code}">${esc(c.name || c.code)}</button>
          <small class="mut">${esc(a?.equipment_id || c.equipment_id || 'بدون معدة')} · ${esc(p?.name || '—')} · ${esc(sh.name)} ${fTT(sh.start)}</small>
          <small>${a?.in_at ? 'بداية ' + fT(a.in_at) : ''}${lateMin > st().late_grace ? ` <span class="red">(تأخر ${lateMin} د)</span>` : ''}${a?.out_at ? ' · نهاية ' + fT(a.out_at) : ''}</small>
          ${a?.meter_in != null ? `<small>🔢 عداد ${a.meter_in}${a.meter_out != null ? ' → ' + a.meter_out + ` (${r2(a.meter_out - a.meter_in)})` : ''}</small>` : ''}
          ${a ? `<small>${a.in_dist != null ? `📍 <span class="${far ? 'red b' : ''}">${a.in_dist} م${far ? ' — خارج نطاق المشروع' : ''}</span>` : '<span class="red">📍 بدون موقع</span>'}</small>` : ''}
        </div><div class="end">${stt}</div></div>
      ${stops.map(s => `<div class="sline">⛔ ${esc(L.ar.r[s.reason] || s.reason)} ${fT(s.started_at)}–${s.ended_at ? fT(s.ended_at) : '…'} ${s.note ? '· ' + esc(s.note) : ''} ${s.media_path ? thumb(s.media_path, 'th sm') : ''} ${s.voice_path ? `<audio controls preload="none" data-path="${esc(s.voice_path)}"></audio>` : ''}</div>`).join('')}
      ${ex ? `<div class="sline">📝 ${esc(ex.text || '')} ${ex.voice_path ? `<audio controls preload="none" data-path="${esc(ex.voice_path)}"></audio>` : ''} ${excTag(ex)}</div>` : ''}
      ${a?.ot_claim ? `<div class="sline">🌙 العامل سجل أوفر تايم ${a.ot_status === 'approved' ? '<span class="tag green">معتمد</span>' : a.ot_status === 'rejected' ? '<span class="tag red">مرفوض</span>' : otWindowFor(D.wins, a.project_id, ds) ? '<span class="tag green">ضمن الأوفر تايم المعتمد</span>' : isMgr() ? `<button class="btn green xs" data-a="ot" data-id="${a.id}" data-v="approved">اعتماد</button> <button class="btn red xs" data-a="ot" data-id="${a.id}" data-v="rejected">رفض</button>` : '<span class="tag amber">بانتظار الاعتماد</span>'}</div>` : ''}
      <div class="acts">
        ${a?.in_photo && a.photo_ok == null ? `<button class="ghost xs" data-a="photo" data-id="${a.id}" data-v="1">✓ الصورة مطابقة</button><button class="ghost xs red" data-a="photo" data-id="${a.id}" data-v="0">✗ غير مطابقة</button>` : a?.photo_ok === false ? '<span class="tag red">صورة مرفوضة</span>' : ''}
        ${ended ? `<button class="ghost xs" data-a="closeShift" data-id="${a.id}" data-c="${c.code}" data-d="${ds}">⏹ إغلاق حسب الجدول</button>` : ''}
        ${!a && !lv && ds === rDate() ? (c.late_ok_day === ds ? '<span class="tag green">مسموح له بالتأخير اليوم</span>' : `<button class="ghost xs" data-a="lateOk" data-c="${c.code}">⏰ السماح بالتسجيل المتأخر اليوم</button>`) : ''}
      </div></div>`;
  }).join('');
  return `<div class="sp"><h2>الحضور</h2><div class="hr"><input type="date" data-ch="day" value="${A.day}" class="auto">${projSel()}</div></div>
    <div class="kpis k6"><div><small>على رأس العمل</small><b class="green">${cnt.on}</b></div><div><small>متوقف</small><b class="amber">${cnt.stop}</b></div><div><small>أنهى</small><b>${cnt.done}</b></div><div><small>غائب</small><b class="red">${cnt.abs}</b></div><div><small>إجازة</small><b>${cnt.leave}</b></div><div><small>لم يسجل</small><b class="red">${cnt.none}</b></div></div>
    ${cards || '<p class="mut">لا يوجد عمال. عيّن رموزاً من تبويب «العمال».</p>'}`;
}
const excTag = e => e.decision === 'pending' ? '<span class="tag amber">عذر بانتظار القرار</span>' : e.decision === 'reject' ? '<span class="tag red">العذر مرفوض</span>' : `<span class="tag green">احتُسب ${{ full: 'يوم كامل', p75: '75%', half: 'نصف يوم', custom: money(e.amount) }[e.decision] || ''}</span>`;

/* ---------- التنبيهات ---------- */
function alerts() {
  const D = D_(), out = []; if (!D) return out;
  const ds = rDate(), s = st();
  activeCodes().forEach(c => {
    const sh = shiftOf(c, D.shifts), sday = sh.kind === 'night' && rHour() < 12 ? addDays(ds, -1) : ds, a = attOf(c.code, sday);
    const lv = leaveOn(D.leaves.filter(l => l.code === c.code), sday);
    if (!lv && !a && !isFri(sday) && Date.now() > +at(sday, sh.start) + s.late_grace * 6e4 && !D.excuses.some(e => e.code === c.code && e.day === sday)) out.push(['late', `${c.name} لم يسجل بداية الدوام (متأخر أكثر من ${s.late_grace} دقيقة)`, c.code]);
    D.att.filter(x => x.code === c.code && x.day >= addDays(rDate(), -2) && /خارج وقت التسجيل/.test(x.note || '')).forEach(x => out.push(['late', `${c.name}: ${x.note} (${x.day})`, c.code]));
    D.att.filter(x => x.code === c.code && x.in_at && !x.out_at && Date.now() > +shiftEnd(x.day, shiftOf(c, D.shifts)) + 2 * H).forEach(x => out.push(['forgot', `${c.name}: دوام منسي يوم ${x.day} (لم يسجل النهاية)`, c.code]));
    const p = D.projects.find(p => p.id === a?.project_id);
    if (a && a.in_dist != null && p && a.in_dist > (p.radius_m || 300)) out.push(['far', `${c.name} سجل خارج نطاق المشروع (${a.in_dist} م)`, c.code]);
    [['iqama_exp', 'الإقامة'], ['license_exp', 'الرخصة']].forEach(([k, l]) => { if (c[k] && daysTo(c[k]) <= 30) out.push(['doc', `${l} — ${c.name}: ${daysTo(c[k]) < 0 ? 'منتهية' : 'تنتهي خلال ' + daysTo(c[k]) + ' يوم'}`, c.code]); });
    if (c.sponsored && c.start_date) { const yrs = Math.floor(daysTo(c.start_date) / -365); if (yrs >= 1 && !D.leaves.some(l => l.code === c.code && l.kind === 'annual' && l.from_day >= addDays(c.start_date, yrs * 365 - 30))) { const due = addDays(c.start_date, yrs * 365); if (daysTo(due) <= 0 && daysTo(due) > -60) out.push(['leave', `${c.name}: استحق إجازة سنوية (${due})`, c.code]); } }
  });
  D.equipment.forEach(e => [['istimara_exp', 'الاستمارة'], ['insurance_exp', 'التأمين'], ['inspection_exp', 'الفحص الدوري'], ['opcard_exp', 'كرت التشغيل']].forEach(([k, l]) => { if (e[k] && daysTo(e[k]) <= 30) out.push(['doc', `${l} — ${e.id}: ${daysTo(e[k]) < 0 ? 'منتهي' : 'ينتهي خلال ' + daysTo(e[k]) + ' يوم'}`]); }));
  D.excuses.filter(e => e.decision === 'pending').forEach(e => out.push(['exc', `عذر ${cName(e.code)} يوم ${e.day} بانتظار القرار`, e.code]));
  D.excuses.filter(e => e.kind === 'sick' && !e.report_path).forEach(e => out.push(['med', `${cName(e.code)}: تقرير طبي ناقص (${e.day})`, e.code]));
  D.att.filter(a => a.ot_claim && !a.ot_status && !otWindowFor(D.wins, a.project_id, a.day)).forEach(a => out.push(['ot', `${cName(a.code)}: أوفر تايم بدون اعتماد (${a.day})`, a.code]));
  // اختلاف العداد: بداية اليوم أقل من نهاية آخر دوام على نفس المعدة
  const byEq = {}; D.att.filter(a => a.equipment_id && a.meter_in != null).sort((a, b) => a.in_at < b.in_at ? -1 : 1).forEach(a => { const prev = byEq[a.equipment_id]; if (prev && prev.meter_out != null && Math.abs(a.meter_in - prev.meter_out) > 1) out.push(['meter', `عداد ${a.equipment_id}: بداية ${cName(a.code)} (${a.meter_in}) لا تطابق نهاية ${cName(prev.code)} (${prev.meter_out}) — ${a.day}`, a.code]); byEq[a.equipment_id] = a; });
  D.stops.filter(s => ['brk', 'flat'].includes(s.reason) && s.day >= addDays(ds, -2)).forEach(s => out.push(['brk', `بلاغ ${L.ar.r[s.reason]}: ${cName(s.code)} — ${s.day} ${fT(s.started_at)}`, s.code]));
  D.att.filter(a => a.checklist && Object.values(a.checklist).includes('bad') && a.day >= addDays(ds, -1)).forEach(a => out.push(['brk', `فحص المعدة ${a.equipment_id || ''} (${cName(a.code)}): ${Object.entries(a.checklist).filter(x => x[1] === 'bad').map(x => L.ar.ci[x[0]] || x[0]).join('، ')}`, a.code]));
  D.leaves.filter(l => l.status === 'requested').forEach(l => out.push(['leave', `${cName(l.code)} طلب إجازة سنوية من ${l.from_day}`, l.code]));
  if (canMoney()) { const pa = D.advs.filter(a => a.status === 'requested').length; if (pa) out.push(['adv', `${pa} طلب سلفة بانتظار الموافقة`]); }
  alertsField(out);
  const um = D.msgs.filter(m => !m.from_staff && !m.read_at).length; if (um) out.push(['msg', `${um} رسالة جديدة من العمال`]);
  return out;
}
function aAlerts(al) {
  const ic = { job: '🔧', acc: '🚨', viol: '🚦', oil: '🛢', late: '⏰', forgot: '⏳', far: '📍', doc: '📄', exc: '📝', med: '🩺', ot: '🌙', meter: '🔢', brk: '🔧', leave: '🌴', adv: '💵', msg: '💬' };
  const ttl = { job: 'طلبات البنشري', acc: 'حوادث', viol: 'مخالفات', oil: 'صيانة', late: 'التأخير', forgot: 'دوام منسي', far: 'خارج النطاق', doc: 'وثائق', exc: 'أعذار', med: 'تقارير طبية', ot: 'أوفر تايم', meter: 'العداد', brk: 'أعطال', leave: 'إجازات', adv: 'سلف', msg: 'رسائل' };
  const g = {}; al.forEach(x => (g[x[0]] = g[x[0]] || []).push(x));
  return `<h2>التنبيهات</h2>${isStaffW() ? orphBox() : ''}${Object.keys(g).map(k => `<section class="card"><h3>${ic[k]} ${ttl[k]} (${g[k].length})</h3>${g[k].map(([, m, c]) => `<div class="li"><span>${esc(m)}</span>${c ? `<button class="ghost xs" data-w="${c}">فتح</button>` : ''}</div>`).join('')}</section>`).join('') || '<p class="mut">لا توجد تنبيهات 👍</p>'}`;
}

/* ---------- المعدات (شاغر / ممتلئ) ---------- */
function eqDrivers(id) { const cs = activeCodes().filter(c => c.equipment_id === id); return { day: cs.find(c => c.shift !== 'night'), night: cs.find(c => c.shift === 'night') }; }
function aTrucks() {
  const tseg = `<div class="seg wide"><button data-a="tsec" data-v="drivers" class="${A.tsec !== 'maint' ? 'on' : ''}">🚚 السائقين</button><button data-a="tsec" data-v="maint" class="${A.tsec === 'maint' ? 'on' : ''}">🛠 الصيانة${maintBadge() ? ` <b class="dot">${maintBadge()}</b>` : ''}</button></div>`;
  if (A.tsec === 'maint') return '<h2>المعدات</h2>' + tseg + aMaint();
  const D = D_(); let full = 0, half = 0, empty = 0;
  const cards = D.equipment.map(e => {
    const d = eqDrivers(e.id), n = (d.day ? 1 : 0) + (d.night ? 1 : 0); n === 2 ? full++ : n === 1 ? half++ : empty++;
    const slot = (w, l) => w ? `<div class="slot">${l}: <button class="lnk" data-w="${w.code}">${esc(w.name)}</button> <small class="mut">${esc(pName(w.project_id))}</small></div>` : `<div class="slot free">${l}: <b>شاغر</b></div>`;
    return `<div class="truck ${e.status === 'broken' ? 'broken' : n === 0 ? 'empty' : n === 2 ? 'full' : ''}">
      <div class="sp"><b dir="ltr">${ICON.truck} ${esc(e.id)}</b>${e.status === 'broken' ? '<span class="tag red">معطلة</span>' : n === 2 ? '<span class="tag">ممتلئ</span>' : n === 0 ? '<span class="tag green">شاغرة</span>' : '<span class="tag amber">فيها شفت شاغر</span>'}</div>
      <small class="mut">${esc(e.kind || '')} ${e.plate ? '· لوحة ' + esc(e.plate) : ''} · ${esc(pName(e.project_id))}</small>
      ${slot(d.day, '☀ نهار')}${slot(d.night, '🌙 ليل')}
      ${e.broken_note ? `<small class="red">${esc(e.broken_note)}</small>` : ''}${truckField(e)}
      <div class="acts"><button class="ghost xs" data-a="eqEdit" data-id="${esc(e.id)}">تعديل</button><button class="ghost xs ${e.status === 'broken' ? '' : 'red'}" data-a="eqBroken" data-id="${esc(e.id)}">${e.status === 'broken' ? '✓ تم الإصلاح' : '🔧 تعليم كمعطلة'}</button></div></div>`;
  }).join('');
  return `<h2>المعدات</h2>${tseg}<div class="kpis"><div><small>ممتلئ (نهار + ليل)</small><b>${full}</b></div><div><small>فيها شفت شاغر</small><b class="green">${half}</b></div><div><small>شاغرة تماماً</small><b class="amber">${empty}</b></div></div>
    <p class="mut sm">كل معدة لها سائق نهار وسائق ليل كحد أقصى. التعيين من صفحة العامل ← «التعيين».</p>
    <div class="trucks">${cards || '<p class="mut">أضف المعدات</p>'}</div>
    <form data-f="eqAdd" class="card send wrap"><input name="eid" placeholder="رقم المعدة" required><input name="pl" placeholder="رقم اللوحة"><input name="k" placeholder="النوع (قلاب…)"><button class="btn">إضافة معدة</button></form>`;
}

/* ---------- العمال ---------- */
function aWorkers() {
  const D = D_(), f = A.filter, n = s => D.codes.filter(c => c.status === s).length;
  const list = D.codes.filter(c => f === 'all' || c.status === f).filter(c => !A.proj || String(c.project_id) === String(A.proj));
  const stl = { active: 'مفعّل', free: 'متاح', locked: 'موقوف', cancelled: 'ملغى' };
  return `<div class="sp"><h2>العمال والأكواد</h2>${projSel()}</div>
    <div class="seg wide">${[['active', 'مفعّل ' + n('active')], ['free', 'أكواد متاحة ' + n('free')], ['locked', 'موقوف ' + n('locked')], ['cancelled', 'ملغى ' + n('cancelled')], ['all', 'الكل']].map(([k, l]) => `<button data-a="filter" data-v="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="codes">${list.map(c => { const sh = shiftOf(c, D.shifts), lv = leaveOn(D.leaves.filter(l => l.code === c.code), rDate()); return `<button class="code s-${c.status}" data-w="${c.code}"><b>${esc(c.name || 'غير معيّن')}</b><small dir="ltr">#${c.code}${c.login && c.login !== c.code ? ' · دخول ' + c.login : ''}</small><small>${stl[c.status]}${lv ? ' · 🌴 إجازة' : ''}${c.status === 'active' ? (c.user_id ? ' · مربوط بجوال' : ' · لم يدخل بعد') : ''}</small>${c.status !== 'free' ? `<small class="mut">${esc(pName(c.project_id))} · ${esc(sh.name)} · ${esc(c.equipment_id || 'بدون معدة')}</small>` : ''}</button>`; }).join('') || '<p class="mut">لا يوجد</p>'}</div>
    ${isMgr() ? '<button class="ghost" data-a="addCodes">إنشاء 10 أكواد إضافية</button>' : ''}
    ${isMgr() ? `<section class="card"><h3>نقل مجموعة عمال لمشروع آخر</h3><form data-f="bulkMove" class="send wrap"><select name="from"><option value="">من مشروع…</option>${D.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><select name="to"><option value="">إلى مشروع…</option>${D.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><button class="btn">نقل الكل</button></form></section>` : ''}`;
}

function aManage(code) {
  const D = D_(), c = D.codes.find(x => x.code === code); if (!c) { A.view = null; return aToday(); }
  const secs = [['data', 'البيانات والوثائق'], ['assign', 'المشروع والمعدة'], ['leaves', 'الإجازات'], ['code', 'الكود والجهاز'], ['month', 'دوام الشهر'], ['file', 'الملف الكامل'], ['field', 'العهد والإنذارات'], ['stop', 'الإيقاف / العودة']];
  const docs = D.docs.filter(d => d.code === code);
  const firstPh = D.att.filter(a => a.code === code && a.in_photo).sort((a, b) => a.day < b.day ? -1 : 1)[0];
  let body = '';
  const ro = isMgr() || role() === 'supervisor' ? '' : 'disabled';
  if (A.sec === 'data') {
    const v = k => esc(c[k] ?? '');
    body = `<form id="cf2" class="card frm">
      <label>الاسم<input name="name" value="${v('name')}" ${ro}></label><label>الاسم بالإنجليزي<input name="name_en" value="${v('name_en')}" dir="ltr" ${ro}></label>
      <label>رقم الهوية/الإقامة<input name="iqama_no" value="${v('iqama_no')}" dir="ltr" inputmode="numeric" ${ro}></label><label>الجوال<input name="phone" value="${v('phone')}" dir="ltr" ${ro}></label>
      <label>الجنسية<input name="nationality" value="${v('nationality')}" ${ro}></label><label>المهنة<input name="profession" value="${v('profession')}" ${ro}></label>
      <label>انتهاء الإقامة<input name="iqama_exp" type="date" value="${v('iqama_exp')}" ${ro}></label><label>انتهاء الرخصة<input name="license_exp" type="date" value="${v('license_exp')}" ${ro}></label>
      <label>لغة التطبيق<select name="lang" ${ro}>${[['ar', 'عربي'], ['en', 'English'], ['ur', 'اردو'], ['ps', 'پښتو']].map(([k, l]) => `<option value="${k}" ${c.lang === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>الكفالة<select name="sponsored" ${ro}><option value="true" ${c.sponsored ? 'selected' : ''}>على الكفالة</option><option value="false" ${!c.sponsored ? 'selected' : ''}>خارج الكفالة</option></select></label>
      ${canMoney() ? `<label>الراتب الشهري<input name="salary" type="number" value="${v('salary')}" dir="ltr" ${isMgr() ? '' : 'disabled'}></label>` : ''}
      <label>البنشري (يستقبل طلبات الصيانة)<select name="is_tech" ${ro}><option value="false">لا</option><option value="true" ${c.is_tech ? 'selected' : ''}>نعم — بنشري</option></select></label>
      <label>أول يوم عمل فعلي<input name="start_date" type="date" value="${v('start_date')}" ${isMgr() ? '' : 'disabled'}></label>
      ${ro ? '' : '<button type="button" class="btn" data-a="saveData" data-c="' + code + '">حفظ البيانات</button>'}</form>
      <section class="card"><div class="sp"><h3>أرشيف الوثائق</h3>${ro ? '' : `<button class="ghost xs" data-a="docAdd" data-c="${code}">+ إضافة وثيقة</button>`}</div>
      <div class="docs">${docs.map(d => `<div class="docc">${thumb(d.path, 'docimg')}<small>${{ iqama: 'إقامة', license: 'رخصة', medical: 'تقرير طبي', other: 'أخرى' }[d.kind]}${d.expiry ? ' · ينتهي ' + d.expiry : ''}<br>${rDate(d.created_at)}</small></div>`).join('') || '<p class="mut">لا توجد وثائق</p>'}</div></section>`;
  } else if (A.sec === 'assign') {
    const sh = shiftOf(c, D.shifts), pShifts = D.shifts.filter(s => s.project_id === c.project_id && s.active);
    body = `<section class="card frm" id="asg">
      <label>المشروع<select id="ap"><option value="">—</option>${D.projects.map(p => `<option value="${p.id}" ${c.project_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label>الشفت<select id="as">${pShifts.map(s => `<option value="${s.id}" ${c.shift_id === s.id ? 'selected' : ''}>${esc(s.name)} (${t5(s.start_t)}–${t5(s.end_t)})</option>`).join('')}<option value="d:day" ${!c.shift_id && c.shift !== 'night' ? 'selected' : ''}>نهاري (الافتراضي)</option><option value="d:night" ${!c.shift_id && c.shift === 'night' ? 'selected' : ''}>ليلي (الافتراضي)</option></select></label>
      <label>المعدة<select id="ae"><option value="">بدون معدة</option>${D.equipment.map(e => { const d = eqDrivers(e.id); return `<option value="${esc(e.id)}" ${c.equipment_id === e.id ? 'selected' : ''}>${esc(e.id)}${e.plate ? ' · ' + esc(e.plate) : ''} — نهار: ${d.day ? esc(d.day.name) : 'شاغر'} / ليل: ${d.night ? esc(d.night.name) : 'شاغر'}${e.status === 'broken' ? ' (معطلة)' : ''}</option>`; }).join('')}</select></label>
      <button class="btn" data-a="saveAssign" data-c="${code}">حفظ التعيين</button>
      <p class="hint">الشفت الحالي: ${esc(sh.name)} من ${fTT(sh.start)} إلى ${fTT(sh.end)} · آخر وقت للتسجيل ${fTT(sh.last_in)}${sh.bf ? ` · استراحة ${fTT(sh.bf)}–${fTT(sh.bt)}` : ''}</p></section>
      <section class="card"><h3>تحويل لمعدة أخرى اليوم فقط</h3><p class="mut sm">مثلاً معدته معطلة ويسوق معدة سائق مريض. الساعات تُسجل على المعدة اللي اشتغل عليها.</p>
      ${c.temp_day === rDate() ? `<p class="tag green">محوّل اليوم إلى ${esc(c.temp_equipment)}</p>` : ''}
      <div class="send"><select id="te">${D.equipment.map(e => `<option ${c.temp_equipment === e.id ? 'selected' : ''}>${esc(e.id)}</option>`).join('')}</select><button class="btn" data-a="tempEq" data-c="${code}">تحويل اليوم</button>${c.temp_day === rDate() ? `<button class="ghost" data-a="tempEqOff" data-c="${code}">إلغاء</button>` : ''}</div>
      <div class="send"><button class="ghost" data-a="lateOk" data-c="${code}">⏰ السماح بالتسجيل المتأخر اليوم</button>${c.late_ok_day === rDate() ? '<span class="tag green">مسموح اليوم</span>' : ''}</div></section>`;
  } else if (A.sec === 'leaves') {
    const lv = D.leaves.filter(l => l.code === code);
    const ann = c.start_date ? addDays(c.start_date, 365 * Math.max(1, Math.ceil(-daysTo(c.start_date) / 365))) : null;
    body = `<section class="card">${c.sponsored && ann ? `<p class="hint">🌴 موعد استحقاق الإجازة السنوية القادمة: <b>${ann}</b> (شهر بعد كل سنة من بداية العمل ${c.start_date})</p>` : ''}
      ${lv.map(l => `<div class="li"><span>${{ annual: 'سنوية', paid: 'مدفوعة', unpaid: 'بدون راتب' }[l.kind]} · ${l.from_day} → ${l.to_day || 'مفتوحة'} ${l.prev_equipment ? '· كانت معدته ' + esc(l.prev_equipment) : ''} ${l.note ? '· ' + esc(l.note) : ''}</span>
        <span>${{ requested: '<span class="tag amber">طلب</span>', approved: '<span class="tag green">معتمدة</span>', rejected: '<span class="tag red">مرفوضة</span>', ended: '<span class="tag">انتهت</span>' }[l.status]}
        ${l.status === 'requested' ? `<button class="btn green xs" data-a="leaveSt" data-id="${l.id}" data-v="approved">اعتماد</button><button class="btn red xs" data-a="leaveSt" data-id="${l.id}" data-v="rejected">رفض</button>` : ''}
        ${l.status === 'approved' ? `<button class="ghost xs" data-a="leaveEnd" data-id="${l.id}" data-c="${code}">انتهت (رجع)</button>` : ''}</span></div>`).join('') || '<p class="mut">لا توجد إجازات</p>'}</section>
      <form data-f="leaveAdd" data-c="${code}" class="card frm"><h3>إضافة إجازة</h3>
        <label>النوع<select name="k"><option value="annual">سنوية (مدفوعة)</option><option value="paid">مدفوعة</option><option value="unpaid">بدون راتب</option></select></label>
        <label>من<input type="date" name="f" required value="${rDate()}"></label><label>إلى<input type="date" name="t"></label><label>ملاحظة<input name="n"></label>
        <button class="btn">حفظ الإجازة</button><p class="hint">الإجازة لا تُحسب غياباً ولا تنقص التقييم. الإجازة السنوية تخلّي المعدة شاغرة.</p></form>`;
  } else if (A.sec === 'code') {
    body = `<section class="card center"><small class="mut">كود الدخول (يُرسل للعامل)</small><div class="bigcode" dir="ltr">${esc(c.login || c.code)}</div>
      <small class="mut">رقم الأرشيف الدائم: ${c.code} · ${c.user_id ? '📱 مربوط بجوال' : 'لم يدخل من أي جوال'}</small>
      ${c.status === 'active' ? `<button class="btn green" data-a="share" data-c="${code}">📤 إرسال الكود للعامل (واتساب)</button>` : ''}</section>
      ${isMgr() ? `<section class="card"><h3>التحكم</h3><div class="acts">
        ${c.status === 'free' ? `<button class="btn" data-a="status" data-c="${code}" data-v="active">تفعيل الكود</button>` : ''}
        ${c.status === 'active' ? `<button class="btn amber" data-a="status" data-c="${code}" data-v="locked">🔒 قفل مؤقت</button>` : ''}
        ${c.status === 'locked' ? `<button class="btn green" data-a="status" data-c="${code}" data-v="active">🔓 فتح</button>` : ''}
        ${c.status !== 'cancelled' && c.status !== 'free' ? `<button class="btn dark" data-a="newLogin" data-c="${code}">🔄 كود جديد / فك ربط الجوال</button>` : ''}
        ${c.status !== 'cancelled' ? `<button class="btn red" data-a="cancelCode" data-c="${code}">✕ إلغاء نهائي</button>` : '<span class="tag red">ملغى نهائياً</span>'}
      </div><p class="hint">«كود جديد» يوقف الكود القديم فوراً ويفك ربط الجوال القديم (إذا غيّر العامل جواله). البيانات والأرشيف تبقى كما هي.</p></section>` : ''}
      <section class="card"><h3>سجل الكود</h3>${D.log.filter(l => l.code === code).map(l => `<div class="li sm"><span>${esc({ 'free→active': 'تفعيل', 'active→locked': 'قفل', 'locked→active': 'فتح', login_linked: 'ربط جوال', rename: 'تغيير اسم', new_login: 'كود جديد', 'active→cancelled': 'إلغاء نهائي', 'locked→cancelled': 'إلغاء نهائي' }[l.action] || l.action)} ${esc(l.detail || '')}</span><small class="mut">${rDate(l.at)} ${fT(l.at)}</small></div>`).join('') || '—'}</section>`;
  } else if (A.sec === 'month') {
    const p = payOf(c), money_ = canMoney();
    body = `<div class="sp"><h3>دوام الشهر</h3>${monthSel()}</div>
      <div class="kpis"><div><small>أيام العمل</small><b>${p.present}</b></div><div><small>الساعات</small><b>${Math.round(hNum(p.ms))}</b></div><div><small>التقييم</small><b>${p.grade}</b><i>${p.pct}%</i></div></div>
      ${money_ ? `<button class="btn" data-s="${code}">فتح التمشيط</button>` : ''}
      <section class="card">${dayTable(c, p, money_)}</section>`;
  } else if (A.sec === 'file') { body = aWorkerFile(c);
  } else if (A.sec === 'field') { body = aWorkerField(c);
  } else if (A.sec === 'stop') {
    body = isMgr() ? `<section class="card">${c.stop_date ? `<p>موقوف عن العمل من <b>${c.stop_date}</b> — ${esc(c.stop_reason || '')}</p>
      <form data-f="reinstate" data-c="${code}" class="send wrap"><label>تاريخ المباشرة الجديدة<input type="date" name="d" value="${rDate()}" required></label><button class="btn green">إعادة للعمل</button></form>`
      : `<form data-f="stopWork" data-c="${code}" class="frm"><label>آخر يوم عمل<input type="date" name="d" value="${rDate()}" required></label><label>السبب<input name="r" required></label><button class="btn red">إيقاف عن العمل</button></form><p class="hint">الإيقاف يقفل الكود ويخلي المعدة شاغرة، والأرشيف يبقى.</p>`}</section>` : '<p class="mut">للرئيس والمدير التنفيذي فقط</p>';
  }
  return `<button class="ghost sm" data-a="back">→ رجوع</button>
    <section class="card prof">${thumb(firstPh?.in_photo, 'av')}<div><h2>${esc(c.name || 'غير معيّن')}</h2><small class="mut" dir="ltr">#${c.code}</small>
      <small class="mut">${esc(c.equipment_id || 'بدون معدة')} · ${esc(pName(c.project_id))} · ${esc(shiftOf(c, D.shifts).name)} · ${c.sponsored ? 'على الكفالة' : 'خارج الكفالة'}${c.start_date ? ' · بدأ ' + c.start_date : ''}</small></div></section>
    <div class="seg wide">${secs.map(([k, l]) => `<button data-a="sec" data-v="${k}" class="${A.sec === k ? 'on' : ''}">${l}</button>`).join('')}</div>${body}`;
}
function dayTable(c, p, showMoney) {
  const D = D_();
  return `<div class="tsw"><table class="tbl"><tr><th>التاريخ</th><th>اليوم</th><th>الدوام</th><th>المعدة</th><th>الساعات</th><th>أوفر تايم</th>${showMoney ? '<th>المستحق</th>' : ''}<th>العذر</th><th></th></tr>
    ${p.days.filter(d => d.kind !== 'na' || d.a).map(d => `<tr class="k-${d.kind}"><td>${d.icon} ${d.ds.slice(5)}</td><td>${new Date(d.ds + 'T12:00:00Z').toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'short' })}</td>
      <td>${d.a?.in_at ? fT(d.a.in_at) + '–' + (d.a.out_at ? fT(d.a.out_at) : '…') : d.lv ? 'إجازة' : ''}${d.late ? ` <small class="red">تأخر ${d.late}د</small>` : ''}</td><td>${esc(d.a?.equipment_id || '')}</td>
      <td>${d.h ? hNum(d.h) : ''}</td><td>${d.ot ? hNum(d.ot) + (d.otOk === false ? ' ⏳' : '') : d.otUnclaimed ? `<small class="mut">${hNum(d.otUnclaimed)} غير مسجل</small>` : ''}</td>
      ${showMoney ? `<td>${d.kind === 'na' || d.kind === 'pre' || d.kind === 'today' ? '' : money(d.amt + d.otAmt)}</td>` : ''}
      <td>${d.e ? excTag(d.e) : ''}</td><td>${role() !== 'accountant' ? `<button class="ghost xs" data-a="editDay" data-c="${c.code}" data-d="${d.ds}">تعديل</button>` : ''}</td></tr>`).join('')}</table></div>`;
}

/* ---------- الأعذار ---------- */
function aExc() {
  const D = D_(), f = A.excF;
  const list = D.excuses.filter(e => f === 'all' || (f === 'pending' ? e.decision === 'pending' : e.decision !== 'pending')).sort((a, b) => a.day < b.day ? 1 : -1);
  const card = e => {
    const c = cOf(e.code), p = payCalc(c, e.day.slice(0, 7), ctxFor(c)), d = p.days.find(x => x.ds === e.day) || {};
    const reg = Math.min(d.h || 0, st().std_hours * H), hours = hNum(reg), rejAmt = e.kind === 'short' ? r2(hours * p.hourly) : 0;
    const opts = [['full', 'يوم كامل', p.daily], ['p75', '75%', r2(p.daily * .75)], ['half', 'نصف يوم', r2(p.daily / 2)]];
    return `<div class="card sm"><div class="sp"><b><button class="lnk" data-w="${e.code}">${esc(c.name)}</button> — ${e.day}</b>${excTag(e)}</div>
      <small class="mut">${{ short: `يوم ناقص: ${hT(d.h || 0)} من ${st().std_hours} ساعات`, absent: 'غياب', sick: '🩺 مرض' }[e.kind]}</small>
      ${e.text ? `<p class="bigtext2">${esc(e.text)}</p>` : ''}${e.voice_path ? `<audio controls preload="none" data-path="${esc(e.voice_path)}"></audio>` : ''}
      ${e.kind === 'sick' ? (e.report_path ? `<div>التقرير الطبي: ${thumb(e.report_path)}</div>` : '<p class="red">🩺 التقرير الطبي لم يُرفق بعد</p>') : ''}
      ${e.note ? `<p class="note">ملاحظة القرار: ${esc(e.note)}</p>` : ''}${e.proof_path ? thumb(e.proof_path) : ''}
      ${isMgr() ? (e.decision === 'pending' ? `<div class="dec"><input id="en${e.id}" placeholder="ملاحظة (اختياري)">
        <div class="decb">${opts.map(([k, l, v]) => `<button class="btn green xs" data-a="decide" data-id="${e.id}" data-v="${k}">${l}<br><b>${money(v)}</b></button>`).join('')}
        <button class="btn xs" data-a="decide" data-id="${e.id}" data-v="custom">مبلغ آخر</button><button class="btn red xs" data-a="decide" data-id="${e.id}" data-v="reject">رفض<br><b>${money(rejAmt)}</b></button></div>
        <button class="ghost xs" data-a="excProof" data-id="${e.id}">📎 صورة إثبات (اختياري)</button></div>` : `<button class="ghost xs" data-a="undecide" data-id="${e.id}">إلغاء القرار</button>`) : '<p class="mut sm">للاطلاع فقط — القرار للرئيس والمدير التنفيذي</p>'}</div>`;
  };
  return `<h2>الأعذار</h2><div class="seg wide">${[['pending', 'بانتظار القرار'], ['done', 'تم القرار'], ['all', 'الكل']].map(([k, l]) => `<button data-a="excF" data-v="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <p class="mut sm">كل زر مكتوب عليه المبلغ اللي ينحسب للعامل عن هذا اليوم. «رفض» يبقيه على ساعاته الفعلية.</p>${list.map(card).join('') || '<p class="mut">لا يوجد</p>'}`;
}

/* ---------- التماشيط ---------- */
function aSlips() {
  const D = D_(), f = A.slipFilter;
  const rows = D.codes.filter(c => c.status !== 'free' && c.start_date && c.start_date <= A.ym + '-31').map(c => ({ c, p: payOf(c), s: D.slips.find(x => x.code === c.code) }));
  const list = rows.filter(r => f === 'all' || (f === 'approved' ? r.s?.status === 'approved' : r.s?.status !== 'approved'));
  const total = list.reduce((n, r) => n + r.p.final, 0);
  return `<div class="sp"><h2>التماشيط</h2>${monthSel()}</div>
    ${A.ym === rYM() ? '<div class="bar warn">الشهر لم يكتمل بعد — الأرقام حتى اليوم.</div>' : ''}
    <div class="seg wide">${[['all', 'الكل'], ['draft', 'غير معتمد'], ['approved', 'معتمد']].map(([k, l]) => `<button data-a="slipF" data-v="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="kpis"><div><small>عدد العمال</small><b>${list.length}</b></div><div><small>مجموع المبالغ النهائية</small><b>${money(total)}</b></div><div><small>معتمد</small><b>${rows.filter(r => r.s?.status === 'approved').length}/${rows.length}</b></div></div>
    <div class="codes">${list.map(({ c, p, s }) => `<button class="code ${s?.status === 'approved' ? 's-active' : ''}" data-s="${c.code}"><b>${esc(c.name)}</b><small>${p.present} يوم · ${Math.round(hNum(p.ms))} ساعة · ${p.grade}</small><small>النظام: ${money(p.system)}</small><small><b>النهائي: ${money(p.final)}</b> ${s?.status === 'approved' ? '✅ معتمد' : '⏳ غير معتمد'}</small></button>`).join('') || '<p class="mut">لا يوجد</p>'}</div>
    <button class="btn green" data-a="csvSlips">تنزيل ملف الرواتب (Excel)</button>`;
}
function aSlip(code) {
  const D = D_(), c = cOf(code), p = payOf(c), s = D.slips.find(x => x.code === code) || {}, items = D.items.filter(i => i.code === code), appr = s.status === 'approved';
  return `<button class="ghost sm" data-a="back">→ رجوع</button>
    <div class="sp"><h2>تمشيط ${esc(c.name)} — ${A.ym}</h2>${monthSel()}</div>
    <section class="card slip">
      <div class="li"><span>أيام العمل / ناقصة / غياب / إجازة</span><b>${p.present} / ${p.short} / ${p.abs} / ${p.lvDays}</b></div>
      <div class="li"><span>الساعات · التأخير · التقييم</span><b>${Math.round(hNum(p.ms))} س · ${p.late} مرة · ${p.grade} (${p.pct}%)</b></div>
      <div class="li"><span>الأساسي (مجموع الأيام)</span><b>${money(p.base)}</b></div>
      <div class="li"><span>الأوفر تايم (${p.otH} س × ${p.otr})</span><b class="green">+${money(p.otAmt)}</b></div>
      ${p.settle ? `<div class="li"><span>تسوية الشهر الثابت</span><b>${p.settle > 0 ? '+' : ''}${money(p.settle)}</b></div>` : ''}
      ${p.bonus ? `<div class="li"><span>مكافآت</span><b class="green">+${money(p.bonus)}</b></div>` : ''}
      ${p.ded ? `<div class="li"><span>خصومات</span><b class="red">−${money(p.ded)}</b></div>` : ''}
      ${p.adv ? `<div class="li"><span>سلف</span><b class="red">−${money(p.adv)}</b></div>` : ''}
      <div class="li"><span>حساب النظام</span><b>${money(p.system)}</b></div>
      <div class="li tot"><span>المبلغ النهائي</span><b>${money(p.final)} ريال</b></div>
      ${s.final_amount != null ? `<p class="note">مبلغ يدوي — السبب: ${esc(s.final_reason || '')}</p>` : ''}
      ${p.pend ? `<p class="red">⚠ فيه ${p.pend} عذر بانتظار القرار</p>` : ''}
    </section>
    <section class="card"><h3>بنود التمشيط</h3>${items.map(i => `<div class="li"><span>${{ bonus: 'مكافأة', deduction: 'خصم', advance: 'سلفة' }[i.kind]} · ${money(i.amount)} · ${esc(i.reason)} ${i.proof_path ? thumb(i.proof_path, 'th sm') : ''}</span>${appr ? '' : `<button class="ghost xs red" data-a="itemDel" data-id="${i.id}">حذف</button>`}</div>`).join('') || '<p class="mut">لا توجد بنود</p>'}
      ${appr ? '' : `<form data-f="itemAdd" data-c="${code}" class="send wrap"><select name="k"><option value="bonus">مكافأة</option><option value="deduction">خصم</option><option value="advance">سلفة</option></select><input name="a" type="number" step="0.01" min="0.01" placeholder="المبلغ" required dir="ltr"><input name="r" placeholder="السبب" required><label class="chkl"><input type="checkbox" name="ph"> صورة إثبات</label><button class="btn">إضافة</button></form>`}</section>
    <section class="card"><h3>المبلغ النهائي والاعتماد</h3>
      ${appr ? `<p>✅ معتمد ${s.approved_at ? 'في ' + rDate(s.approved_at) : ''}</p>${isMgr() ? `<button class="ghost" data-a="slipUnapprove" data-c="${code}">إلغاء الاعتماد</button>` : ''}`
      : `<form data-f="slipSave" data-c="${code}" class="frm"><label>مبلغ نهائي يدوي (اتركه فاضي لحساب النظام)<input name="fa" type="number" step="0.01" value="${s.final_amount ?? ''}" dir="ltr"></label><label>تبرير المبلغ اليدوي<input name="fr" value="${esc(s.final_reason || '')}"></label>
        <label>تقييم العامل للشهر<select name="rt">${['', 'ممتاز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف'].map(x => `<option ${(s.rating || p.grade) === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <button class="btn" name="go" value="save">حفظ</button><button class="btn green" name="go" value="approve">حفظ واعتماد التمشيط</button></form>`}
      <button class="ghost" data-a="slipPrint" data-c="${code}">🖨 طباعة / تنزيل الورقة</button></section>
    <section class="card">${dayTable(c, p, true)}</section>`;
}

/* ---------- التقارير: الأسبوعي + الشهري ---------- */
function rangeDays(c, from, to) {
  const yms = [...new Set([from.slice(0, 7), to.slice(0, 7)])];
  return yms.flatMap(ym => payCalc(c, ym, ctxFor(c)).days).filter(d => d.ds >= from && d.ds <= to);
}
function aReports() {
  const D = D_(), to = A.wend, from = addDays(to, -6);
  const rows = activeCodes().map(c => {
    const ds = rangeDays(c, from, to);
    const r = { c, days: ds.filter(d => ['full', 'short', 'live'].includes(d.kind) || (d.kind === 'fri' && d.h)).length, h: ds.reduce((n, d) => n + d.h, 0), ot: ds.reduce((n, d) => n + d.ot, 0), short: ds.filter(d => d.kind === 'short').length, none: ds.filter(d => d.kind === 'none').length, abs: ds.filter(d => d.kind === 'abs' || d.kind === 'sick').length, late: ds.filter(d => d.late).length, forgot: ds.filter(d => d.forgot).length };
    r.stops = D.stops.filter(s => s.code === c.code && s.day >= from && s.day <= to); r.brk = r.stops.filter(s => ['brk', 'flat'].includes(s.reason)).length;
    return r;
  });
  const sum = k => rows.reduce((n, r) => n + (typeof r[k] === 'number' ? r[k] : 0), 0);
  const worst = [...rows].sort((a, b) => (b.none + b.abs) - (a.none + a.abs)).filter(r => r.none + r.abs > 0).slice(0, 5);
  const best = [...rows].sort((a, b) => b.h - a.h).filter(r => r.none === 0 && r.short === 0 && r.late === 0 && r.days > 0).slice(0, 5);
  const m = activeCodes().map(c => ({ c, p: payOf(c) }));
  return `<div class="sp"><h2>التقرير الأسبوعي</h2><div class="hr"><small>نهاية الأسبوع</small><input type="date" data-ch="wend" value="${to}" class="auto"><button class="ghost sm" onclick="print()">🖨 طباعة</button></div></div>
    <section class="card"><p class="big2">من <b>${from}</b> إلى <b>${to}</b>: ${rows.length} عامل، مجموع ${Math.round(hNum(sum('h')))} ساعة عمل و${Math.round(hNum(sum('ot')))} ساعة أوفر تايم. ${sum('none')} يوم بدون تسجيل، ${sum('short')} يوم ناقص، ${sum('late')} حالة تأخير، ${D.stops.filter(s => s.day >= from && s.day <= to).length} توقف منها ${sum('brk')} بلاغ عطل.</p>
      ${worst.length ? `<p>⚠ الأكثر غياباً: ${worst.map(r => `${esc(r.c.name)} (${r.none + r.abs})`).join('، ')}</p>` : ''}
      ${best.length ? `<p>⭐ الأكثر التزاماً: ${best.map(r => esc(r.c.name)).join('، ')}</p>` : ''}</section>
    <div class="tsw"><table class="tbl"><tr><th>العامل</th><th>أيام</th><th>ساعات</th><th>أوفر تايم</th><th>ناقص</th><th>بدون تسجيل</th><th>غياب بعذر</th><th>تأخير</th><th>منسي</th><th>توقفات</th><th>أعطال</th></tr>
      ${rows.map(r => `<tr><td><button class="lnk" data-w="${r.c.code}">${esc(r.c.name)}</button></td><td>${r.days}</td><td>${Math.round(hNum(r.h) * 10) / 10}</td><td>${Math.round(hNum(r.ot) * 10) / 10}</td><td class="${r.short ? 'red' : ''}">${r.short}</td><td class="${r.none ? 'red' : ''}">${r.none}</td><td>${r.abs}</td><td>${r.late}</td><td>${r.forgot}</td><td>${r.stops.length}</td><td>${r.brk}</td></tr>`).join('')}</table></div>
    <div class="sp"><h2>التقييم الشهري</h2>${monthSel()}</div>
    <p class="mut sm">المطلوب 260 ساعة في الشهر (26 يوم × 10) بنسبة أيام العامل، وأيام الإجازة لا تُحسب عليه.</p>
    <div class="tsw"><table class="tbl"><tr><th>العامل</th><th>الساعات</th><th>المطلوب</th><th>النسبة</th><th>الدرجة</th><th>أيام</th><th>غياب</th><th>تأخير</th><th>ناقص</th><th>أوفر تايم</th></tr>
      ${m.sort((a, b) => b.p.pct - a.p.pct).map(({ c, p }) => `<tr><td>${esc(c.name)}</td><td>${Math.round(hNum(p.ms))}</td><td>${Math.round(p.req)}</td><td>${p.pct}%</td><td><b>${p.grade}</b></td><td>${p.present}</td><td>${p.abs}</td><td>${p.late}</td><td>${p.short}</td><td>${p.otH}</td></tr>`).join('')}</table></div>
    <button class="btn" data-a="csvDays">تنزيل سجل أيام الشهر (Excel)</button> <button class="ghost" data-a="csvDaysExc">الأيام التي فيها أعذار فقط</button>`;
}

/* ---------- الرسائل والسلف ---------- */
function aMsgs() {
  const D = D_(), by = {}; D.msgs.forEach(m => (by[m.code] = by[m.code] || []).push(m));
  const sel = A.chat || Object.keys(by)[0] || activeCodes()[0]?.code;
  const thread = (by[sel] || []).slice().reverse().map(m => `<div class="msg ${m.from_staff ? 'me' : 'them'}">${esc(m.body || '')}${m.voice_path ? `<audio controls preload="none" data-path="${esc(m.voice_path)}"></audio>` : ''}<small>${rDate(m.created_at)} ${fT(m.created_at)}</small></div>`).join('');
  const advs = D.advs.map(a => `<div class="li"><span>${esc(cName(a.code))} · <b>${money(a.amount)}</b> · ${a.month}</span>${a.status === 'requested' ? `<span><button class="btn green xs" data-a="adv" data-id="${a.id}" data-v="approved">موافقة</button> <button class="btn red xs" data-a="adv" data-id="${a.id}" data-v="rejected">رفض</button></span>` : `<span class="tag ${a.status === 'approved' ? 'green' : 'red'}">${a.status === 'approved' ? 'موافق' : 'مرفوض'}</span>`}</div>`).join('');
  return `<h2>الرسائل</h2><select class="auto" onchange="A.chat=this.value;aRender()">${activeCodes().map(c => `<option value="${c.code}" ${c.code === sel ? 'selected' : ''}>${esc(c.name || c.code)}${(by[c.code] || []).some(m => !m.from_staff && !m.read_at) ? ' ●' : ''}</option>`).join('')}</select>
    <section class="card"><div class="chat">${thread || '<p class="mut">لا توجد رسائل</p>'}</div>
    <form data-f="msg" data-c="${sel || ''}" class="send"><input name="b" placeholder="اكتب رسالة للعامل…" required><button class="btn">إرسال</button></form>
    <button class="ghost xs" data-a="msgAll">رسالة لجميع العمال</button></section>
    ${canMoney() ? `<h2>طلبات السلف</h2><section class="card">${advs || '<p class="mut">لا توجد</p>'}</section>` : ''}`;
}

/* ---------- المشاريع والشفتات والأوفر تايم المعتمد ---------- */
function aProj() {
  const D = D_();
  return `<h2>المشاريع</h2>${D.projects.map(p => `<section class="card"><div class="sp"><b>${esc(p.name)}</b><small class="mut">نطاق ${p.radius_m} م${p.lat == null ? ' · <span class="red">بدون موقع</span>' : ''}</small></div>
    <div class="acts"><button class="ghost xs" data-a="projLoc" data-id="${p.id}">📍 موقعي الحالي هو موقع المشروع</button><button class="ghost xs" data-a="projEdit" data-id="${p.id}">تعديل</button></div>
    <h3>الشفتات</h3>${D.shifts.filter(s => s.project_id === p.id).map(s => `<div class="li"><span>${s.kind === 'night' ? '🌙' : '☀'} <b>${esc(s.name)}</b> ${t5(s.start_t)}–${t5(s.end_t)} · آخر تسجيل ${t5(s.last_in)}${s.break_from ? ` · استراحة ${t5(s.break_from)}–${t5(s.break_to)}` : ''}</span><button class="ghost xs" data-a="shiftEdit" data-id="${s.id}">تعديل</button></div>`).join('') || '<p class="mut sm">يستخدم الشفت الافتراضي من الإعدادات</p>'}
    <button class="ghost xs" data-a="shiftEdit" data-p="${p.id}">+ إضافة شفت</button>
    <h3>الأوفر تايم المعتمد</h3>${D.wins.filter(w => w.project_id === p.id).map(w => `<div class="li"><span>${w.from_day} → ${w.to_day} · حتى ${fTT(w.until_t)} ${w.note ? '· ' + esc(w.note) : ''}</span><button class="ghost xs red" data-a="winDel" data-id="${w.id}">حذف</button></div>`).join('') || '<p class="mut sm">لا يوجد</p>'}
    <form data-f="winAdd" data-p="${p.id}" class="send wrap"><input type="date" name="f" required><input type="date" name="t" required><input type="time" name="u" value="22:00"><input name="n" placeholder="ملاحظة تظهر للعمال"><button class="btn">إضافة</button></form></section>`).join('')}
    <form data-f="projAdd" class="card send"><input name="n" placeholder="اسم مشروع جديد" required><input name="r" type="number" value="300" dir="ltr" style="max-width:90px" title="النطاق بالمتر"><button class="btn">إضافة مشروع</button></form>`;
}

/* ---------- الإعدادات والفريق ---------- */
function aSet() {
  const D = D_(), s = st(), ro = isMgr() ? '' : 'disabled';
  const f = (k, l, type = 'number', step = '0.01') => `<label>${l}<input name="${k}" type="${type}" ${type === 'number' ? `step="${step}"` : ''} value="${type === 'time' ? t5(s[k]) : esc(s[k])}" dir="ltr" ${ro}></label>`;
  return `<h2>الإعدادات</h2><form data-f="settings" class="card frm">
    <label>اسم المؤسسة<input name="company" value="${esc(s.company || '')}" ${ro}></label>
    <details class="dt"><summary>بيانات ترويسة الخطابات الرسمية</summary><label>الاسم بالإنجليزي<input name="company_en" value="${esc(s.company_en || '')}" dir="ltr" ${ro}></label><label>البريد الرسمي<input name="email" type="email" value="${esc(s.email || '')}" dir="ltr" ${ro}></label><label>بريد احتياطي<input name="email2" type="email" value="${esc(s.email2 || '')}" dir="ltr" ${ro}></label><label>رقم الهاتف<input name="phone" value="${esc(s.phone || '')}" dir="ltr" ${ro}></label><label>السجل التجاري<input name="cr_no" value="${esc(s.cr_no || '')}" dir="ltr" ${ro}></label><label>العنوان<input name="address" value="${esc(s.address || '')}" ${ro}></label><label>اسم المفوض بالتوقيع<input name="signer" value="${esc(s.signer || '')}" ${ro}></label><label>صفته<input name="signer_job" value="${esc(s.signer_job || '')}" placeholder="مثال: المدير العام" ${ro}></label></details>
    ${f('salary', 'الراتب الشهري الافتراضي')}${f('daily_rate', 'اليومية (الراتب ÷ 30)')}${f('friday_pay', 'يومية الجمعة')}${f('ot_rate', 'الأوفر تايم (ريال/ساعة)')}${f('std_hours', 'ساعات الدوام اليومي', 'number', '0.5')}${f('late_grace', 'التأخير المسموح (دقيقة)', 'number', '1')}
    ${f('day_start', 'بداية الشفت النهاري الافتراضي', 'time')}${f('day_end', 'نهاية الشفت النهاري', 'time')}${f('last_in_day', 'آخر وقت لتسجيل البداية (نهاري)', 'time')}
    ${f('break_from', 'الاستراحة من', 'time')}${f('break_to', 'الاستراحة إلى', 'time')}
    ${f('night_start', 'بداية الشفت الليلي', 'time')}${f('night_end', 'نهاية الشفت الليلي', 'time')}${f('last_in_night', 'آخر وقت لتسجيل البداية (ليلي)', 'time')}
    ${isMgr() ? '<button class="btn">حفظ الإعدادات</button>' : ''}</form>
    <h2>فريق الإدارة</h2><section class="card">${D.staff.map(x => `<div class="li"><span><b>${esc(x.name || '')}</b> <small class="mut" dir="ltr">${esc(x.email)}</small>${x.active === false ? ' <span class="tag red">موقوف</span>' : ''}${x.projects?.length ? ` <small class="mut">مشاريعه: ${x.projects.map(pName).join('، ')}</small>` : ''}</span>
      <span>${x.is_super ? '<span class="tag green">👑 الرئيس الأساسي</span>' : x.id === S.me.id || (x.role === 'owner' && !S.me.is_super) ? `<span class="tag green">${x.role === 'owner' ? 'رئيس (شريك)' : ROLE_AR[x.role]}</span>` : isMgr() ? `<select class="auto" data-a2="role" data-id="${x.id}">${(S.me.is_super ? ['owner', 'exec', 'supervisor', 'accountant'] : ['exec', 'supervisor', 'accountant']).map(r => `<option value="${r}" ${x.role === r ? 'selected' : ''}>${r === 'owner' ? 'رئيس (شريك)' : ROLE_AR[r]}</option>`).join('')}</select>
        ${x.role === 'supervisor' ? `<button class="ghost xs" data-a="staffProj" data-id="${x.id}">المشاريع</button>` : ''}
        <button class="ghost xs" data-a="staffActive" data-id="${x.id}" data-v="${x.active === false ? 'true' : 'false'}">${x.active === false ? 'تفعيل' : 'إيقاف'}</button>${isOwnerR() ? `<button class="ghost xs red" data-a="staffDel" data-id="${x.id}">حذف</button>` : ''}` : `<span class="tag">${ROLE_AR[x.role]}</span>`}</span></div>`).join('')}
    ${D.invites.map(i => `<div class="li"><span dir="ltr">${esc(i.email)}</span><span><span class="tag amber">مدعو (${ROLE_AR[i.role]})</span>${isMgr() ? ` <button class="btn green xs" data-a="invShare" data-e="${esc(i.email)}" data-r="${i.role}">📤 إرسال الدعوة</button> <button class="ghost xs" data-a="invDel" data-e="${esc(i.email)}">إلغاء</button>` : ''}</span></div>`).join('')}
    ${isMgr() ? `<form data-f="invite" class="send wrap"><input name="e" type="email" placeholder="بريد الشخص" dir="ltr" required><select name="r">${(S.me.is_super ? ['exec', 'supervisor', 'accountant', 'owner'] : ['exec', 'supervisor', 'accountant']).map(r => `<option value="${r}">${r === 'owner' ? 'رئيس (شريك في الإدارة)' : ROLE_AR[r]}</option>`).join('')}</select><button class="btn">دعوة</button></form>
      <p class="hint">الصلاحيات: <b>👑 الرئيس الأساسي</b> فوق الجميع، يقدر يوقف أو يحذف أي حساب حتى الرئيس الشريك · <b>رئيس (شريك)</b> كل شيء ما عدا حساب الرئيس الأساسي ودعوة رؤساء جدد · <b>المدير التنفيذي</b> تقارير وملخصات يومية وأسبوعية وشهرية للاطلاع فقط · <b>مشرف الميدان</b> الحضور والعمال والمعدات والأعذار (اطلاع) بدون مبالغ · <b>المحاسب</b> التماشيط والتقارير. بعد الدعوة يفتح الشخص رابط الإدارة ويختار «حساب جديد» بنفس البريد.</p>` : ''}</section>
    <h2>الروابط والنسخ الاحتياطي</h2><section class="card"><p>رابط العمال: <b dir="ltr">${esc(location.origin + location.pathname)}</b></p><p>رابط الإدارة: <b dir="ltr">${esc(location.origin + location.pathname)}#admin</b></p>
      ${isMgr() ? '<button class="btn" data-a="backup">💾 تنزيل نسخة احتياطية كاملة</button><p class="hint">ننصح بتنزيل نسخة كل أسبوع وحفظها في مكان آمن. لا يُحذف أي شيء تلقائياً من النظام.</p>' : ''}</section>`;
}

/* ---------- سجل التعديلات ---------- */
const TBL_AR = { jobs: 'طلبات البنشري', custody: 'العهد', fuel: 'الديزل', warnings: 'الإنذارات', violations: 'المخالفات', accidents: 'الحوادث', codes: 'العمال/الأكواد', equipment: 'المعدات', excuses: 'الأعذار', leaves: 'الإجازات', payslips: 'التماشيط', payslip_items: 'بنود التمشيط', advances: 'السلف', attendance: 'الحضور', shifts: 'الشفتات', ot_windows: 'الأوفر تايم', staff: 'الإدارة', staff_invites: 'الدعوات', settings: 'الإعدادات', projects: 'المشاريع', stops: 'التوقفات', worker_bank: 'البنوك', documents: 'الوثائق' };
function aAudit() {
  const D = D_();
  return `<h2>سجل التعديلات</h2><p class="mut sm">كل قرار وتعديل من الإدارة يُسجل باسم من عمله ووقته، ولا يمكن حذفه. (آخر 300)</p>
    <div class="tsw"><table class="tbl"><tr><th>الوقت</th><th>من</th><th>القسم</th><th>العملية</th><th>السجل</th><th>التفاصيل</th></tr>
    ${D.audit.map(x => `<tr><td>${rDate(x.at)} ${fT(x.at)}</td><td>${esc(x.by_name || '')}</td><td>${TBL_AR[x.tbl] || x.tbl}</td><td>${{ insert: 'إضافة', update: 'تعديل', delete: 'حذف' }[x.action]}</td><td dir="ltr">${esc(x.row_key || '')}${x.row_key && cOf(String(x.row_key).split(':')[0]).name ? ' · ' + esc(cName(String(x.row_key).split(':')[0])) : ''}</td>
      <td class="wrapcell">${esc(Object.entries(x.data || {}).filter(([k]) => !['synced_at', 'edited_by', 'decided_by', 'id'].includes(k)).map(([k, v]) => k + ': ' + (v === null ? '—' : typeof v === 'object' ? JSON.stringify(v) : v)).join(' · ').slice(0, 220))}</td></tr>`).join('')}</table></div>`;
}

/* ---------- مدد (الرئيس فقط) ---------- */
function aOwner() {
  if (!isOwnerR()) return '';
  const D = D_();
  const rows = D.codes.filter(c => c.status !== 'free' && c.start_date).map(c => {
    const p = payOf(c), b = D.bank.find(x => x.code === c.code) || {}, s = D.slips.find(x => x.code === c.code);
    return `<tr><td>${esc(c.name)}<small class="mut" dir="ltr">${c.code}</small></td><td dir="ltr">${esc(c.iqama_no || '—')}</td>
      <td><input class="cell" data-bank="${c.code}" data-k="bank" value="${esc(b.bank || '')}" placeholder="البنك"></td>
      <td><input class="cell" data-bank="${c.code}" data-k="iban" value="${esc(b.iban || '')}" placeholder="SA…" dir="ltr"></td>
      <td>${money(c.salary)}</td><td><b>${money(p.final)}</b></td><td>${s?.status === 'approved' ? '✅' : '⏳'}</td></tr>`;
  }).join('');
  return `<div class="sp"><h2>مدد — خاص بالرئيس</h2>${monthSel()}</div>
    ${A.ym === rYM() ? '<div class="bar warn">هذا الشهر لم يكتمل بعد. اختر الشهر السابق للرواتب النهائية.</div>' : ''}
    <p class="mut sm">هذا القسم لا يتصل بمنصة مدد. هو كشف تجهيزي لك فقط: البنك والآيبان والمبالغ النهائية المعتمدة من التماشيط.</p>
    <div class="tsw"><table class="tbl"><tr><th>العامل</th><th>الإقامة</th><th>البنك</th><th>الآيبان</th><th>الراتب</th><th>النهائي</th><th>معتمد</th></tr>${rows}</table></div>
    <div class="row2"><button class="btn" data-a="saveBank">حفظ البنوك</button><button class="btn green" data-a="csvMudad">تنزيل ملف مدد (Excel)</button></div>`;
}

/* ---------- ملفات Excel ---------- */
function csvDownload(name, rows) {
  const s = '﻿' + rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click();
}
async function uploadAdmin(dataUrl) { return up(`admin/${rYM()}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${extOf(dataUrl)}`, dataUrl); }

/* ---------- الإجراءات ---------- */
async function aAct(act, d, el, ev) {
  const D = D_();
  const run = async (p, ok) => { const r = await p; if (r.error) { toast(friendly(r.error), true); return false; } if (ok) toast(ok); await aLoad(); aRender(true); return true; };
  const today = rDate();
  switch (act) {
    case 'back': if (history.state && history.state.a && NAV.ak && history.length > 1) return history.back(); A.view = null; A.slip = null; return aRender();
    case 'sec': A.sec = d.v; if (d.v === 'file') delete FILE[A.view]; return aRender();
    case 'filter': A.filter = d.v; return aRender();
    case 'excF': A.excF = d.v; return aRender();
    case 'slipF': A.slipFilter = d.v; return aRender();
    case 'photo': return run(sb.from('attendance').update({ photo_ok: d.v === '1' }).eq('id', d.id), d.v === '1' ? 'تم اعتماد الصورة' : 'تم رفض الصورة');
    case 'ot': return run(sb.from('attendance').update({ ot_status: d.v }).eq('id', d.id), d.v === 'approved' ? 'تم اعتماد الأوفر تايم' : 'تم رفض الأوفر تايم');
    case 'lateOk': return run(sb.from('codes').update({ late_ok_day: today }).eq('code', d.c), 'مسموح له بالتسجيل المتأخر اليوم فقط');
    case 'closeShift': {
      const c = cOf(d.c), e = shiftEnd(d.d, shiftOf(c, D.shifts));
      return run(sb.from('attendance').update({ out_at: (e < new Date() ? e : new Date()).toISOString(), note: 'أُغلق حسب الجدول' }).eq('id', d.id), 'تم إغلاق الدوام حسب الجدول');
    }
    case 'adv': return run(sb.from('advances').update({ status: d.v }).eq('id', d.id), 'تم');
    case 'undecide': return run(sb.from('excuses').update({ decision: 'pending', amount: null }).eq('id', d.id), 'تم إلغاء القرار');
    case 'decide': {
      const note = ($('#en' + d.id)?.value || '').trim() || null; let amount = null;
      if (d.v === 'custom') { const v = prompt('اكتب المبلغ اللي ينحسب للعامل عن هذا اليوم:'); if (v == null) return; amount = parseFloat(toLatin(v)); if (isNaN(amount)) return toast('مبلغ غير صحيح', true); }
      return run(sb.from('excuses').update({ decision: d.v, amount, note }).eq('id', d.id), 'تم حفظ القرار');
    }
    case 'excProof': { const v = await pickImage(); if (!v) return; const p = await uploadAdmin(v); return run(sb.from('excuses').update({ proof_path: p }).eq('id', d.id), 'أُرفقت الصورة'); }
    case 'msg': if (!d.c) return; return run(sb.from('messages').insert({ code: d.c, body: el.b.value.trim() }), 'أُرسلت');
    case 'msgAll': { const b = prompt('نص الرسالة لجميع العمال:'); if (!b) return; return run(sb.from('messages').insert(activeCodes().map(c => ({ code: c.code, body: b }))), 'أُرسلت للجميع'); }
    case 'addCodes': { const r = await sb.rpc('add_codes', { n: 10 }); if (r.error) return toast(friendly(r.error), true); toast('أُنشئت ' + r.data + ' أكواد'); await aLoad(); return aRender(); }
    case 'saveData': {
      const o = {}; new FormData($('#cf2')).forEach((v, k) => o[k] = v === '' ? null : v);
      if (o.sponsored != null) o.sponsored = o.sponsored === 'true'; if (o.is_tech != null) o.is_tech = o.is_tech === 'true'; if (o.salary != null) o.salary = +o.salary;
      if (o.iqama_no) { o.iqama_no = toLatin(o.iqama_no); if (!/^[12]\d{9}$/.test(o.iqama_no)) return toast('رقم الهوية: 10 أرقام يبدأ بـ 1 أو 2', true); }
      if (o.phone) { o.phone = normPhone(o.phone); if (!/^05\d{8}$/.test(o.phone)) return toast('الجوال يبدأ بـ 05 (10 أرقام)', true); }
      return run(sb.from('codes').update(o).eq('code', d.c), 'تم الحفظ');
    }
    case 'docAdd': {
      const s = sheet(`<h3>إضافة وثيقة</h3><div class="frm1"><label>النوع<select id="dk"><option value="iqama">إقامة</option><option value="license">رخصة</option><option value="medical">تقرير طبي</option><option value="other">أخرى</option></select></label><label>تاريخ الانتهاء<input type="date" id="dx"></label><button class="ghost" id="dp">📷 صورة الوثيقة</button><div id="dv"></div></div><div class="row2"><button class="ghost" id="dc">إلغاء</button><button class="btn" id="ds">حفظ</button></div>`, 'rtl');
      let ph = null; s.q('#dc').onclick = s.close;
      s.q('#dp').onclick = async () => { ph = await pickImage(); if (ph) s.q('#dv').innerHTML = ph.startsWith('data:image') ? `<img src="${ph}" class="docimg">` : 'PDF ✓'; };
      s.q('#ds').onclick = async () => {
        const kind = s.q('#dk').value, exp = s.q('#dx').value || null; s.q('#ds').disabled = true;
        try { const path = ph ? await up(`${d.c}/docs/${Date.now()}-${kind}.${extOf(ph)}`, ph) : null; const r = await sb.from('documents').insert({ code: d.c, kind, path, expiry: exp }); if (r.error) throw r.error;
          if (exp && (kind === 'iqama' || kind === 'license')) await sb.from('codes').update({ [kind === 'iqama' ? 'iqama_exp' : 'license_exp']: exp }).eq('code', d.c);
          s.close(); toast('تم الحفظ'); await aLoad(); aRender(true); } catch (e) { toast(friendly(e), true); s.q('#ds').disabled = false; }
      };
      return;
    }
    case 'saveAssign': {
      const c = cOf(d.c), pid = $('#ap').value ? +$('#ap').value : null, sv = $('#as').value, eqId = $('#ae').value || null;
      let shift_id = sv.startsWith('d:') ? null : +sv, kind = sv.startsWith('d:') ? sv.slice(2) : (D.shifts.find(s => s.id === shift_id) || {}).kind || 'day';
      if (eqId) {
        const others = activeCodes().filter(x => x.code !== c.code && x.equipment_id === eqId), same = others.find(x => (x.shift || 'day') === kind), other = kind === 'day' ? 'night' : 'day';
        if (same) {
          const busy = others.find(x => (x.shift || 'day') === other);
          if (busy) return toast(`المعدة ${eqId} ممتلئة: نهار ${(kind === 'day' ? same : busy).name} وليل ${(kind === 'day' ? busy : same).name}`, true);
          if (!confirm(`على المعدة ${eqId} سائق ${kind === 'day' ? 'نهاري' : 'ليلي'} (${same.name}).\nهل تسجل ${c.name} على الشفت ${other === 'day' ? 'النهاري' : 'الليلي'}؟`)) return;
          kind = other; const ns = D.shifts.find(s => s.project_id === pid && s.kind === other && s.active); shift_id = ns ? ns.id : null;
        }
      }
      return run(sb.from('codes').update({ project_id: pid, shift_id, shift: kind, equipment_id: eqId }).eq('code', d.c), 'تم حفظ التعيين' + (kind === 'night' ? ' (شفت ليلي)' : ''));
    }
    case 'tempEq': return run(sb.from('codes').update({ temp_equipment: $('#te').value, temp_day: today }).eq('code', d.c), 'تم التحويل لليوم');
    case 'tempEqOff': return run(sb.from('codes').update({ temp_equipment: null, temp_day: null }).eq('code', d.c), 'أُلغي التحويل');
    case 'leaveAdd': return run(sb.from('leaves').insert({ code: d.c, kind: el.k.value, from_day: el.f.value, to_day: el.t.value || null, note: el.n.value || null, status: 'approved' }), 'تم حفظ الإجازة');
    case 'leaveSt': return run(sb.from('leaves').update({ status: d.v }).eq('id', d.id), 'تم');
    case 'leaveEnd': {
      const l = D.leaves.find(x => x.id === +d.id), ret = l.prev_equipment && confirm(`رجّع العامل لمعدته السابقة ${l.prev_equipment}؟`);
      const ok = await run(sb.from('leaves').update({ status: 'ended', to_day: addDays(today, -1) }).eq('id', d.id), 'تم إنهاء الإجازة');
      if (ok && ret) { const busy = activeCodes().find(x => x.equipment_id === l.prev_equipment && x.shift === cOf(d.c).shift); if (busy) toast(`المعدة ${l.prev_equipment} صار عليها ${busy.name}. عيّن له معدة أخرى`, true); else await run(sb.from('codes').update({ equipment_id: l.prev_equipment }).eq('code', d.c), 'رجع لمعدته'); }
      return;
    }
    case 'status': return run(sb.from('codes').update({ status: d.v }).eq('code', d.c), { active: 'تم التفعيل', locked: 'تم القفل' }[d.v]);
    case 'cancelCode': if (!confirm('إلغاء الكود نهائياً؟ لا يمكن التراجع، والكود ما يُستخدم أبداً.') || !confirm('متأكد؟')) return; return run(sb.from('codes').update({ status: 'cancelled' }).eq('code', d.c), 'تم الإلغاء النهائي');
    case 'newLogin': { if (!confirm('إصدار كود جديد؟ الكود القديم يتوقف فوراً، والعامل يدخل بالكود الجديد من جواله الجديد.')) return; const r = await sb.rpc('new_login', { p_code: d.c }); if (r.error) return toast(friendly(r.error), true); toast('الكود الجديد: ' + r.data); await aLoad(); return aRender(); }
    case 'share': {
      const c = cOf(d.c), m = `السلام عليكم ${c.name || ''}\nرابط تطبيق الحضور: ${location.origin + location.pathname}\nكودك الشخصي: ${c.login || c.code}\nيُربط الكود بجوالك أول مرة تدخل. لا تعطيه لأحد.`;
      return navigator.share ? navigator.share({ text: m }).catch(() => { }) : navigator.clipboard.writeText(m).then(() => toast('تم نسخ الرسالة'));
    }
    case 'stopWork': return run(sb.from('codes').update({ stop_date: el.d.value, stop_reason: el.r.value, status: 'locked', equipment_id: null }).eq('code', d.c), 'تم إيقاف العامل');
    case 'reinstate': return run(sb.from('codes').update({ stop_date: null, stop_reason: null, status: 'active', start_date: el.d.value }).eq('code', d.c), 'رجع للعمل بمباشرة جديدة');
    case 'bulkMove': { if (!el.from.value || !el.to.value) return; const n = D.codes.filter(c => String(c.project_id) === el.from.value && c.status === 'active').length; if (!confirm(`نقل ${n} عامل من ${pName(+el.from.value)} إلى ${pName(+el.to.value)}؟ (الشفتات ترجع للافتراضي)`)) return; return run(sb.from('codes').update({ project_id: +el.to.value, shift_id: null }).eq('project_id', +el.from.value).eq('status', 'active'), 'تم النقل'); }
    case 'editDay': return editDay(d.c, d.d);
    case 'itemAdd': { let proof = null; if (el.ph.checked) { const v = await pickImage(); if (v) proof = await uploadAdmin(v); } return run(sb.from('payslip_items').insert({ code: d.c, month: A.ym, kind: el.k.value, amount: +el.a.value, reason: el.r.value.trim(), proof_path: proof }), 'أُضيف البند'); }
    case 'itemDel': if (!confirm('حذف البند؟')) return; return run(sb.from('payslip_items').delete().eq('id', d.id), 'حُذف');
    case 'slipSave': {
      const c = cOf(d.c), p = payOf(c), fa = el.fa.value === '' ? null : +el.fa.value, fr = el.fr.value.trim(), go = ev.submitter?.value;
      if (fa != null && Math.abs(fa - p.system) > .009 && !fr) return toast('اكتب تبرير المبلغ اليدوي', true);
      const row = { code: d.c, month: A.ym, final_amount: fa, final_reason: fa != null ? fr : null, rating: el.rt.value || p.grade };
      if (go === 'approve') { if (p.pend && !confirm(`فيه ${p.pend} عذر بانتظار القرار. تعتمد التمشيط؟`)) return; Object.assign(row, { status: 'approved', approved_by: S.session.user.id, approved_at: new Date().toISOString() }); }
      return run(sb.from('payslips').upsert(row), go === 'approve' ? 'تم اعتماد التمشيط' : 'تم الحفظ');
    }
    case 'slipUnapprove': return run(sb.from('payslips').update({ status: 'draft', approved_by: null, approved_at: null }).eq('code', d.c).eq('month', A.ym), 'أُلغي الاعتماد');
    case 'slipPrint': return printSlip(d.c);
    case 'projAdd': return run(sb.from('projects').insert({ name: el.n.value.trim(), radius_m: +el.r.value || 300 }), 'أُضيف المشروع');
    case 'projLoc': { toast('جاري تحديد موقعك…'); const p = await getLoc(); if (!p) return toast('شغّل الموقع واسمح للمتصفح', true); return run(sb.from('projects').update({ lat: p.lat, lng: p.lng }).eq('id', d.id), `تم حفظ الموقع (دقة ${Math.round(p.acc)} م)`); }
    case 'projEdit': {
      const p = D.projects.find(x => x.id === +d.id);
      const s = sheet(`<h3>تعديل المشروع</h3><form class="frm1" id="pf"><label>الاسم<input name="nm" value="${esc(p.name)}"></label><p class="hint">من خرائط قوقل: اضغط مطوّل على مكان المشروع، انسخ الرقمين اللي يطلعون، والصقهم هنا في «خط العرض» (الخانة الثانية تتعبى لحالها).</p><label>خط العرض<input name="lat" value="${p.lat ?? ''}" dir="ltr" placeholder="21.4858, 39.1925"></label><label>خط الطول<input name="lng" value="${p.lng ?? ''}" dir="ltr"></label><label>النطاق (متر)<input name="rad" type="number" value="${p.radius_m}" dir="ltr"></label><label>نشط<select name="act"><option value="true">نعم</option><option value="false" ${p.active ? '' : 'selected'}>لا</option></select></label></form><div class="row2"><button class="ghost" id="px">إلغاء</button><button class="btn" id="ps">حفظ</button></div>`, 'rtl');
      s.q('#px').onclick = s.close;
      s.q('#ps').onclick = async () => { const f = s.q('#pf').elements; let la = toLatin(f.lat.value).trim(), lo = toLatin(f.lng.value).trim();
        const m = la.match(/(-?\d{1,2}\.\d+)\s*[,،\s]\s*(-?\d{1,3}\.\d+)/); if (m) { la = m[1]; lo = m[2]; }
        if ((la && !isFinite(+la)) || (lo && !isFinite(+lo)) || (!la) !== (!lo) || (la && (Math.abs(+la) > 90 || Math.abs(+lo) > 180))) return toast('الإحداثيات مو صحيحة. انسخها من خرائط قوقل والصقها في خانة خط العرض', true);
        if (await run(sb.from('projects').update({ name: f.nm.value, lat: la ? +la : null, lng: lo ? +lo : null, radius_m: +f.rad.value || 300, active: f.act.value === 'true' }).eq('id', p.id), 'تم')) s.close(); };
      return;
    }
    case 'shiftEdit': {
      const x = d.id ? D.shifts.find(s => s.id === +d.id) : { project_id: +d.p, name: 'صباحي', kind: 'day', start_t: '05:00', end_t: '18:30', last_in: '09:00', break_from: '12:00', break_to: '13:00', active: true };
      const s = sheet(`<h3>${d.id ? 'تعديل' : 'إضافة'} شفت — ${esc(pName(x.project_id))}</h3><form class="frm" id="sf">
        <label>الاسم<input name="nm" value="${esc(x.name)}"></label><label>النوع<select name="kind"><option value="day">نهاري</option><option value="night" ${x.kind === 'night' ? 'selected' : ''}>ليلي</option></select></label>
        <label>البداية<input type="time" name="s" value="${t5(x.start_t)}"></label><label>النهاية<input type="time" name="e" value="${t5(x.end_t)}"></label>
        <label>آخر وقت لتسجيل البداية<input type="time" name="li" value="${t5(x.last_in)}"></label><label>نشط<select name="act"><option value="true">نعم</option><option value="false" ${x.active ? '' : 'selected'}>لا</option></select></label>
        <label>الاستراحة من<input type="time" name="bf" value="${t5(x.break_from)}"></label><label>الاستراحة إلى<input type="time" name="bt" value="${t5(x.break_to)}"></label></form>
        <p class="hint">الاستراحة تُخصم تلقائياً من ساعات العامل (ساعة أو ساعتين حسب المشروع). التسجيل يفتح قبل البداية بساعتين.</p>
        <label class="card sm" style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;background:#F7F8FC;box-shadow:none"><input type="checkbox" id="sAll" style="width:22px;height:22px;min-height:0;flex:none;margin-top:3px"><span><b>طبّق هذا الشفت على كل عمال المشروع</b><br><small class="mut">ينتقل له كل عمال «${esc(pName(x.project_id))}» اللي على نفس النوع (النهاري للنهاري والليلي لليلي)${(() => { const n = shiftTargets(x.project_id, x.kind, x.id).length; return n ? ` — ${n} عامل الحين على شفت ثاني` : ''; })()}. وتقدر تعدّل أي عامل لحاله من ملفه ← التعيين.</small></span></label>
        <div class="row2"><button class="ghost" id="sx">إلغاء</button><button class="btn" id="ss">حفظ</button></div>`, 'rtl');
      s.q('#sx').onclick = s.close;
      s.q('#ss').onclick = async () => { const f = s.q('#sf').elements, o = { project_id: x.project_id, name: f.nm.value, kind: f.kind.value, start_t: f.s.value, end_t: f.e.value, last_in: f.li.value, break_from: f.bf.value || null, break_to: f.bt.value || null, active: f.act.value === 'true' };
        const all = s.q('#sAll').checked;
        if (!await run(d.id ? sb.from('shifts').update(o).eq('id', x.id) : sb.from('shifts').insert(o), 'تم حفظ الشفت')) return;
        s.close(); if (!all) return;
        const sh = d.id ? D_().shifts.find(z => z.id === x.id) : D_().shifts.filter(z => z.project_id === o.project_id && z.name === o.name && z.kind === o.kind).sort((a, b) => b.id - a.id)[0];
        if (!sh) return toast('ما لقيت الشفت بعد الحفظ، حدّث الصفحة وجرب', true);
        if (!sh.active) return toast('الشفت غير نشط، ما تم تطبيقه على العمال', true);
        const ws = shiftTargets(sh.project_id, sh.kind, sh.id);
        if (!ws.length) return toast('كل عمال المشروع على هذا الشفت أصلاً');
        await run(sb.from('codes').update({ shift_id: sh.id, shift: sh.kind }).in('code', ws.map(c => c.code)), `تم تطبيق الشفت على ${ws.length} عامل ✅`); };
      return;
    }
    case 'winAdd': return run(sb.from('ot_windows').insert({ project_id: +d.p, from_day: el.f.value, to_day: el.t.value, until_t: el.u.value || null, note: el.n.value || null }), 'أُضيف الأوفر تايم المعتمد');
    case 'winDel': if (!confirm('حذف؟')) return; return run(sb.from('ot_windows').delete().eq('id', d.id), 'حُذف');
    case 'eqAdd': return run(sb.from('equipment').insert({ id: el.elements.eid.value.trim(), plate: el.elements.pl.value.trim() || null, kind: el.elements.k.value.trim() || null }), 'أُضيفت المعدة');
    case 'eqBroken': { const e = eqOf(d.id); if (e.status === 'broken') return run(sb.from('equipment').update({ status: 'ok', broken_note: null }).eq('id', d.id), 'المعدة سليمة'); const n = prompt('وصف العطل:'); if (n == null) return; return run(sb.from('equipment').update({ status: 'broken', broken_note: n }).eq('id', d.id), 'تم تعليم المعدة كمعطلة'); }
    case 'eqEdit': {
      const e = eqOf(d.id);
      const s = sheet(`<h3>المعدة ${esc(e.id)}</h3><form class="frm1" id="ef"><label>رقم اللوحة<input name="plate" value="${esc(e.plate || '')}"></label><label>النوع<input name="kind" value="${esc(e.kind || '')}"></label><label>المشروع<select name="project_id"><option value="">—</option>${D.projects.map(p => `<option value="${p.id}" ${e.project_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label>انتهاء الاستمارة<input name="istimara_exp" type="date" value="${e.istimara_exp || ''}"></label><label>انتهاء التأمين<input name="insurance_exp" type="date" value="${e.insurance_exp || ''}"></label><label>الفحص الدوري ينتهي<input name="inspection_exp" type="date" value="${e.inspection_exp || ''}"></label><label>كرت التشغيل ينتهي<input name="opcard_exp" type="date" value="${e.opcard_exp || ''}"></label><label>ملاحظة<input name="note" value="${esc(e.note || '')}"></label></form><div class="row2"><button class="ghost" id="ex">إلغاء</button><button class="btn" id="es">حفظ</button></div>`, 'rtl');
      s.q('#ex').onclick = s.close;
      s.q('#es').onclick = async () => { const o = {}; new FormData(s.q('#ef')).forEach((v, k) => o[k] = v || null); o.project_id = o.project_id ? +o.project_id : null; if (await run(sb.from('equipment').update(o).eq('id', e.id), 'تم')) s.close(); };
      return;
    }
    case 'settings': { const o = {}; new FormData(el).forEach((v, k) => o[k] = v); return run(sb.from('settings').update(o).eq('id', 1), 'تم حفظ الإعدادات'); }
    case 'invite': return run(sb.from('staff_invites').insert({ email: el.e.value.trim().toLowerCase(), role: el.r.value }), 'تمت الدعوة');
    case 'invShare': {
      const m = `السلام عليكم\nتمت إضافتك في لوحة إدارة «${st().company || 'تحضير'}» بصلاحية: ${ROLE_AR[d.r]}.\n\n1) افتح الرابط:\n${location.origin + location.pathname}#admin\n2) اضغط «حساب جديد»\n3) اكتب اسمك، وهذا البريد بالضبط: ${d.e}\n4) اختر كلمة مرور (8 أحرف أو أكثر) واحفظها عندك\n5) اضغط «إنشاء الحساب»\n\nبعدها تدخل دائماً من نفس الرابط بـ «دخول».`;
      return navigator.share ? navigator.share({ text: m }).catch(() => { }) : navigator.clipboard.writeText(m).then(() => toast('تم نسخ رسالة الدعوة، الصقها في واتساب'));
    }
    case 'invDel': return run(sb.from('staff_invites').delete().eq('email', d.e));
    case 'staffActive': return run(sb.from('staff').update({ active: d.v === 'true' }).eq('id', d.id), 'تم');
    case 'staffDel': if (!confirm('حذف هذا الشخص من الإدارة؟')) return; return run(sb.from('staff').delete().eq('id', d.id), 'حُذف');
    case 'staffProj': {
      const x = D.staff.find(s => s.id === d.id);
      const s = sheet(`<h3>مشاريع ${esc(x.name || x.email)}</h3><div class="chips">${D.projects.map(p => `<label class="chk2"><input type="checkbox" value="${p.id}" ${(x.projects || []).includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div><p class="hint">بدون اختيار = يرى كل المشاريع</p><div class="row2"><button class="ghost" id="qx">إلغاء</button><button class="btn" id="qs">حفظ</button></div>`, 'rtl');
      s.q('#qx').onclick = s.close;
      s.q('#qs').onclick = async () => { const v = [...s.querySelectorAll('input:checked')].map(i => +i.value); if (await run(sb.from('staff').update({ projects: v.length ? v : null }).eq('id', d.id), 'تم')) s.close(); };
      return;
    }
    case 'saveBank': {
      const by = {}; app().querySelectorAll('[data-bank]').forEach(i => { (by[i.dataset.bank] = by[i.dataset.bank] || { code: i.dataset.bank })[i.dataset.k] = i.value.trim().replace(/\s/g, i.dataset.k === 'iban' ? '' : ' ') || null; });
      return run(sb.from('worker_bank').upsert(Object.values(by)), 'تم حفظ البنوك');
    }
    case 'csvMudad': case 'csvSlips': {
      const rows = [['الرمز', 'الاسم', 'الاسم بالإنجليزي', 'رقم الهوية/الإقامة', 'الجنسية', 'المهنة', ...(act === 'csvMudad' ? ['البنك', 'الآيبان'] : []), 'الراتب', 'أيام العمل', 'أيام ناقصة', 'غياب', 'إجازة', 'الساعات', 'الأساسي', 'أوفر تايم (ساعات)', 'أوفر تايم (مبلغ)', 'تسوية الشهر', 'مكافآت', 'خصومات', 'سلف', 'حساب النظام', 'المبلغ النهائي', 'التقييم', 'الحالة']];
      D.codes.filter(c => c.status !== 'free' && c.start_date).forEach(c => {
        const p = payOf(c), b = D.bank.find(x => x.code === c.code) || {}, s = D.slips.find(x => x.code === c.code);
        rows.push([c.code, c.name, c.name_en, c.iqama_no, c.nationality, c.profession, ...(act === 'csvMudad' ? [b.bank, b.iban] : []), c.salary, p.present, p.short, p.abs, p.lvDays, Math.round(hNum(p.ms) * 100) / 100, p.base, p.otH, p.otAmt, p.settle, p.bonus, p.ded, p.adv, p.system, p.final, s?.rating || p.grade, s?.status === 'approved' ? 'معتمد' : 'غير معتمد']);
      });
      return csvDownload(`${act === 'csvMudad' ? 'مدد' : 'رواتب'}-${A.ym}.csv`, rows);
    }
    case 'csvDays': case 'csvDaysExc': {
      const rows = [['التاريخ', 'الرمز', 'العامل', 'الحالة', 'البداية', 'النهاية', 'المعدة', 'العداد بداية', 'العداد نهاية', 'الساعات', 'أوفر تايم', 'العذر', 'قرار العذر']];
      activeCodes().forEach(c => payOf(c).days.filter(x => x.kind !== 'na' && x.kind !== 'pre' && (act === 'csvDays' || x.e)).forEach(x => rows.push([x.ds, c.code, c.name, { full: 'كامل', short: 'ناقص', none: 'بدون تسجيل', abs: 'غياب', sick: 'مرض', leave: 'إجازة', fri: 'جمعة', live: 'جاري', today: 'اليوم', susp: 'موقوف (جزاء)' }[x.kind] || x.kind, x.a?.in_at ? fT(x.a.in_at) : '', x.a?.out_at ? fT(x.a.out_at) : '', x.a?.equipment_id || '', x.a?.meter_in ?? '', x.a?.meter_out ?? '', hNum(x.h), hNum(x.ot), x.e?.text || '', x.e ? x.e.decision : ''])));
      return csvDownload(`أيام-${A.ym}${act === 'csvDaysExc' ? '-أعذار' : ''}.csv`, rows);
    }
    default: return aActField(act, d, el, ev, run);
    case 'backup': {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ at: new Date().toISOString(), data: D }, null, 1)], { type: 'application/json' })); a.download = `tahdeer-backup-${today}.json`; a.click(); return;
    }
  }
}
// تغيير صلاحية الموظف من القائمة
document.addEventListener('change', e => { const s = e.target.closest?.('[data-a2="role"]'); if (!s) return; sb.from('staff').update({ role: s.value }).eq('id', s.dataset.id).then(async r => { if (r.error) toast(friendly(r.error), true); else { toast('تم تغيير الصلاحية'); await aLoad(); aRender(true); } }); });
function friendly(e) {
  const m = errMsg(e);
  if (/codes_eq_shift_uq/.test(m)) return 'هذه المعدة عليها سائق في نفس الشفت';
  if (/duplicate key/.test(m)) return 'موجود مسبقاً';
  if (/row-level security|permission denied/i.test(m)) return 'ليس لديك صلاحية لهذا الإجراء';
  return m;
}

function editDay(code, ds) {
  const D = D_(), a = attOf(code, ds) || {}, c = cOf(code), tm = d => d ? new Date(d).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : '';
  const s = sheet(`<h3>${esc(c.name)} — ${ds}</h3><form id="df" class="frm">
    <label>الحالة<select name="st">${[['present', 'حضور'], ['manual', 'حضور يدوي'], ['absent', 'غياب'], ['leave', 'إجازة مدفوعة']].map(([k, l]) => `<option value="${k}" ${(a.status || 'manual') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>المعدة<select name="eq"><option value="">—</option>${D.equipment.map(e => `<option ${(a.equipment_id || c.equipment_id) === e.id ? 'selected' : ''}>${esc(e.id)}</option>`).join('')}</select></label>
    <label>وقت البداية<input name="in" type="time" value="${tm(a.in_at)}"></label><label>وقت النهاية<input name="out" type="time" value="${tm(a.out_at)}"></label>
    <label>عداد البداية<input name="mi" type="number" step="0.1" value="${a.meter_in ?? ''}" dir="ltr"></label><label>عداد النهاية<input name="mo" type="number" step="0.1" value="${a.meter_out ?? ''}" dir="ltr"></label>
    <label>أوفر تايم<select name="ot"><option value="">لم يسجل</option><option value="1" ${a.ot_claim ? 'selected' : ''}>سجل أوفر تايم</option></select></label>
    <label>ملاحظة الإدارة<input name="note" value="${esc(a.note || '')}"></label></form>
    <div class="row2"><button class="ghost" id="dx">إلغاء</button><button class="btn" id="ds">حفظ</button></div>${a.id && isMgr() ? '<button class="ghost xs red" id="dd">حذف السجل</button>' : ''}`, 'rtl');
  s.q('#dx').onclick = s.close;
  s.q('#ds').onclick = async () => {
    const f = s.q('#df').elements, o = { status: f.st.value, note: f.note.value || null, equipment_id: f.eq.value || null, meter_in: f.mi.value === '' ? null : +f.mi.value, meter_out: f.mo.value === '' ? null : +f.mo.value, ot_claim: f.ot.value === '1' };
    o.in_at = f.in.value ? at(ds, f.in.value).toISOString() : null;
    o.out_at = f.out.value ? (() => { let x = at(ds, f.out.value); if (o.in_at && x < new Date(o.in_at)) x = at(addDays(ds, 1), f.out.value); return x.toISOString(); })() : null;
    if (o.status === 'present' && !a.id) o.status = 'manual';
    const r = await (a.id ? sb.from('attendance').update(o).eq('id', a.id) : sb.from('attendance').insert({ ...o, code, day: ds, project_id: c.project_id }));
    if (r.error) return toast(friendly(r.error), true);
    if (!c.start_date && o.in_at) await sb.from('codes').update({ start_date: ds }).eq('code', code);
    s.close(); toast('تم الحفظ'); await aLoad(); aRender(true);
  };
  s.q('#dd') && (s.q('#dd').onclick = async () => { if (!confirm('حذف سجل هذا اليوم؟')) return; const r = await sb.from('attendance').delete().eq('id', a.id); if (r.error) return toast(friendly(r.error), true); s.close(); await aLoad(); aRender(true); });
}

function printSlip(code) {
  const D = D_(), c = cOf(code), p = payOf(c), s = D.slips.find(x => x.code === code) || {}, items = D.items.filter(i => i.code === code);
  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تمشيط ${esc(c.name)} ${A.ym}</title><style>body{font-family:Tahoma,sans-serif;padding:20px;max-width:900px;margin:auto;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:10px}td,th{border:1px solid #999;padding:4px 6px;text-align:right}th{background:#eee}.t{font-size:16px;font-weight:bold;background:#f0fdf4}h2{margin:0}</style></head><body>
  <h2>${esc(st().company)} — تمشيط شهر ${A.ym}</h2><p>العامل: <b>${esc(c.name)}</b> ${esc(c.name_en || '')} · الرمز ${c.code} · الهوية ${esc(c.iqama_no || '—')} · ${esc(c.nationality || '')} · ${esc(c.profession || '')} · المعدة ${esc(c.equipment_id || '—')} · بداية العمل ${c.start_date || '—'}</p>
  <table><tr><th>البند</th><th>القيمة</th></tr><tr><td>أيام العمل / ناقصة / غياب / إجازة</td><td>${p.present} / ${p.short} / ${p.abs} / ${p.lvDays}</td></tr><tr><td>مجموع الساعات</td><td>${hT(p.ms)}</td></tr><tr><td>التقييم</td><td>${esc(s.rating || p.grade)} (${p.pct}%)</td></tr>
  <tr><td>الأساسي</td><td>${money(p.base)}</td></tr><tr><td>الأوفر تايم (${p.otH} ساعة)</td><td>+${money(p.otAmt)}</td></tr>${p.settle ? `<tr><td>تسوية الشهر الثابت</td><td>${money(p.settle)}</td></tr>` : ''}
  ${items.map(i => `<tr><td>${{ bonus: 'مكافأة', deduction: 'خصم', advance: 'سلفة' }[i.kind]}: ${esc(i.reason)}</td><td>${i.kind === 'bonus' ? '+' : '−'}${money(i.amount)}</td></tr>`).join('')}
  ${D.advs.filter(a => a.code === code && a.month === A.ym && a.status === 'approved').map(a => `<tr><td>سلفة</td><td>−${money(a.amount)}</td></tr>`).join('')}
  <tr><td>حساب النظام</td><td>${money(p.system)}</td></tr><tr class="t"><td>المبلغ النهائي ${s.final_amount != null ? '(يدوي: ' + esc(s.final_reason || '') + ')' : ''}</td><td>${money(p.final)} ريال</td></tr><tr><td>الحالة</td><td>${s.status === 'approved' ? 'معتمد ' + (s.approved_at ? rDate(s.approved_at) : '') : 'غير معتمد'}</td></tr></table>
  <table><tr><th>التاريخ</th><th>اليوم</th><th>الدوام</th><th>المعدة</th><th>الساعات</th><th>أوفر تايم</th><th>المستحق</th><th>العذر</th></tr>${p.days.filter(x => x.kind !== 'na' && x.kind !== 'pre').map(x => `<tr><td>${x.icon} ${x.ds}</td><td>${new Date(x.ds + 'T12:00:00Z').toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'long' })}</td><td>${x.a?.in_at ? fT(x.a.in_at) + ' – ' + (x.a.out_at ? fT(x.a.out_at) : '') : x.lv ? 'إجازة' : ''}</td><td>${esc(x.a?.equipment_id || '')}</td><td>${x.h ? hNum(x.h) : ''}</td><td>${x.ot ? hNum(x.ot) : ''}</td><td>${x.kind === 'today' ? '' : money(x.amt + x.otAmt)}</td><td>${esc(x.e?.text || '')}${x.e ? ' (' + ({ pending: 'قيد المراجعة', full: 'يوم كامل', p75: '75%', half: 'نصف يوم', custom: money(x.e.amount), reject: 'مرفوض' }[x.e.decision]) + ')' : ''}</td></tr>`).join('')}</table>
  <p style="margin-top:36px">توقيع العامل: ____________ &nbsp;&nbsp; المحاسب: ____________ &nbsp;&nbsp; الإدارة: ____________</p><script>print()<\/script></body></html>`);
  w.document.close();
}

/* ---------- استرجاع تسجيلات ما وصلت: صورة السيلفي وصلت للتخزين لكن سجل الحضور ما انحفظ ---------- */
const isStaffW = () => ['owner', 'supervisor'].includes(role()) || isMgr();
function orphBox() {
  const o = A.orph;
  let h = `<section class="card"><h3>📷 تسجيلات ما وصلت</h3><p class="mut sm">لو عامل سجّل حضوره وما ظهر هنا، اضغط «افحص». يدوّر على صور السيلفي اللي وصلت بدون سجل حضور، وتقدر تعتمدها بوقتها الصحيح.</p>
    <button class="btn xs" onclick="orphScan()" ${o === 'busy' ? 'disabled' : ''}>${o === 'busy' ? 'جاري الفحص…' : 'افحص آخر ٣ أيام'}</button>`;
  if (Array.isArray(o)) {
    h += o.length ? o.map((x, i) => `<div class="li"><span>${thumb(x.path, 'th sm')} <b>${esc(cName(x.code))}</b> · ${x.day} · الساعة <b dir="ltr">${fT(x.at)}</b> · ${x.kind === 'in' ? 'بداية دوام' : x.kind === 'out' ? 'نهاية دوام' : 'مكررة'}</span>
      ${x.kind !== 'dup' ? `<button class="btn green xs" onclick="orphFix(${i})">${x.kind === 'in' ? 'اعتمده حضور' : 'اعتمده انصراف'}</button>` : '<small class="mut">موجود مسبقاً</small>'}</div>`).join('')
      + (o.some(x => x.kind !== 'dup') ? `<button class="btn xs" style="margin-top:8px" onclick="orphFixAll()">اعتماد الكل</button>` : '')
      : '<p class="tag green" style="margin-top:8px">ما فيه صور بدون تسجيل ✅</p>';
  }
  return h + '</section>';
}
async function orphScan() {
  A.orph = 'busy'; aRender(true);
  try {
    const today = rDate(), from = addDays(today, -3), out = [];
    const { data: att, error } = await sb.from('attendance').select('*').gte('day', addDays(from, -1)); if (error) throw error;
    const used = new Set(); (att || []).forEach(a => { if (a.in_photo) used.add(a.in_photo); if (a.out_photo) used.add(a.out_photo); });
    const yms = [...new Set([rYM(), from.slice(0, 7)])];
    const codes = D_().codes.filter(c => c.status !== 'free');
    for (const c of codes) for (const ym of yms) {
      const dir = `${c.code}/${ym}`, { data: fl } = await sb.storage.from('media').list(dir, { limit: 1000 });
      for (const f of fl || []) {
        if (!/-photo\.(jpg|jpeg|png)$/i.test(f.name)) continue;
        const path = `${dir}/${f.name}`, ts = +f.name.split('-')[0]; if (used.has(path) || !ts) continue; used.add(path);
        const at = new Date(ts), sh = shiftOf(c, D_().shifts); let day = rDate(at);
        if (sh.kind === 'night' && +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(at) < 12) day = addDays(day, -1);
        if (day < from) continue;
        out.push({ code: c.code, path, at: at.toISOString(), day });
      }
    }
    out.sort((a, b) => a.at < b.at ? -1 : 1);
    const rows = (att || []).map(a => ({ ...a }));
    for (const x of out) {
      const a = rows.find(r => r.code === x.code && r.day === x.day);
      if (!a) { x.kind = 'in'; rows.push({ code: x.code, day: x.day, in_at: x.at, out_at: null }); }
      else if (!a.out_at && x.at > a.in_at) { x.kind = 'out'; a.out_at = x.at; }
      else x.kind = 'dup';
    }
    A.orph = out;
  } catch (e) { A.orph = null; toast(friendly(e), true); }
  aRender(true);
}
async function orphFix(i, quiet) {
  const x = A.orph[i]; if (!x || x.done || x.kind === 'dup') return true;
  const c = D_().codes.find(z => z.code === x.code) || {}, sh = shiftOf(c, D_().shifts);
  const r = x.kind === 'in'
    ? await sb.from('attendance').insert({ code: x.code, day: x.day, in_at: x.at, in_photo: x.path, status: 'present', shift: sh.kind, shift_id: c.shift_id || null, project_id: c.project_id || null, equipment_id: c.equipment_id || null, note: 'استُرجع من صورة التسجيل' })
    : await sb.from('attendance').update({ out_at: x.at, out_photo: x.path }).eq('code', x.code).eq('day', x.day).is('out_at', null);
  if (r.error) { toast(friendly(r.error), true); return false; }
  x.done = 1; x.kind = 'dup';
  if (!quiet) { toast('تم الاعتماد ✅'); await aLoad(); aRender(true); }
  return true;
}
async function orphFixAll() {
  if (!confirm('اعتماد كل التسجيلات بوقت صورها؟')) return;
  let n = 0; for (let i = 0; i < A.orph.length; i++) { if (A.orph[i].kind !== 'dup') { if (!await orphFix(i, true)) break; n++; } }
  toast(`تم اعتماد ${n} تسجيل ✅`); await aLoad(); aRender(true);
}
