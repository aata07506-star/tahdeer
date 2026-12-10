/* =====================================================================
   تطبيق الحسابات — مؤسسة مروان إبراهيم النحاس للمقاولات
   الأساس: الدخول، البيانات، التنقل، الرئيسية، المصاريف
   لا حذف: الخطأ يتصحح بـ«إلغاء القيد» (قيد عكسي) ويبقى في السجل
   ===================================================================== */
'use strict';
const AC = { ym: rYM(), d: {}, route: [], busy: false };
const VAT = 0.15;
const FLEET = { xcmg: 'اكس سي ام جي', sany: 'ساني', owner: 'قلابات الأشخاص', temp: 'قلابات مؤقتة', car: 'سيارات الخدمة', other: 'أخرى' };
const FLEET_ORDER = ['xcmg', 'sany', 'owner', 'temp', 'car', 'other'];
const TGT = { eq: 'قلاب / سيارة', admin: 'إدارة', maint: 'صيانة', general: 'عام', stock: 'مخزون', owner: 'صاحب قلاب (دين)', worker: 'عامل', internal: 'تحويل داخلي' };
const TGT_IC = { eq: '🚛', admin: '🏢', maint: '🔧', general: '📦', stock: '🗄', owner: '👤', worker: '👷', internal: '🔁' };
const PAYS = ['تحويل', 'نقدي', 'بطاقة', 'سداد', 'عهدة', 'أخرى'];
const ON_CLIENT = { housing: 'السكن', food: 'الأكل', diesel: 'الديزل', transport: 'النقل' };

const accRole = () => S.me?.role;
const isMgrA = () => accRole() === 'owner';
const canW = () => ['owner', 'accountant'].includes(accRole());
const nf = n => '<span class="n">' + money(n) + '</span>';
const dd = ds => '<span class="n">' + esc(ds) + '</span>';
const nf0 = n => '<span class="n">' + Math.round(+n || 0).toLocaleString('en-US') + '</span>';
const ymLabel = ym => { const [y, m] = ym.split('-'); return ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][+m - 1] + ' ' + y; };
const ymAdd = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + pad(m); };
const dLabel = ds => { const d = new Date(ds + 'T12:00:00Z'); return ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d.getUTCDay()] + ' ' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };
const num = v => { const x = parseFloat(toLatin(String(v ?? '')).replace(/[,\s]/g, '')); return isFinite(x) ? x : NaN; };

/* ---------- الدخول ---------- */
function accLogin(err) {
  app().innerHTML = `<div class="login fade">
    <div class="hero">${brandStripe()}<div class="blogo">${logoWord(54)}</div><b class="bname">${BRAND.ar}</b><h1>الحسابات</h1></div>
    <form class="card" id="lf">
      <label>البريد الإلكتروني</label><input id="le" type="email" dir="ltr" required autocomplete="email">
      <label>كلمة المرور</label><input id="lp" type="password" dir="ltr" required autocomplete="current-password">
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <button class="btn big" id="lb">دخول</button>
      <p class="hint">نفس حساب لوحة الإدارة. الدخول للرئيس والشريك والمحاسب والمدير التنفيذي.</p>
    </form>
    <a class="adminlink" href="./#admin">لوحة إدارة العمال</a>
  </div>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault(); $('#lb').disabled = true;
    const r = await sb.auth.signInWithPassword({ email: $('#le').value.trim().toLowerCase(), password: $('#lp').value });
    if (r.error) return accLogin(/invalid login/i.test(errMsg(r.error)) ? 'البريد أو كلمة المرور غير صحيحة' : errMsg(r.error));
    accBoot();
  };
}
async function accBoot() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  if (!S.session) return accLogin();
  if ((S.session.user.email || '').endsWith('@' + DOMAIN)) { await sb.auth.signOut(); return accLogin('هذا الحساب للعمال'); }
  const { data: me, error } = await sb.from('staff').select('*').eq('id', S.session.user.id).maybeSingle();
  if (!me || me.active === false || !['owner', 'accountant', 'exec'].includes(me.role)) {
    await sb.auth.signOut();
    return accLogin(error ? errMsg(error) : !me ? 'هذا الحساب غير مسجل في الإدارة' : me.active === false ? 'حسابك موقوف' : 'الحسابات للرئيس والشريك والمحاسب والمدير التنفيذي فقط');
  }
  S.me = me; S.kind = 'staff';
  await accLoad();
  go(location.hash.slice(2) || 'home', true);
}
async function accLogout() { await sb.auth.signOut(); S.session = null; S.me = null; AC.d = {}; location.hash = ''; accLogin(); }

/* ---------- البيانات ---------- */
async function accLoad() {
  const [y, m] = AC.ym.split('-').map(Number), lo = AC.ym + '-01', hi = ymAdd(AC.ym, 1) + '-01';
  const q = await Promise.all([
    sb.from('equipment').select('*').order('id'),
    sb.from('projects').select('*').order('id'),
    sb.from('acc_cats').select('*').order('sort'),
    sb.from('acc_contracts').select('*').order('id'),
    sb.from('acc_inst').select('*').order('due'),
    sb.from('acc_pay').select('*').order('day'),
    sb.from('acc_prices').select('*').order('from_day', { ascending: false }),
    sb.from('acc_exp').select('*, acc_exp_eq(eq_id,amount)').gte('day', lo).lt('day', hi).order('day', { ascending: false }).order('id', { ascending: false }),
    sb.from('acc_exp').select('id,day,item,qty,net,rev_of').eq('target', 'stock').not('item', 'is', null),
    sb.from('acc_stock_out').select('*').order('day', { ascending: false }),
    sb.from('acc_close').select('*'),
    sb.from('codes').select('code,name,equipment_id').order('code')
  ]);
  const bad = q.find(r => r.error);
  if (bad) toast(/acc_|relation|does not exist/i.test(errMsg(bad.error)) ? 'جداول الحسابات غير موجودة. شغّل التحديث العاشر في Supabase' : errMsg(bad.error), true);
  const k = ['eq', 'proj', 'cats', 'cons', 'inst', 'pays', 'prices', 'exp', 'stockIn', 'stockOut', 'closed', 'codes'];
  k.forEach((n, i) => AC.d[n] = q[i].data || []);
  AC.d.revd = new Set(AC.d.exp.filter(e => e.rev_of).map(e => e.rev_of));
  AC.d.eqById = Object.fromEntries(AC.d.eq.map(e => [e.id, e]));
  AC.d.catById = Object.fromEntries(AC.d.cats.map(c => [c.id, c]));
}
const isClosed = ym => AC.d.closed.some(c => c.ym === ym);
const eqLabel = id => { const e = AC.d.eqById[id]; if (!e) return id; return id + (e.owner_name ? ' · ' + e.owner_name : e.fleet === 'car' && e.model && e.model !== id ? ' · ' + e.model : ''); };
const acctEq = () => AC.d.eq.filter(e => e.fleet && e.acc_active !== false);

/* ---------- التنقل (زر الرجوع في الجوال يشتغل) ---------- */
function go(path, replace) {
  const h = '#/' + path;
  if (replace) history.replaceState({}, '', h); else if (location.hash !== h) history.pushState({}, '', h);
  render();
}
window.addEventListener('popstate', () => {
  const ov = document.querySelector('.ov.in:last-of-type');
  if (ov && ov._nav) { ov._nav = false; ov.close(); return; }
  if (S.me) render();
});
function accSheet(html) {
  const el = sheet(html, 'rtl');
  el._nav = true; history.pushState({ ov: 1 }, '', location.hash);
  const close = el.close;
  el.close = () => { if (el._nav) { el._nav = false; close(); history.back(); } else close(); };
  el.addEventListener('click', e => { if (e.target === el) el.close(); });
  return el;
}

function shell(title, body, back) {
  const tab = (location.hash.slice(2) || 'home').split('/')[0];
  const T = [['home', '🏠', 'الرئيسية'], ['exp', '🧾', 'المصاريف'], ['eq', '🚛', 'القلابات'], ['con', '📑', 'الأقساط'], ['more', '☰', 'المزيد']];
  return `<div class="acc ${canW() ? '' : 'ro'}">${brandStripe()}
    <div class="ach">${back ? `<button class="back" onclick="history.back()">→</button>` : ''}
      <div class="brand">${back ? '' : brandMark()}<div><b>${esc(title)}</b><small>${esc(S.me.name || S.me.email)} · ${{ owner: 'الرئيس', accountant: 'المحاسب', exec: 'المدير التنفيذي (اطلاع)' }[accRole()]}</small></div></div>
    </div>
    <div class="abd fade">${body}</div>
    <nav class="bnav">${T.map(([k, i, l]) => `<button class="${tab === k ? 'on' : ''}" onclick="go('${k}')"><span style="font-size:22px">${i}</span><span>${l}</span></button>`).join('')}</nav>
  </div>`;
}
function monthPick() {
  return `<div class="mpick"><button onclick="setYM(-1)" aria-label="الشهر السابق">›</button><b>${ymLabel(AC.ym)}${isClosed(AC.ym) ? ' 🔒' : ''}</b><button onclick="setYM(1)" aria-label="الشهر التالي" ${AC.ym >= rYM() ? 'disabled' : ''}>‹</button></div>`;
}
async function setYM(k) { AC.ym = ymAdd(AC.ym, k); await accLoad(); render(); }

function render() {
  if (!S.me) return;
  const [p, a, b] = (location.hash.slice(2) || 'home').split('/').map(decodeURIComponent);
  const R = { home: vHome, exp: vExp, eq: a ? () => vTruck(a) : vTrucks, con: a ? () => vContract(+a) : vContracts, more: vMore, proj: a ? () => vProject(+a) : vProjects, stock: vStock, cats: vCats };
  app().innerHTML = (R[p] || vHome)(a, b);
  signMedia(app());
  window.scrollTo(0, 0);
}

/* ---------- حسابات مشتركة ---------- */
function conStat(c) {
  const inst = AC.d.inst.filter(i => i.contract_id === c.id), pays = AC.d.pays.filter(p => p.contract_id === c.id);
  const paid = +c.paid_before + pays.reduce((s, p) => s + +p.amount, 0), today = rDate();
  const total = +c.total || inst.reduce((s, i) => s + +i.amount, 0);
  const dueNow = inst.filter(i => i.due <= today).reduce((s, i) => s + +i.amount, 0);
  let cum = 0, next = null, rows = [];
  for (const i of inst) {
    const before = cum; cum += +i.amount;
    const got = Math.max(0, Math.min(+i.amount, paid - before));
    const st = got >= +i.amount - 0.01 ? 'ok' : i.due <= today ? (got > 0 ? 'part' : 'late') : 'fut';
    rows.push({ ...i, got, st });
    if (!next && st !== 'ok') next = { ...i, left: +i.amount - got };
  }
  if (!c.alerts) rows.forEach(r => { if (r.st === 'late' || r.st === 'part') r.st = 'wait'; });
  return { inst: rows, pays, paid, total, remaining: total - paid, overdue: c.alerts ? Math.max(0, dueNow - paid) : 0, next };
}
function expLive(list) { return list.filter(e => !e.rev_of && !AC.d.revd.has(e.id)); }
function eqMonthCost(id) {
  const e = AC.d.eqById[id] || {};
  let exp = 0; const byGrp = {}, lines = [];
  AC.d.exp.forEach(x => (x.acc_exp_eq || []).forEach(s => {
    if (s.eq_id !== id) return;
    exp += +s.amount;
    const g = AC.d.catById[x.cat_id]?.grp || 'أخرى'; byGrp[g] = (byGrp[g] || 0) + +s.amount;
    lines.push({ x, amount: +s.amount });
  }));
  const so = AC.d.stockOut.filter(s => s.eq_id === id && s.day.startsWith(AC.ym));
  const stock = so.reduce((s, x) => s + x.qty * x.unit_price, 0);
  so.forEach(s => { const g = /زيت/.test(s.item) ? 'زيت' : /كفر/.test(s.item) ? 'كفرات' : 'مخزون'; byGrp[g] = (byGrp[g] || 0) + s.qty * s.unit_price; });
  const inst = r2((+e.inst_month || 0) / (1 + VAT));
  return { exp, stock, inst, total: exp + stock + inst, byGrp, lines, so };
}

/* ---------- الرئيسية ---------- */
function vHome() {
  const E = AC.d.exp, live = E.filter(e => !e.rev_of);
  const sum = (f) => E.filter(f).reduce((s, e) => s + +e.net, 0);
  const tot = E.reduce((s, e) => s + +e.total, 0);
  const onEq = sum(e => e.target === 'eq'), gen = sum(e => ['admin', 'maint', 'general'].includes(e.target));
  const cons = AC.d.cons.filter(c => c.active).map(c => ({ c, s: conStat(c) }));
  const overdue = cons.reduce((s, x) => s + x.s.overdue, 0), remain = cons.reduce((s, x) => s + x.s.remaining, 0);
  const grp = {}; E.forEach(e => { const c = AC.d.catById[e.cat_id]; if (!c) return; grp[c.grp] = (grp[c.grp] || 0) + +e.net; });
  const gRows = Object.entries(grp).filter(([, v]) => Math.abs(v) > 0.004).sort((a, b) => b[1] - a[1]);
  const gMax = Math.max(1, ...gRows.map(g => g[1]));
  const upcoming = cons.filter(x => x.c.alerts && x.s.next).map(x => ({ c: x.c, n: x.s.next })).sort((a, b) => a.n.due.localeCompare(b.n.due));
  return shell('الحسابات', `
    <div class="sp" style="margin-bottom:12px">${monthPick()}<span class="mut sm">${live.length} قيد</span></div>
    ${canW() ? `<div class="qa"><button class="main" onclick="expForm()"><i>＋</i>مصروف</button><button onclick="payForm()"><i>💳</i>سداد قسط</button><button onclick="stockForm()"><i>🗄</i>صرف من المخزون</button></div>` : ''}
    <div class="k3"><div class="pr"><small>مصاريف ${ymLabel(AC.ym)} (شامل الضريبة)</small><b>${nf(tot)}</b></div><div><small>على القلابات والسيارات</small><b>${nf(onEq)}</b></div><div><small>إدارة وصيانة وعام</small><b>${nf(gen)}</b></div></div>
    <div class="card"><div class="sp"><h3>الأقساط</h3><button class="ghost sm" onclick="go('con')">التفاصيل</button></div>
      <div class="k3" style="margin:6px 0 4px"><div class="red"><small>متأخر الحين</small><b>${nf0(overdue)}</b></div><div><small>المتبقي كامل</small><b>${nf0(remain)}</b></div><div><small>القسط الجاي</small><b>${upcoming[0] ? nf0(upcoming[0].n.left) : '—'}</b></div></div>
      ${upcoming.map(u => `<div class="rw" onclick="go('con/${u.c.id}')"><div class="ic">📑</div><div class="t"><b>${esc(u.c.name)}</b><small>${u.n.due < rDate() ? '<span class="red">متأخر من ' + dd(u.n.due) + '</span>' : 'يستحق ' + dd(u.n.due) + ' (بعد ' + daysTo(u.n.due) + ' يوم)'}</small></div><div class="v">${nf0(u.n.left)}</div></div>`).join('')}
      ${cons.filter(x => !x.c.alerts).map(x => `<div class="rw" onclick="go('con/${x.c.id}')"><div class="ic">⏸</div><div class="t"><b>${esc(x.c.name)}</b><small>بدون تنبيه لين يبدأ السداد</small></div><div class="v">${nf0(x.s.remaining)}</div></div>`).join('')}
    </div>
    <div class="card"><h3>المصاريف حسب النوع (بدون ضريبة)</h3>
      ${gRows.length ? gRows.map(([g, v]) => `<div style="margin:8px 0"><div class="sp"><b>${esc(g)}</b>${nf(v)}</div><div class="bar2"><i style="width:${Math.max(2, v / gMax * 100)}%"></i></div></div>`).join('') : '<p class="empty2">ما فيه مصاريف هذا الشهر</p>'}
    </div>`);
}

/* ---------- المصاريف ---------- */
AC.ef = 'all'; AC.q = '';
function vExp() {
  const F = { all: 'الكل', eq: 'قلابات وسيارات', gen: 'إدارة وعام', worker: 'عمال', stock: 'مخزون', other: 'أخرى' };
  const fit = e => AC.ef === 'all' || (AC.ef === 'eq' && e.target === 'eq') || (AC.ef === 'gen' && ['admin', 'maint', 'general'].includes(e.target)) || (AC.ef === 'worker' && e.target === 'worker') || (AC.ef === 'stock' && e.target === 'stock') || (AC.ef === 'other' && ['owner', 'internal'].includes(e.target));
  const qq = AC.q.trim();
  const list = AC.d.exp.filter(fit).filter(e => !qq || [e.descr, e.vendor, e.inv_no, e.person, e.note, (e.acc_exp_eq || []).map(s => s.eq_id).join(' '), AC.d.catById[e.cat_id]?.name].join(' ').includes(qq));
  const tot = list.reduce((s, e) => s + +e.total, 0);
  let lastDay = '', rows = '';
  list.forEach(e => {
    if (e.day !== lastDay) { rows += `<div class="dh">${dLabel(e.day)}</div>`; lastDay = e.day; }
    rows += expRow(e);
  });
  return shell('المصاريف', `
    <div class="sp" style="margin-bottom:10px">${monthPick()}${canW() ? '<button class="btn wr" onclick="expForm()">＋ مصروف</button>' : ''}</div>
    <div class="chips" style="margin-bottom:10px">${Object.entries(F).map(([k, l]) => `<button class="${AC.ef === k ? 'on' : ''}" onclick="AC.ef='${k}';render()">${l}</button>`).join('')}</div>
    <input class="srch" placeholder="بحث: مورد، رقم فاتورة، قلاب، عامل…" value="${esc(AC.q)}" oninput="AC.q=this.value;clearTimeout(AC.qt);AC.qt=setTimeout(()=>{const p=this.selectionStart;render();const i=document.querySelector('.srch');i.focus();i.setSelectionRange(p,p)},350)">
    <div class="card"><div class="sp"><b>${list.length} قيد</b><b>${nf(tot)}</b></div>${rows || '<p class="empty2">ما فيه شيء</p>'}</div>
    <button class="ghost sm" onclick="expCsv()">⬇ تنزيل Excel للشهر</button>`);
}
function expRow(e) {
  const rv = e.rev_of || AC.d.revd.has(e.id);
  const who = e.target === 'eq' ? (e.acc_exp_eq || []).map(s => s.eq_id).join('، ') : e.person ? TGT[e.target] + ': ' + e.person : TGT[e.target];
  return `<div class="rw ${rv ? 'rev' : ''}" onclick="expShow(${e.id})"><div class="ic">${e.rev_of ? '↩' : TGT_IC[e.target]}</div>
    <div class="t"><b>${esc(e.descr)}</b><small>${esc(AC.d.catById[e.cat_id]?.name || '')} · ${esc(who)}${e.vendor ? ' · ' + esc(e.vendor) : ''}${e.photos?.length ? ' · 📷' : ''}</small></div><div class="v">${nf(e.total)}</div></div>`;
}
function expShow(id) {
  const e = AC.d.exp.find(x => x.id === id); if (!e) return;
  const rv = AC.d.exp.find(x => x.rev_of === id), orig = e.rev_of && AC.d.exp.find(x => x.id === e.rev_of);
  const c = AC.d.catById[e.cat_id] || {};
  const R = (l, v) => v == null || v === '' ? '' : `<tr><th>${l}</th><td>${v}</td></tr>`;
  const el = accSheet(`<h3>${esc(e.descr)}</h3>
    ${rv ? `<p class="bar warn">↩ هذا القيد ملغي: ${esc(rv.note || '')} (${esc(rv.by_name || '')})</p>` : ''}
    ${orig ? `<p class="bar warn">هذا قيد إلغاء للقيد رقم ${orig.id}. السبب: ${esc(e.note || '')}</p>` : ''}
    <table class="tb">${R('رقم القيد', e.id)}${R('التاريخ', e.day)}${R('الإجمالي', nf(e.total))}${R('بدون ضريبة', nf(e.net))}${R('الضريبة', +e.vat ? nf(e.vat) : '')}
      ${R('النوع', esc(c.name) + ' <span class="mut sm">(' + esc(c.grp || '') + ')</span>')}${R('على', esc(TGT[e.target]) + (e.person ? ': ' + esc(e.person) : ''))}
      ${e.target === 'eq' ? R('التوزيع', (e.acc_exp_eq || []).map(s => esc(eqLabel(s.eq_id)) + ': ' + nf(s.amount)).join('<br>')) : ''}
      ${R('الصنف', e.item ? esc(e.item) + (e.qty != null ? ' × ' + e.qty : '') : '')}
      ${R('المورد', esc(e.vendor || ''))}${R('رقم الفاتورة', esc(e.inv_no || ''))}${R('الرقم الضريبي', esc(e.vat_no || ''))}${R('الدفع', esc(e.pay || ''))}
      ${R('ملاحظات', esc(e.note || ''))}${R('سجّله', esc(e.by_name || (e.src ? 'نقل من ملف الإكسل' : '')) + ' <span class="mut sm">' + new Date(e.created_at).toLocaleString('ar-SA-u-nu-latn', { timeZone: TZ }) + '</span>')}${R('المصدر', esc(e.src || ''))}</table>
    ${e.photos?.length ? `<div class="phs" style="margin-top:12px">${e.photos.map(p => mediaTag(p)).join('')}</div>` : ''}
    <div class="row2"><button class="ghost" data-cancel>إغلاق</button>${canW() && !rv && !e.rev_of ? '<button class="btn red" id="rv">إلغاء القيد</button>' : ''}</div>`);
  signMedia(el);
  el.q('[data-cancel]').onclick = () => el.close();
  if (el.q('#rv')) el.q('#rv').onclick = () => { el.close(); setTimeout(() => reverseAsk('exp', id, e.descr), 300); };
}
function reverseAsk(tbl, id, what) {
  const el = accSheet(`<h3>إلغاء القيد</h3><p class="mut">«${esc(what)}» ما ينحذف: ينضاف قيد عكسي بنفس المبلغ بالسالب، ويبقى الاثنين في السجل.</p>
    <div class="fg"><label>سبب الإلغاء</label><input id="why" placeholder="مثال: المبلغ غلط، انسجل مرتين"></div>
    <div class="row2"><button class="ghost" data-cancel>رجوع</button><button class="btn red" id="ok">إلغاء القيد</button></div>`);
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#ok').onclick = async () => {
    const why = el.q('#why').value.trim(); if (!why) return toast('اكتب السبب', true);
    el.q('#ok').disabled = true;
    const { error } = await sb.rpc('acc_reverse', { p_tbl: tbl, p_id: id, p_why: why });
    if (error) { el.q('#ok').disabled = false; return toast(errMsg(error), true); }
    el.close(); toast('تم إلغاء القيد ✓'); await accLoad(); render();
  };
}
function csvDown(name, rows) {
  const s = '﻿' + rows.map(r => r.map(v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click();
}
function expCsv() {
  const rows = [['رقم القيد', 'التاريخ', 'البيان', 'النوع', 'يُحسب تحت', 'على', 'القلابات', 'الشخص', 'بدون ضريبة', 'الضريبة', 'الإجمالي', 'المورد', 'رقم الفاتورة', 'الدفع', 'ملاحظات', 'إلغاء لقيد', 'سجّله']];
  [...AC.d.exp].reverse().forEach(e => rows.push([e.id, e.day, e.descr, AC.d.catById[e.cat_id]?.name, AC.d.catById[e.cat_id]?.grp, TGT[e.target], (e.acc_exp_eq || []).map(s => s.eq_id + ':' + s.amount).join(' + '), e.person, e.net, e.vat, e.total, e.vendor, e.inv_no, e.pay, e.note, e.rev_of, e.by_name]));
  csvDown(`مصاريف-${AC.ym}.csv`, rows);
}

/* ---------- إدخال مصروف ---------- */
const CAT_TGT = { 'رواتب': 'worker', 'سحبيات': 'worker', 'تحويل داخلي': 'internal', 'شراء زيت للمخزون': 'stock', 'شراء كفرات': 'stock', 'مصاريف مكتب': 'admin', 'اتصالات وإنترنت': 'admin', 'رسوم عمالة وتأمين طبي': 'admin', 'أقساط': 'internal' };
function expForm() {
  if (!canW()) return;
  const F = { day: rDate(), total: '', vatOn: false, vat: '', cat: '', target: 'eq', eqs: [], manual: false, amts: {}, photos: [] };
  const cats = AC.d.cats.filter(c => c.active);
  const grps = [...new Set(cats.map(c => c.grp))];
  const owners = [...new Set(AC.d.eq.map(e => e.owner_name).filter(Boolean))];
  const el = accSheet(`<h3>مصروف جديد</h3>
    <div class="f2"><div class="fg"><label>المبلغ الإجمالي</label><input id="fT" inputmode="decimal" placeholder="0.00" dir="ltr"></div>
      <div class="fg"><label>التاريخ</label><input id="fD" type="date" value="${F.day}" max="${rDate()}"></div></div>
    <label class="sw" style="margin-bottom:6px"><input type="checkbox" id="fV"> فيها ضريبة 15٪</label>
    <div id="vBox" hidden class="f2"><div class="fg"><label>الضريبة</label><input id="fVa" inputmode="decimal" dir="ltr"></div><div class="fg"><label>بدون ضريبة</label><input id="fN" disabled dir="ltr"></div></div>
    <div class="fg"><label>البيان (وش الشيء؟)</label><input id="fDs" placeholder="مثال: ديزل، بنشر كفر، فاتورة نت المكتب"></div>
    <div class="fg"><label>النوع</label><select id="fC"><option value="">اختر…</option>${grps.map(g => `<optgroup label="${esc(g)}">${cats.filter(c => c.grp === g).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
    <div class="fg"><label>على مين ينحسب؟</label><div class="chips" id="fG">${Object.entries(TGT).map(([k, l]) => `<button type="button" data-t="${k}">${TGT_IC[k]} ${l}</button>`).join('')}</div></div>
    <div id="tBox"></div>
    <div class="f2"><div class="fg"><label>المورد</label><input id="fVn" list="vendL"></div><div class="fg"><label>رقم الفاتورة</label><input id="fI" dir="ltr"></div></div>
    <datalist id="vendL">${[...new Set(AC.d.exp.map(e => e.vendor).filter(Boolean))].slice(0, 200).map(v => `<option value="${esc(v)}">`).join('')}</datalist>
    <div class="f2"><div class="fg"><label>طريقة الدفع</label><select id="fP">${PAYS.map(p => `<option>${p}</option>`).join('')}</select></div><div class="fg"><label>الرقم الضريبي للمورد</label><input id="fVt" dir="ltr" inputmode="numeric"></div></div>
    <div class="fg"><label>صور الفاتورة / الإيصال</label><div class="phs" id="fPh"></div><div class="row2" style="margin-top:6px"><button type="button" class="ghost" id="fCam">📷 صوّر</button><button type="button" class="ghost" id="fFile">📎 من الجوال</button></div></div>
    <div class="fg"><label>ملاحظات</label><textarea id="fNo" rows="2"></textarea></div>
    <p class="err" id="fE"></p>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="fS">حفظ</button></div>`);
  const $q = s => el.q(s);
  const total = () => num($q('#fT').value);
  const vat = () => F.vatOn ? (isFinite(num($q('#fVa').value)) ? num($q('#fVa').value) : 0) : 0;
  const net = () => r2((total() || 0) - vat());
  const recalcVat = () => { if (F.vatOn && isFinite(total())) $q('#fVa').value = r2(total() - total() / (1 + VAT)).toFixed(2); $q('#fN').value = isFinite(net()) ? net().toFixed(2) : ''; drawT(); };
  $q('#fT').oninput = recalcVat;
  $q('#fV').onchange = e => { F.vatOn = e.target.checked; $q('#vBox').hidden = !F.vatOn; recalcVat(); };
  $q('#fVa').oninput = () => { $q('#fN').value = net().toFixed(2); drawT(); };
  $q('#fC').onchange = e => { const c = AC.d.catById[+e.target.value]; if (c && CAT_TGT[c.name]) setT(CAT_TGT[c.name]); };
  const setT = t => { F.target = t; el.querySelectorAll('#fG button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); drawT(); };
  el.querySelectorAll('#fG button').forEach(b => b.onclick = () => setT(b.dataset.t));
  function splitAmts() {
    const n = net(), k = F.eqs.length; if (!k || !isFinite(n)) return {};
    if (F.manual) return F.amts;
    const sh = Math.floor(n / k * 100) / 100, o = {};
    F.eqs.forEach((id, i) => o[id] = i === k - 1 ? r2(n - sh * (k - 1)) : sh);
    return o;
  }
  function drawT() {
    const b = $q('#tBox'), t = F.target;
    if (t === 'eq') {
      const grpd = FLEET_ORDER.map(f => [f, acctEq().filter(e => e.fleet === f)]).filter(x => x[1].length);
      const am = splitAmts();
      b.innerHTML = `<div class="fg"><label>اختر القلاب أو السيارة (تقدر تختار أكثر من واحد)</label>
        ${grpd.map(([f, L]) => `<small class="mut">${FLEET[f]}</small><div class="chips">${L.map(e => `<button type="button" data-e="${esc(e.id)}" class="${F.eqs.includes(e.id) ? 'on' : ''}">${esc(eqLabel(e.id))}</button>`).join('')}</div>`).join('')}
        ${F.eqs.length > 1 ? `<label class="sw"><input type="checkbox" id="fM" ${F.manual ? 'checked' : ''}> توزيع يدوي (مو بالتساوي)</label>` : ''}
        ${F.eqs.length ? `<div class="split">${F.eqs.map(id => `<div><b>${esc(id)}</b><input data-a="${esc(id)}" inputmode="decimal" dir="ltr" value="${am[id] ?? ''}" ${F.manual ? '' : 'disabled'}></div>`).join('')}<small class="mut">المبلغ اللي ينحسب على القلاب = بدون ضريبة</small></div>` : ''}</div>`;
      b.querySelectorAll('[data-e]').forEach(x => x.onclick = () => { const id = x.dataset.e; F.eqs = F.eqs.includes(id) ? F.eqs.filter(y => y !== id) : [...F.eqs, id]; F.amts = splitAmts(); drawT(); });
      if ($q('#fM')) $q('#fM').onchange = e => { F.amts = splitAmts(); F.manual = e.target.checked; drawT(); };
      b.querySelectorAll('[data-a]').forEach(x => x.oninput = () => { F.amts[x.dataset.a] = num(x.value); });
    } else if (t === 'worker') {
      b.innerHTML = `<div class="fg"><label>اسم العامل</label><input id="fW" list="wkL" placeholder="اكتب أو اختر"><datalist id="wkL">${AC.d.codes.filter(c => c.name).map(c => `<option value="${esc(c.name)}">${esc(c.code)}</option>`).join('')}</datalist></div>`;
    } else if (t === 'owner') {
      b.innerHTML = `<div class="fg"><label>صاحب القلاب</label><select id="fW">${owners.map(o => `<option>${esc(o)}</option>`).join('')}</select><small class="mut">ينحسب دين عليه في كشف حسابه</small></div>`;
    } else if (t === 'stock') {
      b.innerHTML = `<div class="f2"><div class="fg"><label>الصنف</label><input id="fIt" list="itL" placeholder="كفر، زيت…"><datalist id="itL">${[...new Set(['كفر', 'زيت (برميل)', 'زيت (جالون)', ...AC.d.stockIn.map(s => s.item)])].map(i => `<option value="${esc(i)}">`).join('')}</datalist></div><div class="fg"><label>الكمية</label><input id="fQ" inputmode="decimal" dir="ltr"></div></div><small class="mut">يدخل المخزون، وينحسب على القلاب لما ينصرف له</small>`;
    } else if (['admin', 'maint', 'general'].includes(t)) {
      b.innerHTML = `<p class="hint">يتوزع على القلابات العشرين بالتساوي في حساب الشهر.</p>`;
    } else b.innerHTML = `<p class="hint">ما يدخل في التكاليف (تحويل بين الحسابات أو العهد).</p>`;
  }
  const drawPh = () => { $q('#fPh').innerHTML = F.photos.map((p, i) => `<span class="x">${p.startsWith('data:application/pdf') ? '<span class="th pdf">PDF</span>' : `<img class="th" src="${p}">`}<button type="button" data-x="${i}">×</button></span>`).join(''); el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { F.photos.splice(+b.dataset.x, 1); drawPh(); }); };
  $q('#fCam').onclick = async () => { try { const p = await capture('photo'); if (p) { F.photos.push(p); drawPh(); } } catch (e) { const p = await pickImage(); if (p) { F.photos.push(p); drawPh(); } } };
  $q('#fFile').onclick = async () => { const p = await pickImage(); if (p) { F.photos.push(p); drawPh(); } };
  setT('eq');
  el.q('[data-cancel]').onclick = () => el.close();
  $q('#fS').onclick = async () => {
    const err = m => { $q('#fE').textContent = m; return false; };
    const T = total(), N = net(), V = r2(vat()), day = $q('#fD').value, descr = $q('#fDs').value.trim(), cat = +$q('#fC').value;
    if (!(T > 0)) return err('اكتب المبلغ');
    if (!day) return err('اختر التاريخ');
    if (isClosed(day.slice(0, 7))) return err('شهر ' + day.slice(0, 7) + ' مقفل');
    if (!descr) return err('اكتب البيان');
    if (!cat) return err('اختر النوع');
    if (!(N > 0) || V < 0) return err('الضريبة أكبر من المبلغ');
    const p = { day, descr, total: T, net: N, vat: V, cat_id: cat, target: F.target, vendor: $q('#fVn').value.trim(), inv_no: $q('#fI').value.trim(), vat_no: $q('#fVt').value.trim(), pay: $q('#fP').value, note: $q('#fNo').value.trim() };
    if (F.target === 'eq') {
      if (!F.eqs.length) return err('اختر القلاب أو السيارة');
      const am = splitAmts(), s = r2(F.eqs.reduce((a, id) => a + (+am[id] || 0), 0));
      if (Math.abs(s - N) > 0.05) return err(`مجموع التوزيع ${money(s)} لازم يساوي ${money(N)}`);
      p.split = F.eqs.map(id => ({ eq: id, amount: r2(am[id]) }));
    }
    if (F.target === 'worker' || F.target === 'owner') { p.person = $q('#fW').value.trim(); if (!p.person) return err('اختر الاسم'); const c = AC.d.codes.find(c => c.name === p.person); if (c) p.worker_code = c.code; }
    if (F.target === 'stock') { p.item = $q('#fIt').value.trim(); p.qty = num($q('#fQ').value); if (!p.item) return err('اكتب الصنف'); if (!isFinite(p.qty)) return err('اكتب الكمية'); }
    $q('#fS').disabled = true; $q('#fS').textContent = 'جاري الحفظ…';
    try {
      p.photos = [];
      for (const ph of F.photos) p.photos.push(await up(`acc/${day.slice(0, 7)}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${extOf(ph)}`, ph));
      const { error } = await sb.rpc('acc_add_exp', { p });
      if (error) throw error;
      el.close(); toast('تم حفظ المصروف ✓');
      if (day.slice(0, 7) !== AC.ym) AC.ym = day.slice(0, 7);
      await accLoad(); render();
    } catch (e) { $q('#fS').disabled = false; $q('#fS').textContent = 'حفظ'; err(errMsg(e)); }
  };
}

sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && S.me) { S.me = null; accLogin(); } });
