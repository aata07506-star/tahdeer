/* تحضير v3 — الإدارة: الميدان (البنشري، العهد، الديزل، الإنذارات، المخالفات، الحوادث)، الأرشيف، ملف العامل */
'use strict';
const JK = { flat: 'بنشر كفر', tyre: 'تغيير كفر', oil: 'تغيير زيت', filter: 'تغيير فلاتر', grease: 'تشحيم', other: 'أخرى' };
const JS_AR = { open: ['بانتظار بنشري', 'amber'], taken: ['البنشري في الطريق', 'blue'], arrived: ['يشتغل الآن', 'blue'], done: ['تم', 'green'], cancelled: ['ملغى', ''] };
const WL = { verbal: 'تنبيه شفهي', first: 'إنذار أول', second: 'إنذار ثاني', final: 'إنذار نهائي' };
const CS = { held: 'عنده', returned: 'سلّمها', lost: 'مفقودة', damaged: 'تالفة' };
const VS = { open: ['جديدة', 'amber'], charged: ['على السائق', 'red'], company: ['على المؤسسة', ''], paid: ['مدفوعة', 'green'] };
const mins = (a, b) => a && b ? Math.round((new Date(b) - new Date(a)) / 6e4) : null;
const minTxt = m => m == null ? '—' : m < 60 ? m + ' د' : Math.floor(m / 60) + ' س ' + (m % 60) + ' د';
const techs = () => D_().codes.filter(c => c.is_tech && c.status === 'active');
const dtLocal = d => new Date(d).toLocaleString('sv-SE', { timeZone: TZ }).slice(0, 16).replace(' ', 'T');
const fromLocal = v => new Date(v + ':00+03:00').toISOString();
const fDT = d => d ? rDate(d) + ' ' + fT(d) : '';
const wSel = (name, sel, all = true) => `<select name="${name}">${all ? '<option value="">—</option>' : ''}${D_().codes.filter(c => c.status !== 'free').map(c => `<option value="${c.code}" ${sel === c.code ? 'selected' : ''}>${esc(c.name || c.code)}</option>`).join('')}</select>`;
const eSel = (name, sel) => `<select name="${name}"><option value="">—</option>${D_().equipment.map(e => `<option ${sel === e.id ? 'selected' : ''}>${esc(e.id)}</option>`).join('')}</select>`;
const fieldBadge = () => { const D = D_(); return D ? D.jobs.filter(j => ['open', 'taken', 'arrived'].includes(j.status)).length + D.accs.filter(a => a.status === 'open').length : 0; };

/* ---------- تنبيهات إضافية ---------- */
function alertsField(out) {
  const D = D_(), now = Date.now(), s = st();
  D.jobs.filter(j => j.status === 'open' && now - new Date(j.created_at) > 30 * 6e4).forEach(j => out.push(['job', `طلب ${JK[j.kind]} من ${j.req_name || cName(j.code)} (${j.equipment_id || ''}) ما استلمه أي بنشري من ${minTxt(mins(j.created_at, new Date()))}`, j.code]));
  D.jobs.filter(j => j.status === 'taken' && now - new Date(j.taken_at) > 2 * H).forEach(j => out.push(['job', `${j.tech_name} استلم طلب ${j.req_name || ''} من ${minTxt(mins(j.taken_at, new Date()))} وما وصل`, j.tech_code]));
  D.accs.filter(a => a.status === 'open').forEach(a => out.push(['acc', `حادث: ${cName(a.code)} — ${a.equipment_id || ''} — ${fDT(a.at)}${a.injuries ? ' — فيه إصابات!' : ''}`, a.code]));
  D.viols.filter(v => v.status === 'open').forEach(v => out.push(['viol', `مخالفة ${v.equipment_id || ''} ${fDT(v.at)} ${v.amount ? money(v.amount) + ' ريال' : ''} — ${v.code ? cName(v.code) : 'السائق غير محدد'}`, v.code]));
  D.mstat.filter(m => m.state === 'overdue').forEach(m => out.push(['oil', `${m.equipment_id}: ${MK[m.kind]} متأخر${m.due_day ? ' (موعده ' + m.due_day + ')' : ''}${m.due_meter != null ? ' (عند العداد ' + m.due_meter + '، الحين ' + (m.cur_meter ?? '—') + ')' : ''}`]));
  D.mstat.filter(m => m.state === 'soon').forEach(m => out.push(['oil', `${m.equipment_id}: ${MK[m.kind]} قرّب موعده${m.due_day ? ' (' + m.due_day + ')' : ''}${m.due_meter != null ? ' (عند العداد ' + m.due_meter + ')' : ''}`]));
}
function lastService(eq) {
  const r = {}; D_().jobs.filter(j => j.equipment_id === eq && j.status === 'done').sort((a, b) => a.done_at < b.done_at ? 1 : -1).forEach(j => { if (!r[j.kind]) r[j.kind] = j; });
  return r;
}
function lastMeter(eq) { const a = D_().att.filter(a => a.equipment_id === eq && (a.meter_out ?? a.meter_in) != null).sort((a, b) => a.in_at < b.in_at ? 1 : -1)[0]; return a ? +(a.meter_out ?? a.meter_in) : null; }
function truckField(e) {
  const sv = lastService(e.id), D = D_(), parts = ['oil', 'filter', 'grease', 'tyre'].filter(k => sv[k]).map(k => `${JK[k]}: ${rDate(sv[k].done_at)}${sv[k].meter != null ? ' (' + sv[k].meter + ')' : ''}`);
  const v = D.viols.filter(x => x.equipment_id === e.id).length, a = D.accs.filter(x => x.equipment_id === e.id).length, m = lastMeter(e.id);
  return `${parts.length ? `<small class="mut">🛠 ${parts.join(' · ')}</small>` : ''}${m != null ? `<small class="mut">🔢 آخر عداد: ${m}</small>` : ''}${v || a ? `<small class="red">${v ? '🚦 ' + v + ' مخالفة ' : ''}${a ? '🚨 ' + a + ' حادث' : ''}</small>` : ''}`;
}

/* ---------- تبويب الميدان ---------- */
function aField() {
  const D = D_(), sec = A.fsec || 'jobs';
  const secs = [['jobs', '🔧 طلبات البنشري', D.jobs.filter(j => ['open', 'taken', 'arrived'].includes(j.status)).length], ['custody', '📦 العهد'], ['fuel', '⛽ الديزل'], ['warns', '⚠ الإنذارات'], ['viols', '🚦 المخالفات', D.viols.filter(v => v.status === 'open').length], ['accs', '🚨 الحوادث', D.accs.filter(a => a.status === 'open').length]];
  const body = { jobs: fJobs, custody: fCustody, fuel: fFuel, warns: fWarns, viols: fViols, accs: fAccs }[sec]();
  return `<h2>الميدان</h2><div class="seg wide">${secs.map(([k, l, n]) => `<button data-a="fsec" data-v="${k}" class="${sec === k ? 'on' : ''}">${l}${n ? ` <b class="dot">${n}</b>` : ''}</button>`).join('')}</div>${body}`;
}
function jobCard(j) {
  const [sl, sc] = JS_AR[j.status];
  return `<div class="card sm jobc st-${j.status}"><div class="sp"><b>🔧 ${JK[j.kind]} · <span dir="ltr">${esc(j.equipment_id || '—')}</span></b><span class="tag ${sc}">${sl}</span></div>
    <small>طلب: <button class="lnk" data-w="${j.code}">${esc(j.req_name || cName(j.code))}</button> · ${fDT(j.created_at)}${j.note ? ' · ' + esc(j.note) : ''}</small>
    ${j.tech_code ? `<small>البنشري: <button class="lnk" data-w="${j.tech_code}">${esc(j.tech_name || cName(j.tech_code))}</button>${j.taken_at ? ' · استلم ' + fT(j.taken_at) : ''}${j.arrive_at ? ' · وصل ' + fT(j.arrive_at) + ` (بعد ${minTxt(mins(j.created_at, j.arrive_at))})` : ''}${j.done_at ? ' · انتهى ' + fT(j.done_at) + ` · <b>مدة الشغل ${minTxt(mins(j.arrive_at, j.done_at))}</b>` : ''}</small>` : ''}
    ${j.work_note ? `<small>🛠 ${esc(j.work_note)}${j.meter != null ? ' · عداد ' + j.meter : ''}</small>` : ''}
    <div class="ph2">${j.photo_path ? thumb(j.photo_path) : ''}${j.arrive_photo ? thumb(j.arrive_photo) : ''}${(j.media || []).map(m => thumb(m)).join('')}${j.done_photo ? thumb(j.done_photo) : ''}${j.voice_path ? `<audio controls preload="none" data-path="${esc(j.voice_path)}"></audio>` : ''}</div>
    ${['open', 'taken'].includes(j.status) ? `<div class="acts"><select class="auto" id="jt${j.id}">${techs().map(t => `<option value="${t.code}" ${t.code === j.tech_code ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select><button class="ghost xs" data-a="jobAssign" data-id="${j.id}">تكليف</button><button class="ghost xs red" data-a="jobCancelA" data-id="${j.id}">إلغاء</button></div>` : ''}</div>`;
}
function fJobs() {
  const D = D_(), active = D.jobs.filter(j => ['open', 'taken', 'arrived'].includes(j.status)), done = D.jobs.filter(j => !['open', 'taken', 'arrived'].includes(j.status));
  return `${techs().length ? '' : '<div class="bar warn">ما فيه بنشري مسجل. افتح صفحة العامل ← البيانات ← «البنشري: نعم».</div>'}
    <form data-f="jobNew" class="card send wrap"><select name="c">${activeCodes().map(c => `<option value="${c.code}">${esc(c.name || c.code)}</option>`).join('')}</select><select name="k">${Object.entries(JK).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>${eSel('e')}<select name="t"><option value="">لكل البناشر</option>${techs().map(t => `<option value="${t.code}">${esc(t.name)}</option>`).join('')}</select><input name="n" placeholder="ملاحظة"><button class="btn">طلب بنشري</button></form>
    <h3>الطلبات الحالية (${active.length})</h3>${active.map(jobCard).join('') || '<p class="mut">لا يوجد</p>'}
    <h3>المنتهية (${done.length})</h3>${done.slice(0, 60).map(jobCard).join('') || '<p class="mut">لا يوجد</p>'}`;
}
function fCustody() {
  const D = D_(), held = D.custody.filter(c => c.status === 'held');
  return `<form data-f="custAdd" class="card frm"><h3>تسليم عهدة</h3><label>العامل${wSel('c', '', false)}</label><label>الشيء<input name="i" required placeholder="جوال، جهاز، عدة…"></label><label>العدد<input name="q" type="number" value="1" min="1" dir="ltr"></label><label>الرقم التسلسلي<input name="s" dir="ltr"></label><label>تاريخ التسليم<input name="d" type="date" value="${rDate()}"></label><label class="chkl"><input type="checkbox" name="ph"> صورة</label><button class="btn">حفظ العهدة</button></form>
    <h3>عند العمال الآن (${held.length})</h3>${D.custody.map(c => `<div class="card sm"><div class="sp"><span>${c.photo_path ? thumb(c.photo_path, 'th sm') : ''} <b>${esc(c.item)}</b>${c.qty > 1 ? ' × ' + c.qty : ''} ${c.serial ? `<small dir="ltr">${esc(c.serial)}</small>` : ''}</span><span class="tag ${c.status === 'held' ? 'green' : c.status === 'returned' ? '' : 'red'}">${CS[c.status]}</span></div>
      <small><button class="lnk" data-w="${c.code}">${esc(cName(c.code))}</button> · سُلّمت ${c.given_day}${c.returned_day ? ' · رجعت ' + c.returned_day : ''}${c.return_note ? ' · ' + esc(c.return_note) : ''}</small>
      ${c.status === 'held' ? `<div class="acts"><button class="ghost xs" data-a="custRet" data-id="${c.id}" data-v="returned">✓ استلمناها</button><button class="ghost xs red" data-a="custRet" data-id="${c.id}" data-v="damaged">تالفة</button><button class="ghost xs red" data-a="custRet" data-id="${c.id}" data-v="lost">مفقودة</button></div>` : ''}</div>`).join('') || '<p class="mut">لا يوجد</p>'}`;
}
function fFuel() {
  const D = D_(), tot = D.fuel.reduce((n, f) => n + (+f.liters || 0), 0), amt = D.fuel.reduce((n, f) => n + (+f.amount || 0), 0);
  return `<div class="kpis"><div><small>عدد التعبئات</small><b>${D.fuel.length}</b></div><div><small>اللترات</small><b>${Math.round(tot)}</b></div><div><small>المبلغ</small><b>${money(amt)}</b></div></div>
    <form data-f="fuelAdd" class="card frm"><h3>تسجيل تعبئة</h3><label>المعدة${eSel('e')}</label><label>السائق${wSel('c')}</label><label>التاريخ<input type="date" name="d" value="${rDate()}"></label><label>اللترات<input name="l" type="number" step="0.01" dir="ltr" required></label><label>المبلغ<input name="a" type="number" step="0.01" dir="ltr"></label><label>العداد<input name="m" type="number" step="0.1" dir="ltr"></label><label>المحطة<input name="s"></label><label class="chkl"><input type="checkbox" name="ph"> صورة الفاتورة</label><button class="btn">حفظ</button></form>
    <div class="tsw"><table class="tbl"><tr><th>التاريخ</th><th>المعدة</th><th>السائق</th><th>لتر</th><th>المبلغ</th><th>العداد</th><th>المحطة</th><th>الفاتورة</th></tr>${D.fuel.map(f => `<tr><td>${f.day}</td><td>${esc(f.equipment_id || '')}</td><td>${esc(cName(f.code))}</td><td>${f.liters ?? ''}</td><td>${f.amount != null ? money(f.amount) : ''}</td><td>${f.meter ?? ''}</td><td>${esc(f.station || '')}</td><td>${f.receipt_path ? thumb(f.receipt_path, 'th sm') : ''}</td></tr>`).join('')}</table></div>`;
}
function fWarns() {
  const D = D_();
  return `<form data-f="warnAdd" class="card frm"><h3>إنذار / جزاء</h3><label>العامل${wSel('c', '', false)}</label><label>النوع<select name="l">${Object.entries(WL).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label>التاريخ<input type="date" name="d" value="${rDate()}"></label><label>السبب<input name="r" required></label>${canMoney() ? '<label>مبلغ الجزاء (يُخصم في التمشيط)<input name="a" type="number" step="0.01" dir="ltr"></label>' : ''}<label class="chkl"><input type="checkbox" name="ph"> صورة إثبات</label><button class="btn red">حفظ الإنذار</button>
    <p class="hint">الإنذار يوصل للعامل في الرسائل، ويضغط «اطلعت عليه» ويتسجل وقت اطلاعه.</p></form>
    ${D.warns.map(w => `<div class="card sm"><div class="sp"><b>${WL[w.level]} — <button class="lnk" data-w="${w.code}">${esc(cName(w.code))}</button></b><small>${w.day}</small></div><p>${esc(w.reason)}${w.amount ? ` · <b class="red">−${money(w.amount)}</b>` : ''} ${w.proof_path ? thumb(w.proof_path, 'th sm') : ''}</p><small class="mut">${w.ack_at ? '✓ اطلع عليه ' + fDT(w.ack_at) : '⏳ لم يطلع بعد'}</small></div>`).join('') || '<p class="mut">لا يوجد</p>'}`;
}
function fViols() {
  const D = D_();
  return `<form data-f="violAdd" class="card frm" id="vf"><h3>مخالفة مرورية</h3><label>المعدة${eSel('e')}</label><label>وقت المخالفة<input type="datetime-local" name="t" required value="${dtLocal(new Date())}"></label>
    <button type="button" class="ghost" data-a="violFind">🔎 مين كان السائق وقتها؟</button><label>السائق${wSel('c')}</label><div id="vfound" class="hint" hidden></div>
    <label>رقم المخالفة<input name="r" dir="ltr"></label><label>نوع المخالفة<input name="k" placeholder="سرعة، وزن، إشارة…"></label><label>المبلغ<input name="a" type="number" step="0.01" dir="ltr"></label><label>المكان<input name="p"></label><label class="chkl"><input type="checkbox" name="ph"> صورة المخالفة</label><button class="btn">حفظ المخالفة</button></form>
    ${D.viols.map(v => `<div class="card sm"><div class="sp"><b>🚦 <span dir="ltr">${esc(v.equipment_id || '—')}</span> · ${fDT(v.at)}</b><span class="tag ${VS[v.status][1]}">${VS[v.status][0]}</span></div>
      <small>${v.code ? `السائق: <button class="lnk" data-w="${v.code}">${esc(cName(v.code))}</button>` : '<span class="red">السائق غير محدد</span>'}${v.kind ? ' · ' + esc(v.kind) : ''}${v.amount ? ' · <b>' + money(v.amount) + ' ريال</b>' : ''}${v.ref_no ? ' · رقم ' + esc(v.ref_no) : ''}${v.place ? ' · ' + esc(v.place) : ''}</small>${v.photo_path ? thumb(v.photo_path, 'th sm') : ''}
      ${v.status === 'open' ? `<div class="acts">${v.code ? `<button class="ghost xs red" data-a="violSt" data-id="${v.id}" data-v="charged">على السائق${canMoney() && v.amount ? ' (خصم من التمشيط)' : ''}</button>` : ''}<button class="ghost xs" data-a="violSt" data-id="${v.id}" data-v="company">على المؤسسة</button><button class="ghost xs" data-a="violSt" data-id="${v.id}" data-v="paid">مدفوعة</button></div>` : ''}</div>`).join('') || '<p class="mut">لا يوجد</p>'}`;
}
function fAccs() {
  const D = D_();
  return `<form data-f="accAdd" class="card frm"><h3>تسجيل حادث</h3><label>السائق${wSel('c')}</label><label>المعدة${eSel('e')}</label><label>الوقت<input type="datetime-local" name="t" value="${dtLocal(new Date())}"></label><label>المكان<input name="p"></label><label>رقم نجم / المرور<input name="n" dir="ltr"></label><label>إصابات<select name="i"><option value="false">لا</option><option value="true">نعم</option></select></label><label>الوصف<input name="d" required></label><label class="chkl"><input type="checkbox" name="ph"> صورة</label><button class="btn red">حفظ</button></form>
    ${D.accs.map(a => `<div class="card sm"><div class="sp"><b>🚨 ${esc(cName(a.code))} · <span dir="ltr">${esc(a.equipment_id || '')}</span></b><span class="tag ${a.status === 'open' ? 'red' : ''}">${a.status === 'open' ? 'مفتوح' : 'مغلق'}</span></div>
      <small>${fDT(a.at)}${a.place ? ' · ' + esc(a.place) : ''}${a.injuries ? ' · <b class="red">فيه إصابات</b>' : ''}${a.najm_no ? ' · نجم ' + esc(a.najm_no) : ''}</small>${a.description ? `<p>${esc(a.description)}</p>` : ''}
      <div class="ph2">${(a.media || []).map(m => thumb(m)).join('')}${a.voice_path ? `<audio controls preload="none" data-path="${esc(a.voice_path)}"></audio>` : ''}${a.lat ? `<a class="ghost xs" target="_blank" href="https://maps.google.com/?q=${a.lat},${a.lng}">📍 الموقع</a>` : ''}</div>
      ${a.admin_note ? `<p class="note">${esc(a.admin_note)}</p>` : ''}${a.status === 'open' ? `<div class="acts"><button class="ghost xs" data-a="accClose" data-id="${a.id}">إغلاق مع ملاحظة</button></div>` : ''}</div>`).join('') || '<p class="mut">لا يوجد</p>'}`;
}

/* ---------- صفحة العامل: العهد والإنذارات ---------- */
function aWorkerField(c) {
  const D = D_(), cu = D.custody.filter(x => x.code === c.code), w = D.warns.filter(x => x.code === c.code);
  return `<section class="card"><h3>📦 العهدة</h3>${cu.map(x => `<div class="li"><span><b>${esc(x.item)}</b>${x.qty > 1 ? ' × ' + x.qty : ''} <small class="mut">${x.given_day}${x.returned_day ? ' → ' + x.returned_day : ''}</small></span><span class="tag ${x.status === 'held' ? 'green' : ''}">${CS[x.status]}</span></div>`).join('') || '<p class="mut">لا يوجد</p>'}
    <button class="ghost xs" data-a="fsecGo" data-v="custody">+ تسليم عهدة</button></section>
    <section class="card"><h3>⚠ الإنذارات</h3>${w.map(x => `<div class="li"><span>${WL[x.level]} · ${esc(x.reason)}${x.amount ? ' · −' + money(x.amount) : ''}</span><small>${x.day} ${x.ack_at ? '✓' : '⏳'}</small></div>`).join('') || '<p class="mut">لا يوجد</p>'}
    <button class="ghost xs" data-a="fsecGo" data-v="warns">+ إنذار</button></section>`;
}

/* ---------- ملف العامل الكامل (من أول يوم) ---------- */
const FILE = {};
function aWorkerFile(c) {
  const f = FILE[c.code];
  if (!f) { loadFile(c.code); return '<p class="mut">جاري تحميل الملف الكامل…</p>'; }
  const ev = f.ev.filter(e => !A.fileF || e.k === A.fileF);
  const kinds = [...new Set(f.ev.map(e => e.k))];
  return `<div class="sp"><h3>الملف الكامل — من أول يوم</h3><button class="ghost sm" onclick="print()">🖨 طباعة</button></div>
    <div class="kpis k6">${f.sum.map(([l, v, cls]) => `<div><small>${l}</small><b class="${cls || ''}">${v}</b></div>`).join('')}</div>
    <section class="card"><h3>الدوام شهر بشهر</h3><div class="tsw"><table class="tbl"><tr><th>الشهر</th><th>أيام</th><th>ساعات</th><th>بدون انصراف</th><th>معدات</th></tr>${f.months.map(m => `<tr><td>${m.ym}</td><td>${m.days}</td><td>${Math.round(hNum(m.ms))}</td><td>${m.open || ''}</td><td>${esc(m.eqs.join('، '))}</td></tr>`).join('')}</table></div></section>
    <div class="seg wide"><button data-a="fileF" data-v="" class="${!A.fileF ? 'on' : ''}">الكل</button>${kinds.map(k => `<button data-a="fileF" data-v="${k}" class="${A.fileF === k ? 'on' : ''}">${EVK[k]}</button>`).join('')}</div>
    <section class="card tl">${ev.map(evRow).join('') || '<p class="mut">لا يوجد</p>'}</section>`;
}
const EVK = { exc: '📝 أعذار', lv: '🌴 إجازات', warn: '⚠ إنذارات', viol: '🚦 مخالفات', acc: '🚨 حوادث', cust: '📦 عهد', job: '🔧 بنشري', fuel: '⛽ ديزل', doc: '📄 وثائق', code: '🔑 الكود', stop: '⛔ أعطال', money: '💵 مالية', att: '🕘 دوام', msg: '💬 رسائل', audit: '✎ تعديلات' };
const evRow = e => `<div class="ev"><small class="mut">${e.t ? (e.t.length > 10 ? fDT(e.t) : e.t) : ''}</small><span>${EVK[e.k].split(' ')[0]} ${e.html}</span></div>`;
async function loadFile(code) {
  const q = (t, f) => f(sb.from(t).select('*'));
  const r = await Promise.all([
    q('attendance', x => x.eq('code', code).order('day')), q('excuses', x => x.eq('code', code)), q('leaves', x => x.eq('code', code)), q('warnings', x => x.eq('code', code)),
    q('violations', x => x.eq('code', code)), q('accidents', x => x.eq('code', code)), q('custody', x => x.eq('code', code)), q('jobs', x => x.eq('code', code)), q('jobs', x => x.eq('tech_code', code)),
    q('fuel', x => x.eq('code', code)), q('documents', x => x.eq('code', code)), q('code_log', x => x.eq('code', code)), q('stops', x => x.eq('code', code)),
    canMoney() ? q('payslip_items', x => x.eq('code', code)) : Promise.resolve({ data: [] }), canMoney() ? q('advances', x => x.eq('code', code)) : Promise.resolve({ data: [] }), canMoney() ? q('payslips', x => x.eq('code', code)) : Promise.resolve({ data: [] })
  ]);
  const [att, exc, lv, wr, vi, ac, cu, jb, jt, fu, dc, lg, sp, it, ad, ps] = r.map(x => x.data || []);
  const c = cOf(code), sh = shiftOf(c, D_().shifts), ev = [];
  exc.forEach(e => ev.push({ k: 'exc', t: e.day, html: `${{ short: 'يوم ناقص', absent: 'غياب', sick: 'مرض' }[e.kind]}: ${esc(e.text || '')} ${excTag(e)}${e.note ? ' · ' + esc(e.note) : ''}` }));
  lv.forEach(l => ev.push({ k: 'lv', t: l.from_day, html: `إجازة ${{ annual: 'سنوية', paid: 'مدفوعة', unpaid: 'بدون راتب' }[l.kind]} ${l.from_day} → ${l.to_day || 'مفتوحة'} (${{ requested: 'طلب', approved: 'معتمدة', rejected: 'مرفوضة', ended: 'انتهت' }[l.status]})` }));
  wr.forEach(w => ev.push({ k: 'warn', t: w.day, html: `${WL[w.level]}: ${esc(w.reason)}${w.amount ? ' −' + money(w.amount) : ''} ${w.ack_at ? '✓' : ''}` }));
  vi.forEach(v => ev.push({ k: 'viol', t: v.at, html: `مخالفة ${esc(v.kind || '')} ${esc(v.equipment_id || '')} ${v.amount ? money(v.amount) + ' ريال' : ''} (${VS[v.status][0]})` }));
  ac.forEach(a => ev.push({ k: 'acc', t: a.at, html: `حادث ${esc(a.equipment_id || '')}: ${esc(a.description || '')}${a.injuries ? ' — إصابات' : ''}` }));
  cu.forEach(x => { ev.push({ k: 'cust', t: x.given_day, html: `استلم عهدة: ${esc(x.item)}${x.qty > 1 ? ' × ' + x.qty : ''}` }); if (x.returned_day) ev.push({ k: 'cust', t: x.returned_day, html: `${CS[x.status]}: ${esc(x.item)}` }); });
  jb.filter(j => j.tech_code !== code).forEach(j => ev.push({ k: 'job', t: j.created_at, html: `طلب بنشري (${JK[j.kind]}) ${esc(j.equipment_id || '')} — ${JS_AR[j.status][0]}${j.tech_name ? ' · ' + esc(j.tech_name) : ''}` }));
  jt.forEach(j => ev.push({ k: 'job', t: j.done_at || j.created_at, html: `شغل بنشري: ${JK[j.kind]} ${esc(j.equipment_id || '')} لـ ${esc(j.req_name || '')} — ${JS_AR[j.status][0]}${j.done_at ? ' · ' + minTxt(mins(j.arrive_at, j.done_at)) : ''}` }));
  fu.forEach(f => ev.push({ k: 'fuel', t: f.day, html: `ديزل ${f.liters || ''} لتر ${f.amount ? money(f.amount) + ' ريال' : ''} ${esc(f.equipment_id || '')}` }));
  dc.forEach(d => ev.push({ k: 'doc', t: d.created_at, html: `وثيقة ${{ iqama: 'إقامة', license: 'رخصة', medical: 'تقرير طبي', other: 'أخرى' }[d.kind]}${d.expiry ? ' تنتهي ' + d.expiry : ''} ${d.path ? thumb(d.path, 'th sm') : ''}` }));
  lg.forEach(l => ev.push({ k: 'code', t: l.at, html: `${esc(l.action)} ${esc(l.detail || '')}` }));
  sp.filter(s => ['brk', 'flat', 'sick'].includes(s.reason)).forEach(s => ev.push({ k: 'stop', t: s.started_at, html: `${esc(L.ar.r[s.reason])}${s.note ? ': ' + esc(s.note) : ''}` }));
  it.forEach(i => ev.push({ k: 'money', t: i.created_at || i.month, html: `${{ bonus: 'مكافأة', deduction: 'خصم', advance: 'سلفة' }[i.kind]} ${money(i.amount)} — ${esc(i.reason)} (${i.month})` }));
  ad.forEach(a => ev.push({ k: 'money', t: a.created_at, html: `طلب سلفة ${money(a.amount)} (${{ requested: 'طلب', approved: 'موافق', rejected: 'مرفوض' }[a.status]})` }));
  ps.forEach(p => ev.push({ k: 'money', t: p.approved_at || p.month, html: `تمشيط ${p.month}: ${p.status === 'approved' ? 'معتمد' : 'مسودة'}${p.final_amount != null ? ' · ' + money(p.final_amount) : ''}${p.rating ? ' · ' + esc(p.rating) : ''}` }));
  ev.sort((a, b) => String(a.t) < String(b.t) ? 1 : -1);
  const byM = {}; att.forEach(a => { const m = byM[a.day.slice(0, 7)] = byM[a.day.slice(0, 7)] || { ym: a.day.slice(0, 7), days: 0, ms: 0, open: 0, eqs: [] }; if (a.in_at) m.days++; m.ms += netMs(a, sh, sp); if (a.in_at && !a.out_at) m.open++; if (a.equipment_id && !m.eqs.includes(a.equipment_id)) m.eqs.push(a.equipment_id); });
  const sum = [['أيام عمل', att.filter(a => a.in_at).length], ['أعذار', exc.length], ['إنذارات', wr.length, wr.length ? 'red' : ''], ['مخالفات', vi.length, vi.length ? 'red' : ''], ['حوادث', ac.length, ac.length ? 'red' : ''], ['عهد عنده', cu.filter(x => x.status === 'held').length]];
  if (c.is_tech) sum.push(['شغلات بنشري', jt.filter(j => j.status === 'done').length]);
  FILE[code] = { ev, months: Object.values(byM).reverse(), sum };
  if (A.view === code && A.sec === 'file') aRender(true);
}

/* ---------- الأرشيف: كل شيء صار في تاريخ معيّن ---------- */
function aArchive() {
  const a = A.arc || { from: rDate(), to: rDate(), c: '', e: '' };
  return `<h2>الأرشيف</h2><p class="mut sm">اختر يوم أو فترة، ويطلع لك كل شيء انسجل فيها: الدوام، التوقفات، الأعذار، البنشري، الديزل، المخالفات، الحوادث، العهد، الإنذارات، الرسائل، والتعديلات.</p>
    <div class="card"><b>أرشيف شهر كامل</b><div class="chips" style="margin-top:8px">${arcMonths().map(m => `<button type="button" class="${a.from === m.f && a.to === m.t ? 'on' : ''}" onclick="arcMonth('${m.f}','${m.t}')">${m.l}</button>`).join('')}</div></div>
    <form data-f="arcGo" class="card send wrap"><label>من<input type="date" name="f" value="${a.from}"></label><label>إلى<input type="date" name="t" value="${a.to}"></label><label>العامل${wSel('c', a.c)}</label><label>المعدة${eSel('e', a.e)}</label><button class="btn">عرض</button><button type="button" class="ghost" onclick="print()">🖨 طباعة</button></form>
    ${A.arcRes ? arcView(A.arcRes) : ''}`;
}
const AR_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function arcMonths() {
  const t = rDate(), out = []; let y = +t.slice(0, 4), m = +t.slice(5, 7);
  for (let i = 0; i < 6; i++) {
    const ym = `${y}-${pad(m)}`, f = ym + '-01', last = addDays(`${m === 12 ? y + 1 : y}-${pad(m === 12 ? 1 : m + 1)}-01`, -1);
    out.push({ f, t: last < t ? last : t, l: `${AR_M[m - 1]} ${y}` });
    if (--m === 0) { m = 12; y--; }
  }
  return out;
}
async function arcMonth(f, t) {
  const a = A.arc || { c: '', e: '' }; A.arc = { from: f, to: t, c: a.c || '', e: a.e || '' };
  toast('جاري تحميل أرشيف الشهر…'); A.arcRes = await arcLoad(A.arc); aRender(true);
}
async function arcLoad(a) {
  const f = a.from, tEx = addDays(a.to, 1), fi = at(f, '00:00').toISOString(), ti = at(tEx, '00:00').toISOString();
  const q = (t, col, lo, hi) => sb.from(t).select('*').gte(col, lo).lt(col, hi);
  const r = await Promise.all([q('attendance', 'day', f, tEx), q('stops', 'day', f, tEx), q('excuses', 'day', f, tEx), q('jobs', 'day', f, tEx), q('fuel', 'day', f, tEx), q('warnings', 'day', f, tEx),
    q('violations', 'at', fi, ti), q('accidents', 'at', fi, ti), q('custody', 'given_day', f, tEx), q('messages', 'created_at', fi, ti), isMgr() ? q('audit', 'at', fi, ti) : Promise.resolve({ data: [] }), q('leaves', 'from_day', f, tEx), q('documents', 'created_at', fi, ti)]);
  const bad = r.find(x => x.error); if (bad) toast(friendly(bad.error), true);
  const [att, stp, exc, jb, fu, wr, vi, ac, cu, ms, au, lv, dc] = r.map(x => x.data || []), ev = [];
  const ok = x => (!a.c || x.code === a.c || x.tech_code === a.c) && (!a.e || x.equipment_id === a.e);
  att.filter(ok).forEach(x => { if (x.in_at) ev.push({ k: 'att', t: x.in_at, c: x.code, html: `بداية دوام ${esc(cName(x.code))} · ${esc(x.equipment_id || '')}${x.meter_in != null ? ' · عداد ' + x.meter_in : ''} ${thumb(x.in_photo, 'th sm')}` }); if (x.out_at) ev.push({ k: 'att', t: x.out_at, c: x.code, html: `نهاية دوام ${esc(cName(x.code))}${x.meter_out != null ? ' · عداد ' + x.meter_out : ''}${x.ot_claim ? ' · 🌙 أوفر تايم' : ''} ${x.out_photo ? thumb(x.out_photo, 'th sm') : ''}` }); if (!x.in_at) ev.push({ k: 'att', t: x.day, c: x.code, html: `${esc(cName(x.code))}: ${{ absent: 'غياب', leave: 'إجازة', manual: 'حضور يدوي' }[x.status] || x.status}` }); });
  stp.filter(x => !a.e && ok(x)).forEach(x => ev.push({ k: 'stop', t: x.started_at, c: x.code, html: `توقف ${esc(cName(x.code))}: ${esc(L.ar.r[x.reason] || x.reason)} ${fT(x.started_at)}–${x.ended_at ? fT(x.ended_at) : '…'}${x.note ? ' · ' + esc(x.note) : ''} ${x.media_path ? thumb(x.media_path, 'th sm') : ''}` }));
  exc.filter(x => !a.e && ok(x)).forEach(x => ev.push({ k: 'exc', t: x.created_at || x.day, c: x.code, html: `عذر ${esc(cName(x.code))} (${x.day}): ${esc(x.text || '')} ${excTag(x)}` }));
  jb.filter(ok).forEach(j => ev.push({ k: 'job', t: j.created_at, c: j.code, html: `طلب بنشري ${JK[j.kind]} من ${esc(j.req_name || '')} · ${esc(j.equipment_id || '')} — ${JS_AR[j.status][0]}${j.tech_name ? ' · ' + esc(j.tech_name) : ''}${j.done_at ? ' · المدة ' + minTxt(mins(j.arrive_at, j.done_at)) : ''}` }));
  fu.filter(ok).forEach(x => ev.push({ k: 'fuel', t: x.created_at || x.day, c: x.code, html: `ديزل ${esc(x.equipment_id || '')} ${x.liters || ''} لتر ${x.amount ? money(x.amount) + ' ريال' : ''} (${esc(cName(x.code))})` }));
  wr.filter(x => !a.e && ok(x)).forEach(x => ev.push({ k: 'warn', t: x.created_at || x.day, c: x.code, html: `${WL[x.level]} لـ ${esc(cName(x.code))}: ${esc(x.reason)}` }));
  vi.filter(ok).forEach(x => ev.push({ k: 'viol', t: x.at, c: x.code, html: `مخالفة ${esc(x.equipment_id || '')} ${esc(x.kind || '')} ${x.amount ? money(x.amount) : ''} — ${x.code ? esc(cName(x.code)) : 'سائق غير محدد'}` }));
  ac.filter(ok).forEach(x => ev.push({ k: 'acc', t: x.at, c: x.code, html: `حادث ${esc(cName(x.code))} ${esc(x.equipment_id || '')}: ${esc(x.description || '')}` }));
  cu.filter(x => !a.e && ok(x)).forEach(x => ev.push({ k: 'cust', t: x.created_at || x.given_day, c: x.code, html: `عهدة ${esc(x.item)} لـ ${esc(cName(x.code))}` }));
  lv.filter(x => !a.e && ok(x)).forEach(x => ev.push({ k: 'lv', t: x.created_at || x.from_day, c: x.code, html: `إجازة ${esc(cName(x.code))} من ${x.from_day}` }));
  dc.filter(x => !a.e && ok(x)).forEach(x => ev.push({ k: 'doc', t: x.created_at, c: x.code, html: `وثيقة ${esc(cName(x.code))} ${x.path ? thumb(x.path, 'th sm') : ''}` }));
  ms.filter(x => !a.e && ok(x)).forEach(x => ev.push({ k: 'msg', t: x.created_at, c: x.code, html: `${x.from_staff ? 'رسالة للعامل' : 'رسالة من'} ${esc(cName(x.code))}: ${esc(x.body || '🎤')}` }));
  au.filter(x => !a.c || String(x.row_key || '').startsWith(a.c)).forEach(x => ev.push({ k: 'audit', t: x.at, html: `${esc(x.by_name || '')}: ${{ insert: 'إضافة', update: 'تعديل', delete: 'حذف' }[x.action]} في ${TBL_AR[x.tbl] || x.tbl} ${esc(x.row_key || '')}` }));
  ev.sort((x, y) => String(x.t) < String(y.t) ? -1 : 1);
  return { a, ev };
}
function arcView(r) {
  const byDay = {}; r.ev.forEach(e => { const d = String(e.t).length > 10 ? rDate(e.t) : e.t; (byDay[d] = byDay[d] || []).push(e); });
  const cnt = {}; r.ev.forEach(e => cnt[e.k] = (cnt[e.k] || 0) + 1);
  return `<div class="chips">${Object.entries(cnt).map(([k, n]) => `<span class="tag">${EVK[k]} ${n}</span>`).join('')}</div>
    ${Object.keys(byDay).sort().map(d => `<section class="card tl"><h3>${d} — ${new Date(d + 'T12:00:00Z').toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'long' })}</h3>${byDay[d].map(e => `<div class="ev"><small class="mut">${String(e.t).length > 10 ? fT(e.t) : ''}</small><span>${EVK[e.k].split(' ')[0]} ${e.html}</span></div>`).join('')}</section>`).join('') || '<p class="mut">ما انسجل شيء في هذي الفترة</p>'}`;
}

/* ---------- التقرير: الميدان للأسبوع والشهر ---------- */
function fieldSummary(from, to, title) {
  const D = D_(), inR = d => d && d >= from && d <= to, dOf = x => String(x).length > 10 ? rDate(x) : x;
  const jb = D.jobs.filter(j => inR(j.day)), done = jb.filter(j => j.status === 'done'), fu = D.fuel.filter(f => inR(f.day));
  const vi = D.viols.filter(v => inR(dOf(v.at))), ac = D.accs.filter(a => inR(dOf(a.at))), wr = D.warns.filter(w => inR(w.day));
  const cg = D.custody.filter(c => inR(c.given_day)), cr = D.custody.filter(c => inR(c.returned_day));
  const byT = {}; done.forEach(j => { const t = byT[j.tech_code] = byT[j.tech_code] || { n: 0, resp: [], dur: [], kinds: {} }; t.n++; const r = mins(j.created_at, j.arrive_at), d = mins(j.arrive_at, j.done_at); if (r != null && j.code !== j.tech_code) t.resp.push(r); if (d != null) t.dur.push(d); t.kinds[j.kind] = (t.kinds[j.kind] || 0) + 1; });
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  const byEq = {}; fu.forEach(f => { const e = byEq[f.equipment_id || '—'] = byEq[f.equipment_id || '—'] || { l: 0, a: 0 }; e.l += +f.liters || 0; e.a += +f.amount || 0; });
  return `<h2>${title}</h2><section class="card"><p class="big2">طلبات البنشري ${jb.length} (تم ${done.length}${jb.filter(j => j.status === 'open').length ? '، بدون استلام ' + jb.filter(j => j.status === 'open').length : ''}) · ديزل ${Math.round(fu.reduce((n, f) => n + (+f.liters || 0), 0))} لتر بـ ${money(fu.reduce((n, f) => n + (+f.amount || 0), 0))} ريال · مخالفات ${vi.length} بـ ${money(vi.reduce((n, v) => n + (+v.amount || 0), 0))} ريال · حوادث ${ac.length} · إنذارات ${wr.length} · عهد مسلّمة ${cg.length} ومستلمة ${cr.length}</p>
    ${Object.keys(JK).filter(k => jb.some(j => j.kind === k)).map(k => `<span class="tag">${JK[k]}: ${jb.filter(j => j.kind === k).length}</span>`).join(' ')}</section>
    ${Object.keys(byT).length ? `<div class="tsw"><table class="tbl"><tr><th>البنشري</th><th>الشغلات</th><th>متوسط الوصول</th><th>متوسط مدة الشغل</th><th>مجموع الشغل</th><th>الأنواع</th></tr>${Object.entries(byT).map(([c, t]) => `<tr><td><button class="lnk" data-w="${c}">${esc(cName(c))}</button></td><td>${t.n}</td><td>${minTxt(avg(t.resp))}</td><td>${minTxt(avg(t.dur))}</td><td>${minTxt(t.dur.reduce((x, y) => x + y, 0))}</td><td>${Object.entries(t.kinds).map(([k, n]) => JK[k] + ' ' + n).join('، ')}</td></tr>`).join('')}</table></div>` : ''}
    ${Object.keys(byEq).length ? `<div class="tsw"><table class="tbl"><tr><th>المعدة</th><th>لتر ديزل</th><th>المبلغ</th></tr>${Object.entries(byEq).map(([e, x]) => `<tr><td>${esc(e)}</td><td>${Math.round(x.l)}</td><td>${money(x.a)}</td></tr>`).join('')}</table></div>` : ''}`;
}
function aReportsField() {
  return fieldSummary(addDays(A.wend, -6), A.wend, `الميدان — الأسبوع (${addDays(A.wend, -6)} → ${A.wend})`) + fieldSummary(A.ym + '-01', A.ym + '-' + pad(daysIn(A.ym)), `الميدان — شهر ${A.ym}`);
}

/* ---------- الإجراءات ---------- */
async function aActField(act, d, el, ev, run) {
  const D = D_(), id = d.id ? +d.id : null;
  const photo = async (on, prefix) => { if (!on) return null; const v = await pickImage(); return v ? uploadAdmin(v) : null; };
  const deduct = async (code, amount, reason) => { if (!canMoney() || !amount || !code) return; await sb.from('payslip_items').insert({ code, month: rYM(), kind: 'deduction', amount, reason }); };
  switch (act) {
    case 'fsec': A.fsec = d.v; return aRender();
    case 'fsecGo': A.view = null; A.tab = 'field'; A.fsec = d.v; return aRender();
    case 'fileF': A.fileF = d.v || null; return aRender(true);
    case 'jobNew': return run(sb.from('jobs').insert({ code: el.c.value, kind: el.k.value, equipment_id: el.e.value || null, tech_code: el.t.value || null, note: el.n.value || null }), 'تم إرسال الطلب');
    case 'jobAssign': { const t = $('#jt' + id).value; if (!t) return; const c = cOf(t); return run(sb.from('jobs').update({ tech_code: t, tech_name: c.name, tech_phone: c.phone, status: 'taken', taken_at: new Date().toISOString() }).eq('id', id), 'تم التكليف'); }
    case 'jobCancelA': if (!confirm('إلغاء الطلب؟')) return; return run(sb.rpc('job_cancel', { p_id: id, p_note: 'من الإدارة' }), 'أُلغي');
    case 'custAdd': { const p = await photo(el.ph.checked); return run(sb.from('custody').insert({ code: el.c.value, item: el.i.value.trim(), qty: +el.q.value || 1, serial: el.s.value || null, given_day: el.d.value, photo_path: p }), 'تم تسجيل العهدة'); }
    case 'custRet': { const n = prompt('ملاحظة (اختياري):') ?? ''; return run(sb.from('custody').update({ status: d.v, returned_day: rDate(), return_note: n || null }).eq('id', id), 'تم'); }
    case 'fuelAdd': { const p = await photo(el.ph.checked); return run(sb.from('fuel').insert({ equipment_id: el.e.value || null, code: el.c.value || null, day: el.d.value, liters: +el.l.value, amount: el.a.value ? +el.a.value : null, meter: el.m.value ? +el.m.value : null, station: el.s.value || null, receipt_path: p }), 'تم'); }
    case 'warnAdd': {
      const p = await photo(el.ph.checked), amt = el.a && el.a.value ? +el.a.value : null;
      const ok = await run(sb.from('warnings').insert({ code: el.c.value, level: el.l.value, day: el.d.value, reason: el.r.value.trim(), amount: amt, proof_path: p }), 'تم حفظ الإنذار');
      if (ok && amt) { await deduct(el.c.value, amt, 'جزاء: ' + el.r.value.trim()); await aLoad(); aRender(true); }
      return;
    }
    case 'violFind': {
      const f = $('#vf'), e = f.elements.e.value, t = f.elements.t.value, box = $('#vfound');
      if (!e || !t) return toast('اختر المعدة والوقت', true);
      const r = await sb.rpc('driver_at', { p_eq: e, p_at: fromLocal(t) });
      if (r.error) return toast(friendly(r.error), true);
      box.hidden = false;
      if (!r.data || !r.data.length) { box.textContent = 'ما فيه أحد مسجل دوام على هذي المعدة في هذا الوقت'; return; }
      f.elements.c.value = r.data[0].code;
      box.innerHTML = r.data.map(x => `👤 <b>${esc(x.name)}</b> — دوام ${x.day} من ${fT(x.in_at)} إلى ${x.out_at ? fT(x.out_at) : '…'}`).join('<br>');
      return;
    }
    case 'violAdd': { const p = await photo(el.ph.checked); return run(sb.from('violations').insert({ equipment_id: el.e.value || null, at: fromLocal(el.t.value), code: el.c.value || null, ref_no: el.r.value || null, kind: el.k.value || null, amount: el.a.value ? +el.a.value : null, place: el.p.value || null, photo_path: p }), 'تم حفظ المخالفة'); }
    case 'violSt': {
      const v = D.viols.find(x => x.id === id);
      const ok = await run(sb.from('violations').update({ status: d.v }).eq('id', id), 'تم');
      if (ok && d.v === 'charged' && v.amount && canMoney()) { await deduct(v.code, +v.amount, 'مخالفة مرورية ' + (v.ref_no || '') + ' ' + rDate(v.at)); toast('أُضيف خصم في تمشيط هذا الشهر'); await aLoad(); aRender(true); }
      return;
    }
    case 'accAdd': { const p = await photo(el.ph.checked); return run(sb.from('accidents').insert({ code: el.c.value || null, equipment_id: el.e.value || null, at: fromLocal(el.t.value), place: el.p.value || null, najm_no: el.n.value || null, injuries: el.i.value === 'true', description: el.d.value, media: p ? [p] : [] }), 'تم'); }
    case 'accClose': { const n = prompt('ملاحظة الإغلاق (وش صار بعدين):'); if (n == null) return; return run(sb.from('accidents').update({ status: 'closed', admin_note: n }).eq('id', id), 'أُغلق'); }
    case 'arcGo': {
      A.arc = { from: el.f.value || rDate(), to: el.t.value || el.f.value || rDate(), c: el.c.value, e: el.e.value };
      if (A.arc.to < A.arc.from) A.arc.to = A.arc.from;
      if (daysTo(A.arc.to) - daysTo(A.arc.from) > 62) return toast('الفترة طويلة، اختر شهرين أو أقل', true);
      toast('جاري التحميل…'); A.arcRes = await arcLoad(A.arc); return aRender(true);
    }
  }
}

/* ---------- مواعيد صيانة القلابات ---------- */
const MK = { oil: 'تغيير الزيت', filter: 'تغيير الفلاتر', grease: 'التشحيم', tyre: 'الكفرات', brake: 'الفرامل', service: 'الصيانة الدورية', other: 'أخرى' };
const MS = { overdue: ['متأخر', 'red'], soon: ['قرّب', 'amber'], ok: ['سليم', 'green'], unknown: ['ما سُجّل قبل', ''] };
const maintBadge = () => { const D = D_(); return D && D.mstat ? D.mstat.filter(m => m.state === 'overdue').length : 0; };
const SUGGESTED = [['oil', 90, 'تغيير زيت المكينة'], ['filter', 180, 'فلتر زيت + هواء + ديزل'], ['grease', 7, 'تشحيم أسبوعي'], ['tyre', 30, 'فحص الكفرات والضغط'], ['brake', 90, 'فحص الفرامل'], ['service', 180, 'صيانة دورية شاملة']];
function aMaint() {
  const D = D_(), st_ = D.mstat, f = A.mf || 'due';
  const docs = D.equipment.flatMap(e => [['istimara_exp', 'الاستمارة'], ['insurance_exp', 'التأمين'], ['inspection_exp', 'الفحص الدوري'], ['opcard_exp', 'كرت التشغيل']].filter(([k]) => e[k]).map(([k, l]) => ({ e: e.id, l, d: e[k], n: daysTo(e[k]) })));
  const row = m => `<div class="li"><span><b>${MK[m.kind]}</b>${m.title ? ` <small class="mut">${esc(m.title)}</small>` : ''}<br><small class="mut">كل ${[m.every_days ? m.every_days + ' يوم' : '', m.every_meter ? m.every_meter + ' عداد' : ''].filter(Boolean).join(' أو ')} · آخر مرة: ${m.last_day || '—'}${m.last_meter != null ? ' (' + m.last_meter + ')' : ''} · الموعد: ${m.due_day || ''}${m.due_meter != null ? ' / عداد ' + m.due_meter : ''}${m.cur_meter != null ? ' · العداد الحين ' + m.cur_meter : ''}</small></span><span><span class="tag ${MS[m.state][1]}">${MS[m.state][0]}</span> <button class="ghost xs" data-a="mDone" data-e="${esc(m.equipment_id)}" data-k="${m.kind}">✓ تم</button></span></div>`;
  const byEq = {}; st_.forEach(m => (byEq[m.equipment_id] = byEq[m.equipment_id] || []).push(m));
  const list = f === 'due' ? st_.filter(m => m.state === 'overdue' || m.state === 'soon') : st_;
  const n = s => st_.filter(m => m.state === s).length;
  let h = `<div class="kpis"><div><small>متأخر</small><b class="red">${n('overdue')}</b></div><div><small>قرّب موعده</small><b class="amber">${n('soon')}</b></div><div><small>ما سُجّل قبل</small><b>${n('unknown')}</b></div></div>`;
  if (!D.mplans.length) h += `<section class="card"><p>ما فيه خطط صيانة. تبي نضيف الخطط المقترحة لكل القلابات؟ (تقدر تعدّلها بعدين)</p><p class="mut sm">${SUGGESTED.map(x => `${MK[x[0]]} كل ${x[1]} يوم`).join(' · ')}</p><button class="btn" data-a="mSuggest">إضافة الخطط المقترحة</button></section>`;
  h += `<div class="seg wide"><button data-a="mf" data-v="due" class="${f === 'due' ? 'on' : ''}">المستحق الحين</button><button data-a="mf" data-v="all" class="${f === 'all' ? 'on' : ''}">كل القلابات</button><button data-a="mf" data-v="plans" class="${f === 'plans' ? 'on' : ''}">الخطط</button><button data-a="mf" data-v="log" class="${f === 'log' ? 'on' : ''}">السجل</button></div>`;
  if (f === 'plans') {
    h += `<section class="card">${D.mplans.map(p => `<div class="li"><span><b>${MK[p.kind]}</b> ${p.title ? esc(p.title) : ''} — ${p.equipment_id ? 'القلاب ' + esc(p.equipment_id) : 'كل القلابات'}<br><small class="mut">كل ${[p.every_days ? p.every_days + ' يوم' : '', p.every_meter ? p.every_meter + ' عداد' : ''].filter(Boolean).join(' أو ')}</small></span><button class="ghost xs red" data-a="mPlanDel" data-id="${p.id}">حذف</button></div>`).join('') || '<p class="mut">لا يوجد</p>'}</section>
      <form data-f="mPlanAdd" class="card frm"><h3>إضافة خطة</h3><label>القلاب<select name="e"><option value="">كل القلابات</option>${D.equipment.map(e => `<option>${esc(e.id)}</option>`).join('')}</select></label><label>النوع<select name="k">${Object.entries(MK).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label>كل كم يوم<input name="d" type="number" min="1" dir="ltr"></label><label>أو كل كم عداد (كم/ساعة)<input name="m" type="number" min="1" dir="ltr"></label><label>وصف<input name="t"></label><button class="btn">حفظ</button>
      <p class="hint">خطة القلاب نفسه تتقدّم على خطة «كل القلابات». إذا حطيت أيام وعداد، أيهم يجي أول ينبّه. العداد يُؤخذ من قراءات السائقين عند بداية ونهاية الدوام.</p></form>`;
  } else if (f === 'log') {
    h += `<form data-f="mLog" class="card frm"><h3>تسجيل صيانة (ورشة / وكالة)</h3><label>القلاب<select name="e">${D.equipment.map(e => `<option>${esc(e.id)}</option>`).join('')}</select></label><label>النوع<select name="k">${Object.entries(MK).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label>التاريخ<input type="date" name="d" value="${rDate()}"></label><label>العداد<input name="m" type="number" step="0.1" dir="ltr"></label><label>التكلفة<input name="c" type="number" step="0.01" dir="ltr"></label><label>الورشة<input name="w"></label><label>ملاحظة<input name="n"></label><label class="chkl"><input type="checkbox" name="ph"> صورة الفاتورة</label><button class="btn">حفظ</button></form>
      <p class="mut sm">شغل البنشري (زيت، فلاتر، تشحيم، كفرات) ينحسب تلقائياً من طلباته.</p>
      <div class="tsw"><table class="tbl"><tr><th>التاريخ</th><th>القلاب</th><th>النوع</th><th>العداد</th><th>التكلفة</th><th>بواسطة</th><th>ملاحظة</th></tr>
      ${[...D.mlog.map(l => ({ d: l.day, e: l.equipment_id, k: l.kind, m: l.meter, c: l.cost, by: l.workshop || 'ورشة', n: l.note, p: l.photo_path })), ...D.jobs.filter(j => j.status === 'done' && MK[j.kind] && j.kind !== 'other').map(j => ({ d: rDate(j.done_at), e: j.equipment_id, k: j.kind, m: j.meter, by: '🔧 ' + (j.tech_name || ''), n: j.work_note }))].sort((a, b) => a.d < b.d ? 1 : -1)
        .map(r => `<tr><td>${r.d}</td><td>${esc(r.e || '')}</td><td>${MK[r.k]}</td><td>${r.m ?? ''}</td><td>${r.c != null ? money(r.c) : ''}</td><td>${esc(r.by)}</td><td>${esc(r.n || '')} ${r.p ? thumb(r.p, 'th sm') : ''}</td></tr>`).join('')}</table></div>`;
  } else {
    const eqs = Object.keys(byEq).filter(e => list.some(m => m.equipment_id === e));
    h += eqs.map(e => `<section class="card"><h3 dir="ltr" style="text-align:start">🚚 ${esc(e)}</h3>${byEq[e].filter(m => list.includes(m)).sort((a, b) => ['overdue', 'soon', 'unknown', 'ok'].indexOf(a.state) - ['overdue', 'soon', 'unknown', 'ok'].indexOf(b.state)).map(row).join('')}</section>`).join('') || `<p class="mut">${f === 'due' ? 'ما فيه صيانة مستحقة 👍' : 'لا يوجد'}</p>`;
    const dd = docs.filter(x => f === 'all' || x.n <= 30).sort((a, b) => a.n - b.n);
    if (dd.length) h += `<section class="card"><h3>📄 أوراق القلابات</h3>${dd.map(x => `<div class="li"><span><b dir="ltr">${esc(x.e)}</b> · ${x.l}</span><span class="tag ${x.n < 0 ? 'red' : x.n <= 30 ? 'amber' : 'green'}">${x.d}${x.n < 0 ? ' منتهي' : x.n <= 30 ? ' (' + x.n + ' يوم)' : ''}</span></div>`).join('')}</section>`;
    h += '<p class="mut sm">تواريخ الاستمارة والتأمين والفحص الدوري وكرت التشغيل تتعدل من «السائقين» ← «تعديل».</p>';
  }
  return h;
}
const _aActField = aActField;
aActField = async function (act, d, el, ev, run) {
  switch (act) {
    case 'tsec': A.tsec = d.v; return aRender();
    case 'mf': A.mf = d.v; return aRender();
    case 'mSuggest': return run(sb.from('maint_plans').insert(SUGGESTED.map(([k, days, t]) => ({ kind: k, every_days: days, title: t }))), 'أُضيفت الخطط');
    case 'mPlanAdd': if (!el.d.value && !el.m.value) return toast('حدد الأيام أو العداد', true); return run(sb.from('maint_plans').insert({ equipment_id: el.e.value || null, kind: el.k.value, every_days: el.d.value ? +el.d.value : null, every_meter: el.m.value ? +el.m.value : null, title: el.t.value || null }), 'تم');
    case 'mPlanDel': if (!confirm('حذف الخطة؟')) return; return run(sb.from('maint_plans').delete().eq('id', d.id), 'حُذفت');
    case 'mLog': { const p = el.ph.checked ? await pickImage().then(v => v ? uploadAdmin(v) : null) : null; return run(sb.from('maint_log').insert({ equipment_id: el.e.value, kind: el.k.value, day: el.d.value, meter: el.m.value ? +el.m.value : null, cost: el.c.value ? +el.c.value : null, workshop: el.w.value || null, note: el.n.value || null, photo_path: p }), 'تم تسجيل الصيانة'); }
    case 'mDone': { const m = prompt(`تم ${MK[d.k]} للقلاب ${d.e} اليوم.\nقراءة العداد (اختياري):`); if (m == null) return; const v = parseFloat(toLatin(m)); return run(sb.from('maint_log').insert({ equipment_id: d.e, kind: d.k, meter: isNaN(v) ? null : v }), 'تم التسجيل'); }
  }
  return _aActField(act, d, el, ev, run);
};
