/* تحضير v2 — تطبيق العامل */
'use strict';
const W = { tab: 'home', att: [], stops: [], excuses: [], leaves: [], msgs: [], advs: [], docs: [], shifts: [], wins: [], eqs: [], proj: null, jobs: [], custody: [], warns: [], maint: [] };

function langBar() {
  return `<div class="lg">${[['ar', 'عربي'], ['en', 'EN'], ['ur', 'اردو'], ['ps', 'پښتو']].map(([x, l]) => `<button data-lang="${x}" class="${S.lang === x ? 'on' : ''}" lang="${x}">${l}</button>`).join('')}</div>`;
}
function bindLang(re) {
  app().querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { S.lang = b.dataset.lang; localStorage.setItem('tz-lang', S.lang); re(); });
}
const setDir = () => { const T = t(); document.documentElement.dir = T.dir; document.documentElement.lang = S.lang; };
const helpBtn = key => `<button class="help" data-help="${key}">❔ ${esc(t().helpBtn)}</button>`;
function bindHelp(root) {
  root.querySelectorAll('[data-help]').forEach(b => b.onclick = () => {
    const T = t(), txt = T.help[b.dataset.help] || '';
    const el = sheet(`<h3>❔</h3><p class="big2">${esc(txt)}</p><div class="row2"><button class="ghost" id="hl">${esc(T.listen)}</button><button class="btn" id="hc">${esc(T.close)}</button></div>`, T.dir);
    el.q('#hl').onclick = () => speak(txt); el.q('#hc').onclick = () => { speechSynthesis.cancel?.(); el.close(); };
  });
}

/* ---------- دخول العامل (الكود مربوط بجهاز واحد) ---------- */
function workerLogin(err) {
  const T = t(); setDir();
  app().innerHTML = `<div class="login fade">
    <div class="hero">${brandStripe()}<div class="blogo">${logoWord(50)}</div><b class="bname">${S.lang === 'ar' ? BRAND.ar : BRAND.en + ' ' + BRAND.en2}</b><h1>${esc(T.app)}</h1>${langBar()}</div>
    <form class="card" id="lf">
      <label for="code">${esc(T.codeL)}</label>
      <input id="code" inputmode="numeric" autocomplete="off" maxlength="8" class="codein" dir="ltr" placeholder="••••••••">
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <button class="btn big" id="lb">${esc(T.login)}</button>
    </form>
    <a class="adminlink" href="#admin">${esc(T.admin)}</a>
  </div>`;
  bindLang(() => workerLogin());
  const inp = $('#code'); inp.oninput = () => inp.value = toLatin(inp.value).replace(/\D/g, '').slice(0, 8); inp.focus();
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const c = toLatin(inp.value).replace(/\D/g, '');
    if (c.length !== 8) return workerLogin(T.bad);
    $('#lb').disabled = true; $('#lb').textContent = T.sending;
    const email = c + '@' + DOMAIN, key = 'tz-cred-' + c;
    let pw = localStorage.getItem(key), r;
    if (pw) r = await sb.auth.signInWithPassword({ email, password: pw });
    if (!pw || (r.error && /invalid/i.test(errMsg(r.error)))) {
      r = await sb.auth.signInWithPassword({ email, password: legacyPass(c) });   // الحسابات القديمة
      if (r.error && /invalid/i.test(errMsg(r.error))) {
        pw = randPass(); localStorage.setItem(key, pw);
        r = await sb.auth.signUp({ email, password: pw });
        if (r.error && /already|registered|exists/i.test(errMsg(r.error))) return workerLogin(T.bound);
      }
    }
    if (r.error || !r.data.session) return workerLogin(isNetErr(r.error) ? T.netErr : T.bad2);
    boot();
  };
}

/* ---------- تشغيل ---------- */
async function wStart() {
  const uid = S.session.user.id;
  const [c, s] = await Promise.all([sb.from('codes').select('*').eq('user_id', uid).maybeSingle(), sb.from('settings').select('*').eq('id', 1).maybeSingle()]);
  if (c.error && isNetErr(c.error)) {
    const k = JSON.parse(localStorage.getItem('tz-me') || 'null');
    if (k) { S.me = k.me; S.st = k.st; Object.assign(W, JSON.parse(localStorage.getItem('tz-wcache') || '{}')); await qLoad(); return wRoute(); }
  }
  if (!c.data || c.data.status !== 'active') { await sb.auth.signOut(); S.session = null; return workerLogin(t().locked); }
  S.me = c.data; S.st = s.data;
  if (S.me.lang && !localStorage.getItem('tz-lang')) S.lang = S.me.lang;
  localStorage.setItem('tz-me', JSON.stringify({ me: S.me, st: S.st }));
  onFlushed = () => wRefresh();
  await qLoad();
  if (!S.me.terms_at || !S.me.profile_done) return wRoute();
  await wRefresh(true); flush();
}
function wRoute() {
  if (!S.me.terms_at) return wTerms();
  if (!S.me.profile_done) return wProfile();
  wRender();
}
async function wRefresh(first) {
  if (!S.me) return;
  const c = S.me.code, from = addDays(rYM() + '-01', -35);
  try {
    const q = (tb, f) => f(sb.from(tb).select('*'));
    const rs = await Promise.all([
      sb.from('codes').select('*').eq('code', c).maybeSingle(),
      q('attendance', x => x.eq('code', c).gte('day', from).order('day')),
      q('stops', x => x.eq('code', c).gte('day', from).order('started_at')),
      q('excuses', x => x.eq('code', c).gte('day', from)),
      q('leaves', x => x.eq('code', c)),
      q('messages', x => x.eq('code', c).order('created_at', { ascending: false }).limit(40)),
      q('advances', x => x.eq('code', c).order('created_at', { ascending: false }).limit(20)),
      q('documents', x => x.eq('code', c).order('created_at', { ascending: false })),
      q('shifts', x => x), q('ot_windows', x => x.gte('to_day', rDate())), q('equipment', x => x),
      S.me.project_id ? sb.from('projects').select('*').eq('id', S.me.project_id).maybeSingle() : Promise.resolve({ data: null }),
      q('jobs', x => x.gte('day', from).order('created_at', { ascending: false }).limit(300)),
      q('custody', x => x.eq('code', c).order('given_day', { ascending: false })),
      q('warnings', x => x.eq('code', c).order('day', { ascending: false })),
      sb.rpc('maint_status')
    ]);
    const bad = rs.find(r => r.error); if (bad) throw bad.error;
    if (rs[0].data) S.me = rs[0].data;
    if (S.me.status !== 'active') { await sb.auth.signOut(); S.session = null; return workerLogin(t().locked); }
    [, W.att, W.stops, W.excuses, W.leaves, W.msgs, W.advs, W.docs, W.shifts, W.wins, W.eqs] = rs.map(r => r.data || []);
    W.proj = rs[11].data; W.jobs = rs[12].data || []; W.custody = rs[13].data || []; W.warns = rs[14].data || []; W.maint = rs[15].data || [];
    localStorage.setItem('tz-me', JSON.stringify({ me: S.me, st: S.st }));
    localStorage.setItem('tz-wcache', JSON.stringify({ att: W.att, stops: W.stops, excuses: W.excuses, leaves: W.leaves, msgs: W.msgs, advs: W.advs, docs: W.docs, shifts: W.shifts, wins: W.wins, eqs: W.eqs, proj: W.proj, jobs: W.jobs, custody: W.custody, warns: W.warns, maint: W.maint }));
    W.msgs.filter(x => x.from_staff && !x.read_at).forEach(x => sb.from('messages').update({ read_at: new Date().toISOString() }).eq('id', x.id));
  } catch (e) {
    if (first) Object.assign(W, JSON.parse(localStorage.getItem('tz-wcache') || '{}'));
  }
  wRoute();
}

/* ---------- الشروط والأحكام ---------- */
function wTerms() {
  const T = t(), s = st(), sal = +(S.me.salary || s.salary), day = r2(sal / 30), hr = r2(day / s.std_hours);
  setDir();
  const fill = x => x.replace(/{sal}/g, money(sal)).replace(/{day}/g, money(day)).replace(/{hr}/g, money(hr)).replace(/{std}/g, s.std_hours).replace(/{ot}/g, s.ot_rate);
  app().innerHTML = `<div class="login fade wide"><div class="hero"><div class="logo">${ICON.logo}</div><h1>${esc(T.hello)} 👋</h1>${langBar()}</div>
    <section class="card"><h2>${esc(T.termsT)}</h2><ol class="terms">${T.terms.map(x => `<li>${esc(fill(x))}</li>`).join('')}</ol>
    <button class="ghost sm" id="tl">${esc(T.listen)}</button>
    <label class="agree"><input type="checkbox" id="ta"> <b>${esc(T.termsAgree)}</b></label>
    <button class="btn big" id="tn" disabled>${esc(T.next)}</button><p class="err" hidden></p></section></div>`;
  bindLang(wTerms);
  $('#tl').onclick = () => speak(T.terms.map(fill).join('. '));
  $('#ta').onchange = e => $('#tn').disabled = !e.target.checked;
  $('#tn').onclick = async () => {
    $('#tn').disabled = true;
    const { error } = await sb.rpc('worker_profile', { p: { terms: true, lang: S.lang } });
    if (error) { $('.err').textContent = isNetErr(error) ? T.netErr : errMsg(error); $('.err').hidden = false; $('#tn').disabled = false; return; }
    S.me.terms_at = new Date().toISOString(); speechSynthesis.cancel?.(); wRoute();
  };
}

/* ---------- تسجيل بيانات العامل (مع حفظ المسودة) ---------- */
function wProfile() {
  const T = t(), me = S.me, dk = 'tz-draft-' + me.code;
  const d = Object.assign({ name: me.name || '', iqama_no: me.iqama_no || '', phone: me.phone || '', nationality: me.nationality || '', profession: me.profession || '', iqama_exp: me.iqama_exp || '', license_exp: me.license_exp || '' }, JSON.parse(localStorage.getItem(dk) || '{}'));
  const saveDraft = () => { try { localStorage.setItem(dk, JSON.stringify(d)); } catch (e) { } };
  setDir();
  const fld = (k, label, attrs = '', req = true) => `<label class="fl">${esc(label)} ${req ? '' : `<small class="mut">${esc(T.optional)}</small>`}<input data-k="${k}" value="${esc(d[k])}" ${attrs}><small class="ferr" data-e="${k}"></small></label>`;
  const ph = (k, label) => `<div class="fl">${esc(label)} <small class="mut">${esc(T.optional)}</small><button type="button" class="ghost phb" data-ph="${k}">${d[k] ? `<img src="${d[k]}" alt="">` : '📷 ' + esc(T.pick)}</button></div>`;
  app().innerHTML = `<div class="login fade wide"><div class="hero"><h1>${esc(T.profT)}</h1>${langBar()}</div>
    <form class="card frm1" id="pf" novalidate>
      ${fld('name', T.fName, 'autocomplete="name"')}
      ${fld('iqama_no', T.fId, 'inputmode="numeric" maxlength="10" dir="ltr"')}
      ${fld('phone', T.fPhone, 'inputmode="tel" dir="ltr" placeholder="05xxxxxxxx"')}
      ${fld('nationality', T.fNat)}
      ${fld('profession', T.fProf)}
      ${fld('iqama_exp', T.fIqExp, 'type="date"')}
      ${fld('license_exp', T.fLicExp, 'type="date"', false)}
      ${ph('iqPh', T.fIqPh)}${ph('licPh', T.fLicPh)}
      <p class="err" hidden></p>
      <button class="btn big" id="ps">${esc(T.save)}</button>
    </form></div>`;
  bindLang(() => { saveDraft(); wProfile(); });
  const check = k => {
    const v = d[k] || '', e = app().querySelector(`[data-e="${k}"]`); let m = '';
    if (k === 'iqama_no') m = !v ? T.req : /^[12]\d{9}$/.test(v) ? '' : T.idErr;
    else if (k === 'phone') m = !v ? T.req : /^05\d{8}$/.test(normPhone(v)) ? '' : T.phoneErr;
    else if (k === 'license_exp') m = '';
    else m = v.trim() ? '' : T.req;
    if (e) e.textContent = m; return !m;
  };
  app().querySelectorAll('[data-k]').forEach(i => i.oninput = () => {
    const k = i.dataset.k;
    if (k === 'iqama_no') i.value = toLatin(i.value).replace(/\D/g, '').slice(0, 10);
    if (k === 'phone') i.value = toLatin(i.value).replace(/[^\d+\s]/g, '');
    d[k] = i.value; saveDraft(); check(k);
  });
  app().querySelectorAll('[data-ph]').forEach(b => b.onclick = async () => { const v = await pickImage(); if (!v) return; d[b.dataset.ph] = v; saveDraft(); b.innerHTML = `<img src="${v}" alt="">`; });
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    const ok = ['name', 'iqama_no', 'phone', 'nationality', 'profession', 'iqama_exp'].map(check).every(Boolean);
    if (!ok) return;
    const err = $('.err'); err.hidden = true; $('#ps').disabled = true; $('#ps').textContent = T.sending;
    try {
      const ym = rYM(), now = Date.now();
      for (const [k, kind, exp] of [['iqPh', 'iqama', d.iqama_exp], ['licPh', 'license', d.license_exp]]) {
        if (!d[k]) continue;
        const path = await up(`${me.code}/docs/${now}-${kind}.${extOf(d[k])}`, d[k]);
        const r = await sb.from('documents').insert({ code: me.code, kind, path, expiry: exp || null }); if (r.error) throw r.error;
      }
      const { error } = await sb.rpc('worker_profile', { p: { name: d.name.trim(), iqama_no: d.iqama_no, phone: normPhone(d.phone), nationality: d.nationality, profession: d.profession, iqama_exp: d.iqama_exp, license_exp: d.license_exp, lang: S.lang, done: true } });
      if (error) throw error;
      localStorage.removeItem(dk);
      Object.assign(S.me, { name: d.name.trim(), profile_done: true });
      await wRefresh(true); flush();
    } catch (x) { err.textContent = isNetErr(x) ? T.netErr : errMsg(x); err.hidden = false; $('#ps').disabled = false; $('#ps').textContent = T.save; }
  };
}

/* ---------- دمج البيانات غير المرسلة ---------- */
function wView() {
  const att = W.att.map(a => ({ ...a })), stops = W.stops.map(s => ({ ...s })), excuses = W.excuses.map(e => ({ ...e })), leaves = W.leaves.map(l => ({ ...l }));
  for (const op of QCACHE) {
    if (op.t === 'in' && !att.some(a => a.day === op.day)) att.push({ day: op.day, in_at: op.at, status: 'present', meter_in: op.meter, project_id: S.me.project_id, pend: 1, ot_claim: false });
    if (op.t === 'out') { const a = att.find(a => a.day === op.day); if (a && !a.out_at) { a.out_at = op.at; a.meter_out = op.meter; a.pend = 1; } }
    if (op.t === 'ot') { const a = att.find(a => a.day === op.day); if (a) a.ot_claim = op.v; }
    if (op.t === 'stop') stops.push({ day: op.day, started_at: op.at, reason: op.reason, pend: 1 });
    if (op.t === 'stopEnd') { const s = stops.find(s => (op.sid && s.id === op.sid) || s.started_at === op.start); if (s) s.ended_at = op.at; }
    if (op.t === 'excuse') { const e = excuses.find(e => e.day === op.day); if (e) Object.assign(e, { text: op.text, pend: 1 }); else excuses.push({ day: op.day, kind: op.kind, text: op.text, decision: 'pending', report_path: op.files?.report ? 'pending' : null, pend: 1 }); }
    if (op.t === 'report') { const e = excuses.find(e => e.id === op.eid); if (e) e.report_path = 'pending'; }
    if (op.t === 'annual') leaves.push({ kind: 'annual', status: 'requested', from_day: addDays(rDate(), 1), pend: 1 });
  }
  return { att, stops, excuses, leaves };
}
function shiftDay(sh) {
  const d = rDate();
  return sh.kind === 'night' && rHour() < 12 ? addDays(d, -1) : d;
}
function myEq(ds) {
  const me = S.me, id = me.temp_day === ds && me.temp_equipment ? me.temp_equipment : me.equipment_id;
  return id ? (W.eqs.find(e => e.id === id) || { id }) : null;
}

/* ---------- الواجهة الرئيسية ---------- */
function wRender() {
  const T = t(), me = S.me; setDir();
  const v = wView(), sh = shiftOf(me, W.shifts), eq = myEq(shiftDay(sh));
  if (W.tab === 'jobs' && !me.is_tech) W.tab = 'home';
  const body = W.tab === 'month' ? wMonth(v, sh) : W.tab === 'inbox' ? wInboxField() + wInbox() : W.tab === 'docs' ? wDocs() + wDocsField() : W.tab === 'jobs' ? wJobs() : wHome(v, sh, eq);
  const unread = W.msgs.filter(m => m.from_staff && !m.read_at).length;
  const expSoon = [me.iqama_exp, me.license_exp].some(d => d && daysTo(d) <= 30);
  app().innerHTML = `<div class="wk">
    ${brandStripe()}<header class="whead"><div><h2>${esc(T.hello)} ${esc((me.name || '').split(' ')[0])}</h2>
      <small>${esc(sh.name)} · ${fTT(sh.start, S.lang)} – ${fTT(sh.end, S.lang)}</small>
      <small dir="ltr">#${esc(me.code)}${eq ? ' · ' + esc(eq.id) + (eq.plate ? ' · ' + esc(eq.plate) : '') : ''}${W.proj ? ' · ' + esc(W.proj.name) : ''}</small></div>
      <div class="hr">${langBar()}<button class="ghost sm" id="lo">${esc(T.logout)}</button></div></header>
    ${!navigator.onLine ? `<div class="bar warn">${esc(T.offl)}</div>` : ''}
    ${QCACHE.length ? `<div class="bar">⏳ ${esc(T.q.replace('{n}', QCACHE.length))}</div>` : ''}
    ${QCACHE.some(o => o.err) ? `<div class="card" style="margin:12px;background:#FBE3E1;border-color:#f3c4bf;color:#8f2a20"><b>⚠ ${esc(QFAIL[S.lang] || QFAIL.ar)}</b><br><small dir="auto">${esc(QCACHE.find(o => o.err).err)}</small><br><button class="btn red xs" id="qre" style="margin-top:8px">↻ ${esc(QRETRY[S.lang] || QRETRY.ar)}</button></div>` : ''}
    <main class="wbody fade">${body}</main>
    <nav class="tabs ${me.is_tech ? 't5' : 't4'}">${[['home', ICON.home], ...(me.is_tech ? [['jobs', ICON.wrench]] : []), ['month', ICON.cal], ['inbox', ICON.chat], ['docs', ICON.doc]].map(([k, i]) =>
      `<button data-tab="${k}" class="${W.tab === k ? 'on' : ''}">${i}<span>${esc(T.tabs[k])}</span>${k === 'inbox' && unread + unackW() ? `<b class="dot">${unread + unackW()}</b>` : ''}${k === 'jobs' && openJobs().length ? `<b class="dot">${openJobs().length}</b>` : ''}${k === 'docs' && expSoon ? '<b class="dot">!</b>' : ''}</button>`).join('')}</nav>
  </div>`;
  bindLang(wRender); bindHelp(app());
  app().querySelector('#qre')?.addEventListener('click', async () => { await flush(); wRender(); });
  $('#lo').onclick = logout;
  app().querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { W.tab = b.dataset.tab; wRender(); window.scrollTo(0, 0); });
  app().querySelectorAll('[data-act]').forEach(b => b.onclick = () => wAct(b.dataset.act, b.dataset));
  const ot = $('#otc'); if (ot) ot.onchange = () => { enqueue({ t: 'ot', day: ot.dataset.day, v: ot.checked }); setTimeout(wRender, 50); };
  if (W.tab === 'inbox') bindInbox();
  bindField();
  signMedia(app());
  clearInterval(W.tick); W.tick = setInterval(() => { if (S.kind === 'worker' && $('#live') && !document.querySelector('.ov')) wRender(); }, 60000);
}

function wHome(v, sh, eq) {
  const T = t(), lg = S.lang, s = st(), me = S.me, ds = shiftDay(sh), today = rDate();
  const a = v.att.find(x => x.day === ds), prevOpen = v.att.find(x => !x.out_at && x.in_at && x.day < ds && x.day >= addDays(ds, -1));
  const open = v.stops.find(x => !x.ended_at && x.day >= addDays(ds, -1));
  const exToday = v.excuses.find(e => e.day === today);
  const lvNow = leaveOn(v.leaves, today), lvReq = v.leaves.find(l => l.status === 'requested');
  const std = s.std_hours * H, daily = r2(+(me.salary || s.salary) / 30);
  let html = wHomeField();
  // تنبيهات الوثائق (أحمر يومي قبل 30 يوم)
  [['iqama_exp', T.fIqExp], ['license_exp', T.fLicExp]].forEach(([k, l]) => { if (me[k] && daysTo(me[k]) <= 30) html += `<div class="bar bad">⚠ ${esc(l)}: ${daysTo(me[k]) < 0 ? esc(T.expd) : esc(T.expIn.replace('{n}', daysTo(me[k])))} <button class="ghost xs" data-tab-go="docs" onclick="W.tab='docs';wRender()">${esc(T.docUpd)}</button></div>`; });
  // تنبيه الأوفر تايم المعتمد
  const win = otWindowFor(W.wins, me.project_id, ds);
  if (win) html += `<div class="bar ok">🌙 ${esc(T.otUntil.replace('{t}', fTT(win.until_t, lg)))}${win.note ? '<br>' + esc(win.note) : ''}</div>`;
  // تقارير طبية ناقصة
  v.excuses.filter(e => e.kind === 'sick' && !e.report_path).forEach(e => html += `<div class="card warnc"><b>🩺 ${esc(T.repNeed)}</b> <small class="mut">${e.day}</small><button class="btn big" data-act="report" data-eid="${e.id || ''}" data-day="${e.day}">📎 ${esc(T.attachRep)}</button></div>`);
  // دوام مفتوح من أمس
  if (prevOpen) html += `<div class="card warnc"><b>⏳ ${prevOpen.day} — ${fT(prevOpen.in_at, lg)}</b><button class="btn dark big" data-act="out" data-day="${prevOpen.day}">${ICON.cam}${esc(T.checkOut)}</button></div>`;
  if (lvNow) html += `<section class="card state done"><div class="pill">🌴 ${esc(T.onLeave)}</div><p class="mut">${lvNow.from_day}${lvNow.to_day ? ' → ' + lvNow.to_day : ''}</p></section>`;
  else if (!a) {
    const okWin = inWindow(sh) || me.late_ok_day === ds;
    if (eq && eq.status === 'broken' && !(me.temp_day === ds)) html += `<div class="bar bad">🔧 ${esc(T.truckBroken)}</div>`;
    else if (!eq) html += `<div class="bar warn">${esc(T.noTruck)}</div>`;
    if (exToday) html += `<section class="card state done"><div class="pill">${exToday.kind === 'sick' ? '🩺' : '✕'} ${esc(T.absT)}</div><p>${esc(exToday.text || '')}</p>${exStatus(exToday)}</section>`;
    else if (okWin) html += `<section class="hero2"><button class="ring" data-act="in">${ICON.cam}<span>${esc(T.checkIn)}</span></button><p class="mut">${esc(T.tapIn)}</p></section>`;
    else html += `<section class="card state done"><div class="pill">🔒 ${esc(T.closed)}</div><p>${esc(T.opensAt.replace('{a}', fTT(openAt(sh), lg)).replace('{b}', fTT(sh.last_in, lg)))}</p><p class="mut sm">${esc(T.viewOnly)}</p></section>`;
    if (!exToday) html += `<button class="ghost wide" data-act="absent">✕ ${esc(T.notWorked)}</button>`;
  } else {
    const wk = netMs(a, sh, v.stops), end = shiftEnd(ds, sh), left = end - Date.now();
    const ex = Math.max(0, wk - std), F = isFri(ds);
    html += `<section class="card state ${a.out_at ? 'done' : open ? 'stop' : 'on'}">
      <div class="pill">${a.out_at ? esc(T.doneDay) : open ? esc(T.stopped) : esc(T.working)}${a.pend ? ' · ⏳' : ''}</div>
      <div class="big" ${a.out_at ? '' : 'id="live"'}>${hT(wk, lg)}</div><div class="mut">${esc(T.wk)}</div>
      <div class="grid3">
        <div><small>${esc(T.inAt)}</small><b>${fT(a.in_at, lg)}</b></div>
        <div><small>${esc(T.outAt)}</small><b>${a.out_at ? fT(a.out_at, lg) : '—'}</b></div>
        <div><small>${a.out_at ? esc(T.shiftH) : left >= 0 ? esc(T.left) : esc(T.extra)}</small><b>${a.out_at ? s.std_hours + ' ' + (HU[lg] || HU.ar)[0] : hT(Math.abs(left), lg)}</b></div>
      </div>
      ${a.meter_in != null ? `<p class="mut sm">🔢 ${a.meter_in}${a.meter_out != null ? ' → ' + a.meter_out : ''}</p>` : ''}
      ${!a.out_at ? `<div class="prog"><i style="width:${Math.min(100, wk / std * 100)}%"></i></div>` : ''}
    </section>`;
    if (!F && (!a.out_at || a.ot_claim)) html += `<label class="card otbox"><input type="checkbox" id="otc" data-day="${ds}" ${a.ot_claim ? 'checked' : ''} ${a.out_at ? 'disabled' : ''}> <b>🌙 ${esc(T.otToggle)}</b>
      ${a.ot_claim && ex > 0 ? `<div class="otc">${esc(T.otNow.replace('{h}', hT(ex, lg)).replace('{sar}', money(hNum(ex) * s.ot_rate)))}</div>` : ''}</label>`;
    if (F && wk > 0) html += `<div class="card otbox"><b>☆🌙 ${esc(T.otNow.replace('{h}', hT(wk, lg)).replace('{sar}', money(hNum(wk) * s.ot_rate)))}</b></div>`;
    if (!a.out_at) {
      if (open) html += `<div class="card warnc"><b>${esc(T.openStop)} ${fT(open.started_at, lg)}</b> — ${esc(T.r[open.reason] || open.reason)}
          <button class="btn green big" data-act="stopEnd" data-sid="${open.id || ''}" data-start="${esc(open.started_at)}">${esc(T.endStop)}</button></div>`;
      else html += `<div class="row2"><button class="btn amber" data-act="stop">${ICON.pause}${esc(T.stop)}</button><button class="btn dark" data-act="out" data-day="${ds}">${ICON.cam}${esc(T.checkOut)}</button></div>`;
    } else {
      const e = v.excuses.find(x => x.day === ds);
      if (!F && wk < std - 5 * 6e4) html += e ? `<div class="card sm"><b>${esc(T.excuse)}</b>: ${esc(e.text || '🎤')} ${exStatus(e)}</div>` : `<button class="btn red big" data-act="short" data-day="${ds}" data-h="${wk}">⚠ ${esc(T.shortH)}</button>`;
    }
  }
  const todays = v.stops.filter(x => x.day === ds);
  if (todays.length) html += `<h3>${esc(T.stop)}</h3>` + todays.map(x => `<div class="card sm"><b>${esc(T.r[x.reason] || x.reason)}</b> <small class="mut">${fT(x.started_at, lg)} – ${x.ended_at ? fT(x.ended_at, lg) : '…'}</small></div>`).join('');
  html += wFieldBtns();
  if (me.sponsored && !lvNow) html += lvReq ? `<p class="mut sm center">🌴 ${esc(T.leaveReq)}</p>` : `<button class="ghost wide sm2" data-act="annual">🌴 ${esc(T.annualBtn)}</button>`;
  return html + helpBtn('home');
}
function exStatus(e) {
  const T = t();
  if (!e || e.decision === 'pending') return `<span class="tag amber">${esc(T.exP)}</span>`;
  return e.decision === 'reject' ? `<span class="tag red">${esc(T.exR)}</span>` : `<span class="tag green">${esc(T.exA)}</span>`;
}

function wMonth(v, sh) {
  const T = t(), lg = S.lang, ym = W.ym || rYM(), s = st();
  const p = payCalc(S.me, ym, { att: v.att, stops: v.stops, excuses: v.excuses, leaves: v.leaves, shifts: W.shifts, wins: W.wins, advs: [], items: [], warns: W.warns });
  const opts = [0, 1, 2].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return rYM(d); });
  const rows = p.days.filter(d => d.ds <= rDate()).map(d => {
    const wd = lg === 'ps' ? ['اتوار', 'ګل', 'نهه', 'شورو', 'زیارت', 'جمعه', 'خالي'][new Date(d.ds + 'T12:00:00Z').getUTCDay()] : new Date(d.ds + 'T12:00:00Z').toLocaleDateString(lg === 'en' ? 'en-US' : lg === 'ur' ? 'ur' : 'ar-SA-u-nu-latn-ca-gregory', { weekday: 'short' });
    const icon = d.kind === 'na' || d.kind === 'pre' ? '·' : d.kind === 'today' ? '…' : d.icon;
    return `<div class="drow ${d.fri ? 'fri' : ''}"><span class="ic">${icon}</span><span class="dn">${+d.ds.slice(8)}</span><span class="mut">${wd}</span>
      <span>${d.a?.in_at ? fT(d.a.in_at, lg) + ' – ' + (d.a.out_at ? fT(d.a.out_at, lg) : '…') : ''}</span>
      <span class="end">${d.h ? '<b>' + hT(d.h, lg) + '</b>' : ''}${d.e ? ' ' + exStatus(d.e) : ''}</span></div>`;
  }).join('');
  return `<div class="sp"><h3>${esc(T.month)}</h3><select id="wym" onchange="W.ym=this.value;wRender()">${opts.map(o => `<option ${o === ym ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
  <div class="kpis"><div><small>${esc(T.mDays)}</small><b>${p.present}</b></div><div><small>${esc(T.mHours)}</small><b>${Math.round(hNum(p.ms))}</b></div><div><small>${esc(T.mOt)}</small><b>${p.otH}</b></div></div>
  <section class="card slip"><h3>${esc(T.wage)}</h3>
    <div class="li"><span>${esc(T.daily)}</span><b>${money(p.daily)}</b></div>
    <div class="li"><span>${esc(T.hourly)}</span><b>${money(p.hourly)}</b></div>
    <div class="li"><span>${esc(T.otRate)}</span><b>${money(s.ot_rate)}</b></div>
    <div class="li tot"><span>${esc(T.due)}</span><b>${money(p.base + p.otAmt + p.settle)} ${esc(T.sar)}</b></div></section>
  <p class="mut sm">${esc(T.legend)}</p>
  <section class="card days">${rows || `<p class="mut">${esc(T.none)}</p>`}</section>${helpBtn('month')}`;
}

function wInbox() {
  const T = t(), lg = S.lang;
  const msgs = [...W.msgs].reverse().map(m => `<div class="msg ${m.from_staff ? 'them' : 'me'}">${m.body ? esc(m.body) : ''}${m.voice_path ? `<audio controls preload="none" data-path="${esc(m.voice_path)}"></audio>` : ''}<small>${rDate(m.created_at)} ${fT(m.created_at, lg)}</small></div>`).join('');
  const advs = W.advs.map(a => `<div class="li"><span>${money(a.amount)} ${esc(T.sar)} · ${a.month}</span><span class="tag ${a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : ''}">${esc(a.status === 'approved' ? T.approved : a.status === 'rejected' ? T.rejected : T.pending)}</span></div>`).join('');
  return `<section class="card"><h3>${esc(T.msgT)}</h3><div class="chat">${msgs || `<p class="mut">${esc(T.none)}</p>`}</div>
    <form id="mf" class="send"><input id="mt" placeholder="${esc(T.msgPh)}"><button class="btn">${esc(T.send)}</button></form></section>
  <section class="card"><h3>${esc(T.reqAdv)}</h3><form id="vf" class="send"><input id="va" inputmode="numeric" placeholder="${esc(T.amount)}" dir="ltr"><button class="btn">${esc(T.send)}</button></form>${advs}</section>${helpBtn('inbox')}`;
}
function bindInbox() {
  const T = t();
  $('#va').oninput = e => e.target.value = toLatin(e.target.value).replace(/\D/g, '');
  $('#mf').onsubmit = e => { e.preventDefault(); const v = $('#mt').value.trim(); if (!v) return; enqueue({ t: 'msg', text: v }); W.msgs.unshift({ body: v, created_at: new Date().toISOString(), from_staff: false }); toast(T.sent); wRender(); };
  $('#vf').onsubmit = e => { e.preventDefault(); const v = +$('#va').value; if (!(v > 0)) return; enqueue({ t: 'adv', amount: v }); W.advs.unshift({ amount: v, month: rYM(), status: 'requested' }); toast(T.reqSent); wRender(); };
}

function wDocs() {
  const T = t(), me = S.me;
  const row = (k, kind, label) => {
    const d = me[k], n = d ? daysTo(d) : null, cls = n == null ? '' : n < 0 ? 'red' : n <= 30 ? 'amber' : 'green';
    const last = W.docs.find(x => x.kind === kind && x.path);
    return `<section class="card"><div class="sp"><b>${esc(label)}</b><span class="tag ${cls}">${d || '—'}</span></div>
      ${n != null && n <= 30 ? `<p class="err">${n < 0 ? esc(T.expd) : esc(T.expIn.replace('{n}', n))}</p>` : ''}
      ${last ? mediaTag(last.path, 'docimg') : ''}
      <button class="btn" data-act="doc" data-k="${k}" data-kind="${kind}">${esc(T.docUpd)}</button></section>`;
  };
  return `<h3>${esc(T.docs)}</h3>${row('iqama_exp', 'iqama', T.fIqExp)}${row('license_exp', 'license', T.fLicExp)}
    <section class="card sm"><div class="li"><span>${esc(T.fId)}</span><b dir="ltr">${esc(me.iqama_no || '—')}</b></div><div class="li"><span>${esc(T.fPhone)}</span><b dir="ltr">${esc(me.phone || '—')}</b></div></section>${helpBtn('docs')}`;
}

/* ---------- الإجراءات ---------- */
function numSheet(title, min) {
  return new Promise(res => {
    const T = t(), el = sheet(`<h3>${esc(title)}</h3><input id="nv" inputmode="decimal" class="codein" dir="ltr"><p class="err" hidden></p><div class="row2"><button class="ghost" id="nc">${esc(T.cancel)}</button><button class="btn" id="no">${esc(T.confirm)}</button></div>`, T.dir);
    const i = el.q('#nv'); i.oninput = () => i.value = toLatin(i.value).replace(/[^\d.]/g, ''); setTimeout(() => i.focus(), 300);
    el.q('#nc').onclick = () => { el.close(); res(null); };
    el.q('#no').onclick = () => { const v = parseFloat(i.value); if (isNaN(v)) return; if (min != null && v < min) { const e = el.q('.err'); e.textContent = T.meterErr.replace('{m}', min); e.hidden = false; return; } el.close(); res(v); };
  });
}
function textVoiceSheet(title, hint, extra = '') {
  return new Promise(res => {
    const T = t(); let voice = null;
    const vb = voiceBox(v => { voice = v; ok(); });
    const el = sheet(`<h3>${esc(title)}</h3><p class="mut">${esc(hint)}</p>${extra}<textarea id="tx" rows="3" class="bigtext" placeholder="${esc(T.excPh)}"></textarea><p class="center mut">${esc(T.excOr)}</p>${vb.html}
      <div class="row2"><button class="ghost" id="xc">${esc(T.cancel)}</button><button class="btn" id="xo" disabled>${esc(T.send)}</button></div>`, T.dir);
    vb.bind(el);
    const ok = () => el.q('#xo').disabled = !(voice || el.q('#tx').value.trim());
    el.q('#tx').oninput = ok;
    el.q('#xc').onclick = () => { el.close(); res(null); };
    el.q('#xo').onclick = () => { el.close(); res({ text: el.q('#tx').value.trim(), voice, el }); };
  });
}
function checklistSheet(eqId) {
  return new Promise(res => {
    const T = t(), items = Object.keys(T.ci), val = {};
    const el = sheet(`<h3>${esc(T.chkT)}</h3><p class="mut">${esc(T.chkHint)} · ${esc(eqId)}</p>
      ${items.map(k => `<div class="chk"><span>${esc(T.ci[k])}</span><div class="seg"><button data-k="${k}" data-v="ok">${esc(T.okk)}</button><button data-k="${k}" data-v="bad">${esc(T.badk)}</button></div></div>`).join('')}
      <div class="row2"><button class="ghost" id="cc">${esc(T.cancel)}</button><button class="btn" id="co" disabled>${esc(T.confirm)}</button></div>`, T.dir);
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      val[b.dataset.k] = b.dataset.v;
      el.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach(x => x.className = x === b ? (b.dataset.v === 'ok' ? 'on' : 'on bad') : '');
      el.q('#co').disabled = Object.keys(val).length < items.length;
    });
    el.q('#cc').onclick = () => { el.close(); res(null); };
    el.q('#co').onclick = () => { el.close(); res(val); };
  });
}
function stopSheet() {
  return new Promise(res => {
    const T = t(), reasons = ['brk', 'flat', 'wait', 'rest', 'owner', 'fuel', 'sick', 'oth'];
    let reason = null, voice = null, media = null;
    const vb = voiceBox(v => { voice = v; ok(); });
    const el = sheet(`<h3>${esc(T.why)}</h3>
      <div class="chips">${reasons.map(k => `<button data-r="${k}">${esc(T.r[k])}</button>`).join('')}</div>
      <div id="mbox" hidden><p class="err">📸 ${esc(T.mediaReq)}</p><div class="row2"><button class="btn dark" id="mp">📷 ${esc(T.photo2)}</button><button class="btn dark" id="mv">🎥 ${esc(T.video)}</button></div><div id="mprev"></div></div>
      <p class="warnline" id="sk" hidden>🩺 ${esc(T.sickEnds)}</p>
      <textarea id="sn" rows="2" class="bigtext" placeholder="${esc(T.details)}"></textarea>
      <p class="mut sm">${esc(T.noteOrVoice)}</p>${vb.html}
      <div class="row2"><button class="ghost" id="sc">${esc(T.cancel)}</button><button class="btn" id="so" disabled>${esc(T.confirm)}</button></div>`, T.dir);
    vb.bind(el);
    const needMedia = () => reason === 'brk' || reason === 'flat';
    const ok = () => el.q('#so').disabled = !(reason && (needMedia() ? media : (voice || el.q('#sn').value.trim())));
    el.q('#sn').oninput = ok;
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { reason = b.dataset.r; el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); el.q('#mbox').hidden = !needMedia(); el.q('#sk').hidden = reason !== 'sick'; ok(); });
    const take = async m => { const v = await capture(m); if (!v) return; media = v; el.q('#mprev').innerHTML = m === 'video' ? `<video src="${v}" controls class="docimg"></video>` : `<img src="${v}" class="docimg" alt="">`; ok(); };
    el.q('#mp').onclick = () => take('photo'); el.q('#mv').onclick = () => take('video');
    el.q('#sc').onclick = () => { el.close(); res(null); };
    el.q('#so').onclick = () => { el.close(); res({ reason, voice, media, note: el.q('#sn').value.trim() }); };
  });
}
function absentSheet() {
  return new Promise(res => {
    const T = t(); let kind = null, voice = null, report = null;
    const vb = voiceBox(v => { voice = v; ok(); });
    const el = sheet(`<h3>${esc(T.absT)}</h3><div class="chips">${Object.keys(T.absR).map(k => `<button data-a="${k}">${esc(T.absR[k])}</button>`).join('')}</div>
      <div id="rb" hidden><button class="ghost wide" id="rp">📎 ${esc(T.attachRep)}</button><small class="mut">${esc(T.repLater)}</small><div id="rprev"></div></div>
      <textarea id="tx" rows="3" class="bigtext" placeholder="${esc(T.excPh)}"></textarea><p class="center mut">${esc(T.excOr)}</p>${vb.html}
      <div class="row2"><button class="ghost" id="xc">${esc(T.cancel)}</button><button class="btn" id="xo" disabled>${esc(T.send)}</button></div>`, T.dir);
    vb.bind(el);
    const ok = () => el.q('#xo').disabled = !(kind && (voice || el.q('#tx').value.trim()));
    el.q('#tx').oninput = ok;
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { kind = b.dataset.a; el.querySelectorAll('[data-a]').forEach(x => x.classList.toggle('on', x === b)); el.q('#rb').hidden = kind !== 'sick'; ok(); });
    el.q('#rp').onclick = async () => { const v = await pickImage(); if (!v) return; report = v; el.q('#rprev').innerHTML = v.startsWith('data:image') ? `<img src="${v}" class="docimg" alt="">` : '📄 PDF ✓'; };
    el.q('#xc').onclick = () => { el.close(); res(null); };
    el.q('#xo').onclick = () => { el.close(); res({ kind, voice, report, text: (T.absR[kind] + ': ' + el.q('#tx').value.trim()).replace(/: $/, '') }); };
  });
}

async function wAct(act, d) {
  const T = t(), me = S.me, sh = shiftOf(me, W.shifts), ds = shiftDay(sh), s = st();
  if (act === 'in') {
    { const sp = suspOn(W.warns, ds); if (sp) return toast(wt().suspended.replace('{a}', sp.suspend_from).replace('{b}', sp.suspend_to), true); }
    if (!inWindow(sh) && me.late_ok_day !== ds) return toast(T.closed + ' — ' + T.opensAt.replace('{a}', fTT(openAt(sh))).replace('{b}', fTT(sh.last_in)), true);
    const eq = myEq(ds), useEq = eq && !(eq.status === 'broken' && me.temp_day !== ds);
    const loc = getLoc();
    let meter = null;
    if (useEq) { meter = await numSheet(T.meterIn + ' · ' + eq.id); if (meter == null) return; }
    const photo = await capture('selfie'); if (!photo) return;
    let checklist = null;
    if (useEq) { checklist = await checklistSheet(eq.id); if (!checklist) return; }
    const p = await loc;
    if (p && W.proj?.lat != null) { const dd = distM(p.lat, p.lng, W.proj.lat, W.proj.lng); if (dd > (W.proj.radius_m || 300)) toast(T.outside.replace('{d}', dd), true); } else if (!p) toast(T.noGps, true);
    await enqueue({ t: 'in', day: ds, at: new Date().toISOString(), lat: p?.lat ?? null, lng: p?.lng ?? null, meter, files: { photo }, checklist });
    toast(T.checkedIn); wRender();
  } else if (act === 'out') {
    const day = d.day || ds, v = wView(), a = v.att.find(x => x.day === day);
    const loc = getLoc();
    let meter = null;
    if (a && a.meter_in != null) { meter = await numSheet(T.meterOut, +a.meter_in); if (meter == null) return; }
    const photo = await capture('selfie'); if (!photo) return;
    const p = await loc;
    const now = new Date().toISOString();
    await enqueue({ t: 'out', day, at: now, lat: p?.lat ?? null, lng: p?.lng ?? null, meter, files: { photo } });
    toast(T.checkedOut);
    const wk = netMs({ ...a, out_at: now }, sh, v.stops);
    if (!isFri(day) && wk < s.std_hours * H - 5 * 6e4) await shortExcuse(day, wk);
    wRender();
  } else if (act === 'short') {
    await shortExcuse(d.day, +d.h); wRender();
  } else if (act === 'stop') {
    const r = await stopSheet(); if (!r) return;
    const now = new Date().toISOString();
    await enqueue({ t: 'stop', day: ds, at: now, reason: r.reason, note: r.note, files: { voice: r.voice, media: r.media } });
    if (r.reason === 'sick') {
      await enqueue({ t: 'out', day: ds, at: now, reason: 'sick' });
      await enqueue({ t: 'excuse', day: ds, kind: 'sick', text: T.r.sick + (r.note ? ': ' + r.note : ''), files: { voice: r.voice } });
    }
    toast(T.stopSaved);
    if (['brk', 'flat'].includes(r.reason) && await confirmSheet(T.askTech, T.reqTech)) await requestTech(r.reason === 'flat' ? 'flat' : 'other', r.media && r.media.startsWith('data:image') ? r.media : null, r.note);
    wRender();
  } else if (act === 'stopEnd') {
    await enqueue({ t: 'stopEnd', sid: d.sid ? +d.sid : null, start: d.start, at: new Date().toISOString() });
    toast(T.endStop); wRender();
  } else if (act === 'absent') {
    const r = await absentSheet(); if (!r) return;
    await enqueue({ t: 'excuse', day: rDate(), kind: r.kind === 'sick' ? 'sick' : 'absent', text: r.text, files: { voice: r.voice, report: r.report } });
    toast(T.excDone); wRender();
  } else if (act === 'report') {
    const v = await pickImage(); if (!v) return;
    if (d.eid) await enqueue({ t: 'report', eid: +d.eid, files: { report: v } });
    else await enqueue({ t: 'excuse', day: d.day, kind: 'sick', text: T.r.sick, files: { report: v } });
    toast(T.sent); wRender();
  } else if (act === 'annual') {
    if (!await confirmSheet(T.annualQ)) return;
    await enqueue({ t: 'annual' }); toast(T.annualSent); wRender();
  } else if (act === 'doc') {
    const el = sheet(`<h3>${esc(d.kind === 'iqama' ? T.fIqExp : T.fLicExp)}</h3><input type="date" id="de" value="${esc(me[d.k] || '')}"><button class="ghost wide" id="dp">📷 ${esc(T.pick)}</button><div id="dprev"></div><p class="err" hidden></p>
      <div class="row2"><button class="ghost" id="dc">${esc(T.cancel)}</button><button class="btn" id="ds">${esc(T.save)}</button></div>`, T.dir);
    let ph = null;
    el.q('#dp').onclick = async () => { ph = await pickImage(); if (ph) el.q('#dprev').innerHTML = ph.startsWith('data:image') ? `<img src="${ph}" class="docimg" alt="">` : '📄 ✓'; };
    el.q('#dc').onclick = el.close;
    el.q('#ds').onclick = async () => {
      const exp = el.q('#de').value; if (!exp) return;
      el.q('#ds').disabled = true;
      const { error } = await sb.rpc('worker_profile', { p: { [d.k]: exp } });
      if (error) { const e = el.q('.err'); e.textContent = isNetErr(error) ? T.netErr : errMsg(error); e.hidden = false; el.q('#ds').disabled = false; return; }
      await enqueue({ t: 'doc', kind: d.kind, expiry: exp, files: { doc: ph } });
      me[d.k] = exp; el.close(); toast(T.docSaved); wRender();
    };
  } else await wActField(act, d);
}
async function shortExcuse(day, wk) {
  const T = t(), s = st();
  const r = await textVoiceSheet(T.shortT.replace('{h}', hT(wk, S.lang)).replace('{std}', s.std_hours), T.shortH);
  if (!r) return;
  await enqueue({ t: 'excuse', day, kind: 'short', text: r.text, files: { voice: r.voice } });
  toast(T.excDone);
}

/* تنبيه العامل إذا تسجيله ما وصل (يبقى محفوظ في الجوال وينعاد) */
const QFAIL = {
  ar: 'تسجيلك محفوظ في جوالك لكنه ما وصل للإدارة. لا تحذف التطبيق، وكلّم المشرف.',
  en: 'Your entry is saved on this phone but has NOT reached the office yet. Do not delete the app. Tell your supervisor.',
  ur: 'آپ کی حاضری فون میں محفوظ ہے مگر دفتر تک نہیں پہنچی۔ ایپ ڈیلیٹ نہ کریں، سپروائزر کو بتائیں۔',
  ps: 'ستاسو ثبت په تلیفون کې خوندي دی خو دفتر ته نه دی رسیدلی. اپلیکیشن مه ړنګوئ، سرپرست ته ووایاست.'
};
const QRETRY = { ar: 'أعد الإرسال', en: 'Send again', ur: 'دوبارہ بھیجیں', ps: 'بیا ولېږئ' };
