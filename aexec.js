/* =====================================================================
   واجهة المدير التنفيذي: تقارير وملخصات فقط (يومي / أسبوعي / شهري)
   اطلاع فقط — قاعدة البيانات تمنع أي تعديل من هذا الحساب
   ===================================================================== */
'use strict';
const isExec = () => role() === 'exec';
const XT = { xd: 'التقرير اليومي', xw: 'التقرير الأسبوعي', xm: 'التقرير الشهري', xmore: 'المزيد' };
const XIC = {
  xd: '<path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v11H5zm2 2v3h3v-3z"/>',
  xw: '<path d="M3 13h4v8H3zm7-6h4v14h-4zm7 3h4v11h-4z"/>',
  xm: '<path d="M12 2a10 10 0 1 0 10 10H12zm2 0v8h8a10 10 0 0 0-8-8"/>',
  xmore: '<path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"/>'
};
const xic = k => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${XIC[k]}</svg>`;

function xRange() {
  const t = A.tab, today = rDate();
  if (t === 'xd') return { from: A.day, to: A.day, label: `${dayName(A.day)} ${A.day}` };
  if (t === 'xw') { const to = A.wend, from = addDays(to, -6); return { from, to, label: `من ${from.slice(5).split('-').reverse().join('/')} إلى ${to.slice(5).split('-').reverse().join('/')} ${to.slice(0, 4)}` }; }
  const from = A.ym + '-01', end = addDays(from, daysIn(A.ym) - 1), to = end > today ? today : end;
  return { from, to, label: `${monthAr(A.ym)}${end > today ? ' (حتى اليوم)' : ''}` };
}
const dayName = ds => { try { return new Intl.DateTimeFormat('ar-SA', { weekday: 'long' }).format(at(ds, '12:00')); } catch (e) { return ''; } };
const monthAr = ym => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { month: 'long', year: 'numeric' }).format(at(ym + '-15', '12:00')); } catch (e) { return ym; } };
const inR = (d, r) => d && d >= r.from && d <= r.to;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const hh = ms => Math.round(hNum(ms));

function xStats(r) {
  const D = D_(), ws = D.codes.filter(c => c.status === 'active' || (c.status === 'locked' && c.stop_date && c.stop_date >= r.from));
  const days = {}; for (let d = r.from; d <= r.to; d = addDays(d, 1)) days[d] = { pres: 0, miss: 0, exc: 0, leave: 0, susp: 0 };
  const per = ws.map(c => {
    const ds = rangeDays(c, r.from, r.to), o = { c, pres: 0, none: 0, abs: 0, leave: 0, susp: 0, late: 0, short: 0, forgot: 0, h: 0, ot: 0 };
    ds.forEach(d => {
      const k = d.kind, b = days[d.ds];
      if (['full', 'short', 'live'].includes(k) || (k === 'fri' && d.h) || (k === 'today' && d.a)) { o.pres++; b && b.pres++; }
      else if (k === 'none') { o.none++; b && b.miss++; }
      else if (k === 'abs') { o.abs++; b && b.exc++; }
      else if (k === 'leave') { o.leave++; b && b.leave++; }
      else if (k === 'susp') { o.susp++; b && b.susp++; }
      if (k === 'short') o.short++;
      if (d.late) o.late++; if (d.forgot) o.forgot++;
      o.h += d.h || 0; o.ot += d.ot || 0;
    });
    return o;
  });
  const sum = k => per.reduce((n, o) => n + o[k], 0);
  return { ws, per, days, sum };
}

function xDayList(r) {
  const D = D_(), ds = r.from, rows = activeCodes().map(c => {
    const d = rangeDays(c, ds, ds)[0] || {}, a = d.a || attOf(c.code, ds);
    const st_ = { full: ['حاضر', 'green'], short: ['دوام ناقص', 'amber'], live: ['على رأس العمل', 'green'], none: ['غائب بدون عذر', 'red'], abs: ['غائب بعذر', 'amber'], leave: ['إجازة', 'blue'], susp: ['موقوف (جزاء)', 'red'], fri: [d.h ? 'عمل يوم الجمعة' : 'جمعة', ''], today: [a ? 'على رأس العمل' : 'لم يبدأ بعد', a ? 'green' : ''], pre: ['قبل المباشرة', ''] }[d.kind] || ['—', ''];
    return { c, a, d, st_ };
  });
  const ord = { red: 0, amber: 1, green: 2, blue: 3, '': 4 };
  rows.sort((x, y) => ord[x.st_[1]] - ord[y.st_[1]]);
  return `<section class="card"><h3>حالة كل عامل</h3><div class="tsw"><table class="tbl xt"><tr><th>العامل</th><th>المشروع / المعدة</th><th>الحالة</th><th>بداية</th><th>نهاية</th><th>ساعات</th></tr>
    ${rows.map(({ c, a, d, st_ }) => `<tr><td><b>${esc(c.name || c.code)}</b></td><td><small>${esc(pName(a?.project_id || c.project_id))} · ${esc(a?.equipment_id || c.equipment_id || '—')}</small></td><td><span class="tag ${st_[1]}">${st_[0]}</span>${d.late ? ' <span class="tag amber">متأخر</span>' : ''}</td><td>${a?.in_at ? fT(a.in_at) : '—'}</td><td>${a?.out_at ? fT(a.out_at) : '—'}</td><td>${d.h ? Math.round(hNum(d.h) * 10) / 10 : '—'}</td></tr>`).join('')}</table></div></section>`;
}

function xChart(r, days) {
  const ks = Object.keys(days); if (ks.length < 2) return '';
  const max = Math.max(1, ...ks.map(k => days[k].pres + days[k].miss + days[k].exc)), W = 320, H = 120, bw = W / ks.length;
  const bars = ks.map((k, i) => {
    const d = days[k], x = i * bw + bw * .15, w = bw * .7, hp = d.pres / max * H, hm = d.miss / max * H, he = d.exc / max * H;
    return `<g><title>${k}: حاضر ${d.pres} · غائب ${d.miss} · بعذر ${d.exc}</title>
      <rect x="${x}" y="${H - hp}" width="${w}" height="${hp}" rx="1.5" fill="var(--green)"/>
      <rect x="${x}" y="${H - hp - he}" width="${w}" height="${he}" fill="var(--amber)"/>
      <rect x="${x}" y="${H - hp - he - hm}" width="${w}" height="${hm}" fill="var(--red)"/>
      ${ks.length <= 10 || i % 5 === 0 ? `<text x="${x + w / 2}" y="${H + 13}" font-size="9" text-anchor="middle" fill="var(--mut)">${+k.slice(8)}</text>` : ''}</g>`;
  }).join('');
  return `<section class="card"><h3>الحضور يوماً بيوم</h3><svg viewBox="0 -4 ${W} ${H + 20}" class="xchart" style="direction:ltr">${bars}</svg>
    <div class="xleg"><span><i style="background:var(--green)"></i>حاضر</span><span><i style="background:var(--amber)"></i>غائب بعذر</span><span><i style="background:var(--red)"></i>غائب بدون عذر</span></div></section>`;
}

const xBar = parts => { const t = parts.reduce((n, p) => n + p[1], 0) || 1; return `<div class="xbar">${parts.filter(p => p[1]).map(([l, n, c]) => `<i style="width:${n / t * 100}%;background:${c}" title="${l}: ${n}"></i>`).join('')}</div><div class="xleg">${parts.map(([l, n, c]) => `<span><i style="background:${c}"></i>${l} <b>${n}</b></span>`).join('')}</div>`; };

function aExec() {
  const D = D_(), r = xRange(), S_ = xStats(r), sum = S_.sum, s = st();
  const pres = sum('pres'), none = sum('none'), abs = sum('abs'), exp = pres + none + abs + sum('susp');
  const rate = pct(pres, exp);
  const per = S_.per.filter(o => o.pres + o.none + o.abs + o.leave + o.susp > 0);
  const worst = [...per].filter(o => o.none + o.abs > 0).sort((a, b) => (b.none * 2 + b.abs) - (a.none * 2 + a.abs)).slice(0, 5);
  const best = [...per].filter(o => o.none === 0 && o.late === 0 && o.short === 0 && o.pres > 0).sort((a, b) => b.h - a.h).slice(0, 5);
  const late = [...per].filter(o => o.late > 0).sort((a, b) => b.late - a.late).slice(0, 5);
  // الانضباط
  const ws = D.warns.filter(w => inR(w.day, r) && isActiveW(w));
  const lvC = k => ws.filter(w => w.level === k).length;
  const suspNow = D.codes.filter(c => suspOn(D.warns.filter(w => w.code === c.code), rDate()));
  // المعدات والميدان
  const eq = D.equipment, eqUsed = new Set(D.att.filter(a => inR(a.day, r) && a.equipment_id).map(a => a.equipment_id));
  const fuel = D.fuel.filter(f => inR(f.day, r)), lit = fuel.reduce((n, f) => n + (+f.liters || 0), 0), fAmt = fuel.reduce((n, f) => n + (+f.amount || 0), 0);
  const jobs = D.jobs.filter(j => inR(j.day || rDate(j.created_at), r)), jDone = jobs.filter(j => j.status === 'done');
  const resp = jDone.filter(j => j.arrive_at).map(j => (new Date(j.arrive_at) - new Date(j.created_at)) / 6e4), avgR = resp.length ? Math.round(resp.reduce((a, b) => a + b, 0) / resp.length) : null;
  const accs = D.accs.filter(a => inR(rDate(a.at), r)), viols = D.viols.filter(v => inR(rDate(v.at), r)), vAmt = viols.reduce((n, v) => n + (+v.amount || 0), 0);
  const mOver = (D.mstat || []).filter(m => m.state === 'overdue'), mSoon = (D.mstat || []).filter(m => m.state === 'soon');
  const mlog = (D.mlog || []).filter(m => inR(m.day, r)), mCost = mlog.reduce((n, m) => n + (+m.cost || 0), 0);
  const stops = D.stops.filter(x => inR(x.day, r)), brk = stops.filter(x => ['brk', 'flat'].includes(x.reason)).length;
  // الطلبات
  const exc = D.excuses.filter(e => inR(e.day, r)), excP = D.excuses.filter(e => e.decision === 'pending').length;
  const lvReq = D.leaves.filter(l => l.status === 'requested').length, onLeave = activeCodes().filter(c => leaveOn(D.leaves.filter(l => l.code === c.code), rDate())).length;
  const advR = (D.advs || []).filter(a => a.status === 'requested'), advM = (D.advs || []).filter(a => a.month === A.ym && a.status === 'approved');
  // التماشيط (شهر الفترة)
  const pays = canMoney() ? activeCodes().map(c => ({ c, p: payOf(c), sl: D.slips.find(x => x.code === c.code) })) : [];
  const payT = pays.reduce((n, x) => n + (x.sl?.status === 'approved' && x.sl.final_amount != null ? +x.sl.final_amount : x.p.final), 0);
  const payApproved = pays.filter(x => x.sl?.status === 'approved').length, dedT = pays.reduce((n, x) => n + (+x.p.ded || 0), 0), otT = pays.reduce((n, x) => n + (+x.p.otAmt || 0), 0);
  // المشاريع
  const projRows = D.projects.map(p => { const cs = S_.per.filter(o => o.c.project_id === p.id); return { p, n: cs.length, pres: cs.reduce((n, o) => n + o.pres, 0), miss: cs.reduce((n, o) => n + o.none + o.abs, 0), h: cs.reduce((n, o) => n + o.h, 0) }; }).filter(x => x.n);
  const nav = A.tab === 'xd' ? 'day' : A.tab === 'xw' ? 'wend' : 'ym';

  return `<div class="xhead card"><div class="sp"><button class="icb" data-a="xNav" data-v="-1" aria-label="السابق"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 5 16 12l-7 7-1.4-1.4L13.2 12 7.6 6.4z"/></svg></button>
      <div class="xlab"><b>${esc(r.label)}</b><small>${esc(s.company || BRAND.ar)}</small></div>
      <button class="icb" data-a="xNav" data-v="1" aria-label="التالي"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 5 8 12l7 7 1.4-1.4L10.8 12l5.6-5.6z"/></svg></button></div>
      <div class="hr xpick">${nav === 'ym' ? monthSel() : `<input type="date" data-ch="${nav}" value="${A[nav]}" class="auto">`}<button class="ghost sm" data-a="xPrint">🖨 طباعة التقرير</button></div></div>

    <div class="xk">
      <div class="xkc pr"><small>نسبة الحضور</small><b>${rate}%</b><span>${pres} من ${exp} يوم عمل</span></div>
      <div class="xkc"><small>العمال على رأس العمل</small><b>${activeCodes().length}</b><span>${onLeave ? onLeave + ' في إجازة' : 'لا أحد في إجازة'}</span></div>
      <div class="xkc"><small>ساعات العمل</small><b>${hh(sum('h')).toLocaleString('en')}</b><span>أوفر تايم ${hh(sum('ot'))} ساعة</span></div>
      <div class="xkc ${none ? 'bad' : ''}"><small>غياب بدون عذر</small><b>${none}</b><span>بعذر ${abs} · تأخير ${sum('late')}</span></div>
    </div>

    <section class="card"><h3>📋 الحضور والانصراف</h3>
      ${xBar([['حاضر', pres, 'var(--green)'], ['غياب بعذر', abs, 'var(--amber)'], ['غياب بدون عذر', none, 'var(--red)'], ['إجازة', sum('leave'), '#7c8db5'], ['موقوف', sum('susp'), '#6b2130']])}
      <div class="xmini"><span>⏰ تأخير <b>${sum('late')}</b></span><span>⏳ دوام ناقص <b>${sum('short')}</b></span><span>❓ نسي تسجيل النهاية <b>${sum('forgot')}</b></span><span>⛔ توقفات <b>${stops.length}</b></span><span>🔧 بلاغات عطل <b>${brk}</b></span></div></section>
    ${A.tab === 'xd' ? xDayList(r) : xChart(r, S_.days)}
    ${A.tab !== 'xd' ? `<div class="xcols">
      <section class="card"><h3>⚠ الأكثر غياباً</h3>${worst.map(o => `<div class="li"><span>${esc(o.c.name || o.c.code)}</span><span><span class="tag red">${o.none} بدون عذر</span>${o.abs ? ` <span class="tag amber">${o.abs} بعذر</span>` : ''}</span></div>`).join('') || '<p class="mut sm">لا يوجد غياب 👍</p>'}</section>
      <section class="card"><h3>⭐ الأكثر التزاماً</h3>${best.map(o => `<div class="li"><span>${esc(o.c.name || o.c.code)}</span><small>${hh(o.h)} ساعة</small></div>`).join('') || '<p class="mut sm">—</p>'}</section>
      ${late.length ? `<section class="card"><h3>⏰ الأكثر تأخيراً</h3>${late.map(o => `<div class="li"><span>${esc(o.c.name || o.c.code)}</span><span class="tag amber">${o.late} مرة</span></div>`).join('')}</section>` : ''}</div>` : ''}

    ${projRows.length > 1 ? `<section class="card"><h3>🏗 المشاريع</h3><div class="tsw"><table class="tbl xt"><tr><th>المشروع</th><th>العمال</th><th>أيام حضور</th><th>غياب</th><th>ساعات</th></tr>${projRows.map(x => `<tr><td><b>${esc(x.p.name)}</b></td><td>${x.n}</td><td>${x.pres}</td><td class="${x.miss ? 'red' : ''}">${x.miss}</td><td>${hh(x.h)}</td></tr>`).join('')}</table></div></section>` : ''}

    <section class="card"><h3>⚖ الإنذارات والجزاءات</h3>
      <div class="xg"><div><small>لفت نظر / تنبيه</small><b>${lvC('notice') + lvC('verbal')}</b></div><div><small>إنذار كتابي</small><b>${lvC('first') + lvC('second')}</b></div><div><small>إنذار نهائي</small><b class="${lvC('final') ? 'red' : ''}">${lvC('final')}</b></div><div><small>فصل / إنهاء خدمة</small><b class="${lvC('dismiss') ? 'red' : ''}">${lvC('dismiss')}</b></div><div><small>إيقاف عن العمل</small><b>${ws.filter(w => w.suspend_from).length}</b></div><div><small>موقوفين اليوم</small><b class="${suspNow.length ? 'red' : ''}">${suspNow.length}</b></div></div>
      ${ws.slice(0, 8).map(w => `<div class="li"><span><span class="tag ${['final', 'dismiss'].includes(w.level) ? 'red' : 'amber'}">${esc(LVL_AR[w.level] || w.level)}</span> ${esc(cName(w.code))} <small class="mut">— ${esc(w.kind ? dkName(w.kind) : w.reason || '')}</small></span><button class="ghost xs" data-a="xLetter" data-id="${w.id}">📄</button></div>`).join('') || '<p class="mut sm">لا توجد جزاءات في هذه الفترة 👍</p>'}</section>

    <section class="card"><h3>🚛 المعدات والميدان</h3>
      <div class="xg"><div><small>معدات اشتغلت</small><b>${eqUsed.size} <small>من ${eq.length}</small></b></div><div><small>صيانة متأخرة</small><b class="${mOver.length ? 'red' : ''}">${mOver.length}</b></div><div><small>صيانة قريبة</small><b>${mSoon.length}</b></div><div><small>تكلفة الصيانة</small><b>${money(mCost)}</b></div>
        <div><small>ديزل (لتر)</small><b>${Math.round(lit).toLocaleString('en')}</b></div><div><small>تكلفة الديزل</small><b>${money(fAmt)}</b></div><div><small>طلبات البنشري</small><b>${jobs.length}</b><span>تم ${jDone.length}${avgR != null ? ' · متوسط الوصول ' + avgR + ' د' : ''}</span></div><div><small>حوادث</small><b class="${accs.length ? 'red' : ''}">${accs.length}</b></div><div><small>مخالفات مرورية</small><b>${viols.length}</b><span>${vAmt ? money(vAmt) + ' ريال' : ''}</span></div></div>
      ${mOver.length ? `<div class="bar warn">صيانة متأخرة: ${mOver.slice(0, 6).map(m => `${esc(m.equipment_id)} (${esc(MK[m.kind] || m.kind)})`).join('، ')}</div>` : ''}</section>

    <section class="card"><h3>📨 الطلبات</h3><div class="xg"><div><small>أعذار في الفترة</small><b>${exc.length}</b></div><div><small>أعذار بانتظار القرار</small><b class="${excP ? 'amber' : ''}">${excP}</b></div><div><small>طلبات إجازة</small><b>${lvReq}</b></div>${canMoney() ? `<div><small>طلبات سلف معلقة</small><b>${advR.length}</b><span>${advR.length ? money(advR.reduce((n, a) => n + +a.amount, 0)) + ' ريال' : ''}</span></div>` : ''}</div></section>

    ${canMoney() ? `<section class="card"><h3>💰 التماشيط — ${esc(monthAr(A.ym))}</h3><div class="xg"><div><small>إجمالي الرواتب المستحقة</small><b>${money(payT)}</b></div><div><small>تماشيط معتمدة</small><b>${payApproved} <small>من ${pays.length}</small></b></div><div><small>أوفر تايم</small><b>${money(otT)}</b></div><div><small>حسومات</small><b>${money(dedT)}</b></div><div><small>سلف معتمدة</small><b>${money(advM.reduce((n, a) => n + +a.amount, 0))}</b></div></div>
      ${A.ym === rYM() ? '<p class="mut sm">الشهر لم يكتمل — المبالغ تقديرية حتى اليوم.</p>' : ''}</section>` : ''}
    <p class="mut sm xfoot">تقرير للاطلاع فقط · أُنشئ ${rDate()} ${fT(new Date().toISOString())}</p>`;
}

function aExecMore() {
  return `<section class="card"><h3>عن هذا الحساب</h3><p>حسابك <b>للاطلاع على التقارير فقط</b>: تشوف ملخص الحضور والانصراف والإنذارات والتماشيط والمعدات يومياً وأسبوعياً وشهرياً، ولا يمكن التعديل على أي بيانات.</p></section>
    <section class="card me"><div class="sp"><span><b>${esc(S.me.name || '')}</b><small class="mut" dir="ltr"> ${esc(S.me.email || '')}</small><br><span class="tag">${ROLE_AR.exec}</span></span><button class="ghost red" id="lo">تسجيل خروج</button></div></section>`;
}

const _aRenderX = aRender;
aRender = function (silent) {
  if (!isExec()) return _aRenderX(silent);
  document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar';
  if (!XT[A.tab]) A.tab = 'xw';
  A.view = null; A.slip = null;
  const body = A.tab === 'xmore' ? aExecMore() : aExec();
  const y = window.scrollY;
  app().innerHTML = `<div class="adm exec">${brandStripe()}
    <header class="ahead"><div class="brand">${ICON.logo}<div><b>${XT[A.tab]}</b><small>${esc(st().company || BRAND.ar)} · ${esc(S.me.name || S.me.email)}</small></div></div>
      <button class="icb" id="rf" aria-label="تحديث"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4a8 8 0 0 1 7.4 5H17v2h6V5h-2v2.3A10 10 0 1 0 22 12h-2a8 8 0 1 1-8-8"/></svg></button></header>
    <main class="abody ${silent ? '' : 'fade'}">${body}</main>
    <nav class="bnav">${Object.keys(XT).map(k => `<button data-t="${k}" class="${A.tab === k ? 'on' : ''}">${xic(k)}<span>${{ xd: 'يومي', xw: 'أسبوعي', xm: 'شهري', xmore: 'المزيد' }[k]}</span></button>`).join('')}</nav></div>`;
  if (silent) window.scrollTo(0, y);
  $('#rf').onclick = async () => { await aLoad(); aRender(true); toast('تم التحديث'); };
  const lo = $('#lo'); if (lo) lo.onclick = logout;
  app().querySelectorAll('[data-t]').forEach(b => b.onclick = () => { A.tab = b.dataset.t; aRender(); window.scrollTo(0, 0); });
  app().querySelectorAll('[data-a]').forEach(b => b.onclick = () => xAct(b.dataset.a, b.dataset));
  app().querySelectorAll('[data-ch]').forEach(i => i.onchange = async () => { A[i.dataset.ch] = i.value; if (i.dataset.ch !== 'ym') A.ym = i.value.slice(0, 7); await aLoad(); aRender(true); });
};
async function xAct(a, d) {
  if (a === 'xPrint') return window.print();
  if (a === 'xLetter') { const w = D_().warns.find(x => String(x.id) === String(d.id)); if (w) showLetter(w, cOf(w.code)); return; }
  if (a === 'xNav') {
    const v = +d.v, today = rDate();
    if (A.tab === 'xd') { const n = addDays(A.day, v); if (n > today) return; A.day = n; }
    else if (A.tab === 'xw') { const n = addDays(A.wend, 7 * v); A.wend = n > today ? today : n; }
    else { const dt = at(A.ym + '-15', '12:00'); dt.setMonth(dt.getMonth() + v); const n = rYM(dt); if (n > rYM()) return; A.ym = n; }
    if (A.tab !== 'xm') A.ym = (A.tab === 'xd' ? A.day : A.wend).slice(0, 7);
    await aLoad(); aRender(true);
  }
}
