/* =====================================================================
   تقرير القلابات الشهري + سبب الوقوف المباشر لكل قلاب
   ===================================================================== */
'use strict';
const RS_AR = r => (L.ar.r && L.ar.r[r]) || r;
const BRK_R = ['brk', 'flat'];

/* حالة القلاب الحين: شغّال / واقف (وليش) / معطّل / ما عليه أحد */
function truckNow(e) {
  const D = D_(), today = rDate();
  if (e.status === 'broken') return { k: 'broken', t: '🔧 معطّل' + (e.broken_note ? ': ' + e.broken_note : '') };
  const att = D.att.filter(a => a.equipment_id === e.id && a.day >= addDays(today, -1) && a.in_at && !a.out_at);
  for (const a of att) {
    const s = D.stops.filter(x => x.code === a.code && x.day === a.day && !x.ended_at).pop();
    if (s) return { k: 'stop', t: `⛔ واقف من ${fT(s.started_at)} (${minTxt(mins(s.started_at, new Date()))}) — ${RS_AR(s.reason)}${s.note ? ' · ' + s.note : ''} — ${cName(a.code)}`, s };
  }
  if (att.length) return { k: 'run', t: `🟢 شغّال الحين — ${att.map(a => cName(a.code)).join(' و')} من ${fT(att[0].in_at)}` };
  const done = D.att.filter(a => a.equipment_id === e.id && a.day === today && a.out_at);
  return done.length ? { k: 'done', t: `✓ اشتغل اليوم وخلص (${done.map(a => cName(a.code)).join('، ')})` } : { k: 'idle', t: '⚪ ما اشتغل اليوم' };
}

/* حساب شهر لقلاب */
function truckMonth(e, ym) {
  const D = D_(), from = ym + '-01', last = ym + '-' + pad(daysIn(ym)), today = rDate(), to = last < today ? last : today;
  const inR = d => d && d >= from && d <= to, dOf = x => x && String(x).length > 10 ? rDate(x) : x;
  const att = D.att.filter(a => a.equipment_id === e.id && inR(a.day) && a.in_at);
  const r = { e, att, days: new Set(att.map(a => a.day)).size, shifts: att.length, ms: 0, drivers: {}, stops: [], stopMs: 0, byR: {} };
  att.forEach(a => {
    const c = cOf(a.code), ms = netMs(a, shiftOf(c, D.shifts), D.stops);
    r.ms += ms; (r.drivers[a.code] = r.drivers[a.code] || { ms: 0, n: 0 }); r.drivers[a.code].ms += ms; r.drivers[a.code].n++;
    D.stops.filter(s => s.code === a.code && s.day === a.day && s.reason !== 'rest').forEach(s => {
      const end = s.ended_at ? new Date(s.ended_at) : a.out_at ? new Date(a.out_at) : new Date(), m = Math.max(0, end - new Date(s.started_at));
      r.stops.push({ ...s, ms: m, drv: a.code }); r.stopMs += m;
      const b = r.byR[s.reason] = r.byR[s.reason] || { n: 0, ms: 0 }; b.n++; b.ms += m;
    });
  });
  const mi = att.map(a => a.meter_in).filter(v => v != null).map(Number), mo = att.map(a => a.meter_out ?? a.meter_in).filter(v => v != null).map(Number);
  r.m0 = mi.length ? Math.min(...mi) : null; r.m1 = mo.length ? Math.max(...mo) : null; r.dist = r.m0 != null && r.m1 != null ? r.m1 - r.m0 : null;
  const fu = D.fuel.filter(f => f.equipment_id === e.id && inR(f.day));
  r.lit = fu.reduce((n, f) => n + (+f.liters || 0), 0); r.fuelAmt = fu.reduce((n, f) => n + (+f.amount || 0), 0); r.fuelN = fu.length;
  const ml = D.mlog.filter(l => l.equipment_id === e.id && inR(l.day)), jb = D.jobs.filter(j => j.equipment_id === e.id && j.status === 'done' && inR(dOf(j.done_at) || j.day));
  r.maintAmt = ml.reduce((n, l) => n + (+l.cost || 0), 0); r.maint = [...ml.map(l => (MK[l.kind] || l.kind) + ' ' + l.day + (l.cost ? ' (' + money(l.cost) + ')' : '')), ...jb.map(j => '🔧 ' + (JK[j.kind] || j.kind) + ' ' + rDate(j.done_at))];
  const vi = D.viols.filter(v => v.equipment_id === e.id && inR(dOf(v.at))), ac = D.accs.filter(a => a.equipment_id === e.id && inR(dOf(a.at)));
  r.viol = vi.length; r.violAmt = vi.reduce((n, v) => n + (+v.amount || 0), 0); r.acc = ac.length;
  r.cost = r.fuelAmt + r.maintAmt + r.violAmt;
  r.elapsed = to >= from ? Math.round((new Date(to + 'T12:00:00Z') - new Date(from + 'T12:00:00Z')) / 864e5) + 1 : 0;
  r.fridays = 0; for (let d = from; d <= to; d = addDays(d, 1)) if (new Date(d + 'T12:00:00Z').getUTCDay() === 5) r.fridays++;
  r.idle = Math.max(0, r.elapsed - r.fridays - r.days);
  r.brk = r.stops.filter(s => BRK_R.includes(s.reason)).length;
  r.lph = r.ms > 0 && r.lit ? Math.round(r.lit / hNum(r.ms) * 10) / 10 : null;
  return r;
}

const h1 = ms => Math.round(hNum(ms) * 10) / 10;
function truckReport(ro) {
  const D = D_(), ym = A.ym, rows = D.equipment.map(e => truckMonth(e, ym)), sum = k => rows.reduce((n, r) => n + (+r[k] || 0), 0);
  const allR = {}; rows.forEach(r => Object.entries(r.byR).forEach(([k, v]) => { const b = allR[k] = allR[k] || { n: 0, ms: 0 }; b.n += v.n; b.ms += v.ms; }));
  const det = r => `<details class="card tdet"><summary><b dir="ltr">🚚 ${esc(r.e.id)}</b> <small class="mut">${esc(r.e.plate || '')}</small> — ${r.days} يوم · ${h1(r.ms)} ساعة${r.stops.length ? ` · <span class="red">${r.stops.length} توقف (${minTxt(Math.round(r.stopMs / 6e4))})</span>` : ''}</summary>
    <div class="kpis"><div><small>أيام شغل</small><b>${r.days}</b></div><div><small>ساعات تشغيل</small><b>${h1(r.ms)}</b></div><div><small>أيام بدون شغل</small><b class="${r.idle ? 'amber' : ''}">${r.idle}</b></div><div><small>العداد المقطوع</small><b>${r.dist ?? '—'}</b></div><div><small>ديزل (لتر)</small><b>${Math.round(r.lit)}</b></div><div><small>المصاريف</small><b>${money(r.cost)}</b></div></div>
    <p class="sm">العداد: ${r.m0 ?? '—'} ← ${r.m1 ?? '—'} · الشفتات: ${r.shifts}${r.lph ? ` · استهلاك ${r.lph} لتر/ساعة` : ''} · ديزل ${money(r.fuelAmt)} ريال (${r.fuelN} تعبئة) · صيانة ${money(r.maintAmt)} ريال · مخالفات ${r.viol}${r.violAmt ? ' بـ ' + money(r.violAmt) + ' ريال' : ''} · حوادث ${r.acc}</p>
    <p class="sm"><b>السائقين:</b> ${Object.entries(r.drivers).map(([c, x]) => `${esc(cName(c))} (${x.n} شفت، ${h1(x.ms)} ساعة)`).join('، ') || '—'}</p>
    ${Object.keys(r.byR).length ? `<p class="sm"><b>أسباب التوقف:</b> ${Object.entries(r.byR).sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => `<span class="tag ${BRK_R.includes(k) ? 'red' : ''}">${esc(RS_AR(k))}: ${v.n} مرة · ${minTxt(Math.round(v.ms / 6e4))}</span>`).join(' ')}</p>
    <div class="tsw"><table class="tbl"><tr><th>اليوم</th><th>من–إلى</th><th>المدة</th><th>السبب</th><th>السائق</th><th>ملاحظة</th></tr>${r.stops.sort((a, b) => a.started_at < b.started_at ? -1 : 1).map(s => `<tr><td>${s.day}</td><td>${fT(s.started_at)}–${s.ended_at ? fT(s.ended_at) : '…'}</td><td>${minTxt(Math.round(s.ms / 6e4))}</td><td>${esc(RS_AR(s.reason))}</td><td>${esc(cName(s.drv))}</td><td>${esc(s.note || '')}${!ro && s.media_path ? ' ' + thumb(s.media_path, 'th sm') : ''}</td></tr>`).join('')}</table></div>` : '<p class="sm green">ما فيه توقفات هذا الشهر 👍</p>'}
    ${r.maint.length ? `<p class="sm"><b>الصيانة:</b> ${r.maint.map(esc).join(' · ')}</p>` : ''}</details>`;
  return `<div class="sp"><h2>تقرير القلابات — شهر ${ym}</h2><div class="hr">${monthSel()}<button class="ghost sm" onclick="print()">🖨 طباعة</button></div></div>
    <section class="card"><p class="big2">${rows.length} قلاب · ${sum('days')} يوم شغل · ${Math.round(hNum(sum('ms')))} ساعة تشغيل · ${rows.reduce((n, r) => n + r.stops.length, 0)} توقف (${minTxt(Math.round(sum('stopMs') / 6e4))}) · ديزل ${Math.round(sum('lit'))} لتر بـ ${money(sum('fuelAmt'))} ريال · صيانة ${money(sum('maintAmt'))} ريال · مجموع المصاريف ${money(sum('cost'))} ريال</p>
    ${Object.keys(allR).length ? `<p class="sm"><b>ليش توقفت القلابات هذا الشهر:</b> ${Object.entries(allR).sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => `<span class="tag ${BRK_R.includes(k) ? 'red' : ''}">${esc(RS_AR(k))}: ${v.n} · ${minTxt(Math.round(v.ms / 6e4))}</span>`).join(' ')}</p>` : ''}
    <p class="mut sm">«أيام بدون شغل» = أيام الشهر لين اليوم ناقص الجمع وناقص أيام الشغل. ساعات التشغيل من حضور السائقين بعد خصم الاستراحة. الاستراحة ما تنحسب توقف.</p></section>
    <div class="tsw"><table class="tbl"><tr><th>القلاب</th><th>أيام شغل</th><th>بدون شغل</th><th>ساعات</th><th>العداد</th><th>توقفات</th><th>مدة التوقف</th><th>أعطال/بنشر</th><th>ديزل لتر</th><th>ديزل ريال</th><th>صيانة</th><th>مخالفات</th><th>المصاريف</th></tr>
    ${rows.map(r => `<tr><td dir="ltr"><b>${esc(r.e.id)}</b>${r.e.status === 'broken' ? ' 🔧' : ''}</td><td>${r.days}</td><td class="${r.idle ? 'amber' : ''}">${r.idle}</td><td>${h1(r.ms)}</td><td>${r.dist ?? '—'}</td><td>${r.stops.length}</td><td>${minTxt(Math.round(r.stopMs / 6e4))}</td><td class="${r.brk ? 'red' : ''}">${r.brk}</td><td>${Math.round(r.lit)}</td><td>${money(r.fuelAmt)}</td><td>${money(r.maintAmt)}</td><td>${r.viol}</td><td><b>${money(r.cost)}</b></td></tr>`).join('')}</table></div>
    ${ro ? '' : '<button class="btn" data-a="csvTrucks">تنزيل تقرير القلابات (Excel)</button>'}
    <h3>تفاصيل كل قلاب <small class="mut">(اضغط على القلاب)</small></h3>${rows.map(det).join('')}`;
}

/* تبويب المعدات: إضافة «تقرير شهري» + سبب الوقوف على البطاقة */
const _aTrucksT = aTrucks;
aTrucks = function () {
  const seg = `<div class="seg wide"><button data-a="tsec" data-v="drivers" class="${!A.tsec || A.tsec === 'drivers' ? 'on' : ''}">🚚 السائقين</button><button data-a="tsec" data-v="maint" class="${A.tsec === 'maint' ? 'on' : ''}">🛠 الصيانة${maintBadge() ? ` <b class="dot">${maintBadge()}</b>` : ''}</button><button data-a="tsec" data-v="rep" class="${A.tsec === 'rep' ? 'on' : ''}">📊 تقرير شهري</button></div>`;
  if (A.tsec === 'rep') return '<h2>المعدات</h2>' + seg + truckReport(false);
  return _aTrucksT().replace(/<div class="seg wide"><button data-a="tsec"[\s\S]*?<\/div>/, seg);
};
const _truckFieldT = truckField;
truckField = function (e) { const n = truckNow(e); return `<small class="tnow ${n.k}">${esc(n.t)}</small>` + _truckFieldT(e); };

const _aActTruck = aActField;
aActField = async function (act, d, el, ev, run) {
  if (act !== 'csvTrucks') return _aActTruck(act, d, el, ev, run);
  const rows = [['القلاب', 'اللوحة', 'أيام شغل', 'أيام بدون شغل', 'شفتات', 'ساعات تشغيل', 'العداد بداية', 'العداد نهاية', 'المقطوع', 'عدد التوقفات', 'مدة التوقف (ساعة)', 'أعطال/بنشر', 'أسباب التوقف', 'ديزل لتر', 'ديزل ريال', 'لتر/ساعة', 'صيانة ريال', 'مخالفات', 'مبلغ المخالفات', 'حوادث', 'مجموع المصاريف', 'السائقين']];
  D_().equipment.map(e => truckMonth(e, A.ym)).forEach(r => rows.push([r.e.id, r.e.plate || '', r.days, r.idle, r.shifts, h1(r.ms), r.m0 ?? '', r.m1 ?? '', r.dist ?? '', r.stops.length, h1(r.stopMs), r.brk, Object.entries(r.byR).map(([k, v]) => RS_AR(k) + ' ' + v.n).join('، '), Math.round(r.lit), r2(r.fuelAmt), r.lph ?? '', r2(r.maintAmt), r.viol, r2(r.violAmt), r.acc, r2(r.cost), Object.keys(r.drivers).map(cName).join('، ')]));
  return csvDownload(`القلابات-${A.ym}.csv`, rows);
};

/* المدير التنفيذي: التقرير الشهري يشمل القلابات */
if (typeof aExec === 'function') {
  const _aExecT = aExec;
  aExec = function () { return _aExecT() + (A.tab === 'xm' ? truckReport(true).replace(/<div class="hr">[\s\S]*?<\/div><\/div>/, '</div>') : ''); };
}
