/* =====================================================================
   تطبيق الحسابات — القلابات، العقود والأقساط، المشاريع وأسعارها، المخزون
   ===================================================================== */
'use strict';

/* ---------- القلابات ---------- */
function vTrucks() {
  const L = acctEq(), rows = FLEET_ORDER.map(f => [f, L.filter(e => e.fleet === f)]).filter(x => x[1].length);
  const noFleet = AC.d.eq.filter(e => !e.fleet);
  let all = 0;
  const body = rows.map(([f, list]) => {
    const items = list.map(e => { const c = eqMonthCost(e.id); all += c.total; return { e, c }; });
    const sub = items.reduce((s, x) => s + x.c.total, 0);
    return `<div class="card"><div class="sp"><h3>${FLEET[f]} <span class="mut sm">(${list.length})</span></h3><b>${nf(sub)}</b></div>
      ${items.map(({ e, c }) => `<div class="rw" onclick="go('eq/${encodeURIComponent(e.id)}')"><div class="ic">${f === 'car' ? '🚙' : '🚛'}</div>
        <div class="t"><b>${esc(e.id)}${e.owner_name ? ' · ' + esc(e.owner_name) : ''}</b><small>${esc(e.model || e.kind || '')}${e.in_general ? '' : ' · بدون نصيب من العام'}${c.inst ? ' · قسط ' + nf(c.inst) : ''}</small></div>
        <div class="v">${nf(c.total)}</div></div>`).join('')}</div>`;
  }).join('');
  return shell('القلابات والسيارات', `<div class="sp" style="margin-bottom:10px">${monthPick()}<b>${nf(all)}</b></div>
    <p class="hint">تكلفة الشهر على كل قلاب: مصاريفه + اللي انصرف له من المخزون + قسطه بدون ضريبة. نصيبه من المصاريف العامة والرواتب ينضاف في المرحلة الثالثة.</p>
    ${body || '<p class="empty2">ما فيه قلابات مصنفة. شغّل نقل البيانات أو صنّفها من «غير مصنّفة» تحت</p>'}
    ${noFleet.length ? `<div class="card"><h3>غير مصنّفة <span class="mut sm">(${noFleet.length})</span></h3>${noFleet.map(e => `<div class="rw" onclick="go('eq/${encodeURIComponent(e.id)}')"><div class="ic">❔</div><div class="t"><b>${esc(e.id)}</b><small>${esc(e.kind || '')}</small></div></div>`).join('')}</div>` : ''}`);
}
function vTruck(id) {
  const e = AC.d.eqById[id]; if (!e) return shell('غير موجود', '<p class="empty2">القلاب غير موجود</p>', true);
  const c = eqMonthCost(id), con = AC.d.cons.find(x => x.id === e.contract_id);
  const g = Object.entries(c.byGrp).sort((a, b) => b[1] - a[1]);
  const drivers = AC.d.codes.filter(x => x.equipment_id === id).map(x => x.name).filter(Boolean);
  return shell(id + (e.owner_name ? ' · ' + e.owner_name : ''), `
    <div class="sp" style="margin-bottom:10px">${monthPick()}${isMgrA() ? `<button class="ghost sm" onclick="eqEdit('${esc(id)}')">✏️ بيانات القلاب</button>` : ''}</div>
    <div class="k3"><div class="pr"><small>تكلفة ${ymLabel(AC.ym)}</small><b>${nf(c.total)}</b></div><div><small>مصاريف ومخزون</small><b>${nf(c.exp + c.stock)}</b></div><div><small>القسط (بدون ضريبة)</small><b>${nf(c.inst)}</b></div></div>
    <div class="card"><table class="tb">
      <tr><th>النوع</th><td>${FLEET[e.fleet] || '—'}${e.model && !(FLEET[e.fleet] && e.model.startsWith(FLEET[e.fleet])) ? ' · ' + esc(e.model) : e.model ? ' · ' + esc(e.model.replace(FLEET[e.fleet], '').trim()) : ''}</td></tr>
      ${e.owner_name ? `<tr><th>صاحبه</th><td>${esc(e.owner_name)}</td></tr>` : ''}
      <tr><th>العقد</th><td>${con ? `<button class="lnk" onclick="go('con/${con.id}')">${esc(con.name)}</button>` : '—'}</td></tr>
      <tr><th>القسط الشهري</th><td>${nf(e.inst_month || 0)} <span class="mut sm">شامل الضريبة</span></td></tr>
      <tr><th>المصاريف العامة</th><td>${e.in_general ? 'ينحسب عليه نصيبه' : 'ما ينحسب عليه'}</td></tr>
      ${drivers.length ? `<tr><th>السائق</th><td>${drivers.map(esc).join('، ')}</td></tr>` : ''}
      ${e.note ? `<tr><th>ملاحظات</th><td>${esc(e.note)}</td></tr>` : ''}
    </table></div>
    ${g.length ? `<div class="card"><h3>حسب النوع</h3><table class="tb">${g.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${money(v)}</td></tr>`).join('')}<tr class="tot"><td>المجموع</td><td class="n">${money(c.exp + c.stock)}</td></tr></table></div>` : ''}
    <div class="card"><h3>القيود</h3>
      ${c.lines.map(({ x, amount }) => `<div class="rw ${x.rev_of || AC.d.revd.has(x.id) ? 'rev' : ''}" onclick="expShow(${x.id})"><div class="ic">🧾</div><div class="t"><b>${esc(x.descr)}</b><small>${dd(x.day)} · ${esc(AC.d.catById[x.cat_id]?.name || '')}${(x.acc_exp_eq || []).length > 1 ? ' · مقسوم على ' + x.acc_exp_eq.length : ''}</small></div><div class="v">${nf(amount)}</div></div>`).join('')}
      ${c.so.map(s => `<div class="rw ${s.rev_of || AC.d.stockOut.some(z => z.rev_of === s.id) ? 'rev' : ''}"><div class="ic">🗄</div><div class="t"><b>${esc(s.item)} × ${s.qty}</b><small>${dd(s.day)} · من المخزون${s.detail ? ' · ' + esc(s.detail) : ''}</small></div><div class="v">${nf(s.qty * s.unit_price)}</div></div>`).join('')}
      ${!c.lines.length && !c.so.length ? '<p class="empty2">ما فيه مصاريف هذا الشهر</p>' : ''}
    </div>`, true);
}
function eqEdit(id) {
  const e = AC.d.eqById[id]; if (!e || !isMgrA()) return;
  const el = accSheet(`<h3>بيانات ${esc(id)}</h3>
    <div class="fg"><label>النوع</label><select id="qF"><option value="">—</option>${FLEET_ORDER.map(f => `<option value="${f}" ${e.fleet === f ? 'selected' : ''}>${FLEET[f]}</option>`).join('')}</select></div>
    <div class="f2"><div class="fg"><label>الموديل</label><input id="qM" value="${esc(e.model || '')}"></div><div class="fg"><label>صاحبه (لقلابات الأشخاص)</label><input id="qO" value="${esc(e.owner_name || '')}"></div></div>
    <div class="fg"><label>العقد</label><select id="qC"><option value="">بدون عقد</option>${AC.d.cons.map(c => `<option value="${c.id}" ${e.contract_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
    <div class="fg"><label>القسط الشهري على القلاب (شامل الضريبة)</label><input id="qI" inputmode="decimal" dir="ltr" value="${e.inst_month ?? ''}"></div>
    <label class="sw"><input type="checkbox" id="qG" ${e.in_general ? 'checked' : ''}> يتحمل نصيب من المصاريف العامة</label>
    <label class="sw" style="margin-top:8px"><input type="checkbox" id="qA" ${e.acc_active !== false ? 'checked' : ''}> يظهر في الحسابات</label>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="qS">حفظ</button></div>`);
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#qS').onclick = async () => {
    const i = num(el.q('#qI').value);
    const { error } = await sb.from('equipment').update({ fleet: el.q('#qF').value || null, model: el.q('#qM').value.trim() || null, owner_name: el.q('#qO').value.trim() || null, contract_id: +el.q('#qC').value || null, inst_month: isFinite(i) ? i : null, in_general: el.q('#qG').checked, acc_active: el.q('#qA').checked }).eq('id', id);
    if (error) return toast(errMsg(error), true);
    el.close(); toast('تم الحفظ ✓'); await accLoad(); render();
  };
}

/* ---------- العقود والأقساط ---------- */
function vContracts() {
  const cons = AC.d.cons.map(c => ({ c, s: conStat(c) }));
  const T = k => cons.reduce((s, x) => s + x.s[k], 0);
  return shell('العقود والأقساط', `
    <div class="k3"><div class="pr"><small>المتبقي</small><b>${nf0(T('remaining'))}</b></div><div class="red"><small>متأخر الحين</small><b>${nf0(T('overdue'))}</b></div><div><small>المسدد</small><b>${nf0(T('paid'))}</b></div></div>
    ${canW() ? '<button class="btn wide wr" style="margin-bottom:12px" onclick="payForm()">💳 تسجيل سداد قسط</button>' : ''}
    ${cons.map(({ c, s }) => `<div class="card" onclick="go('con/${c.id}')" style="cursor:pointer">
      <div class="sp"><h3>${esc(c.name)}</h3>${c.alerts ? (s.overdue > 0 ? `<span class="stt late">متأخر ${nf0(s.overdue)}</span>` : '<span class="stt ok">منتظم</span>') : '<span class="stt fut">بدون تنبيه</span>'}</div>
      <div class="bar2"><i style="width:${s.total ? Math.min(100, s.paid / s.total * 100) : 0}%"></i></div>
      <div class="sp sm" style="margin-top:6px"><span>المسدد ${nf0(s.paid)} من ${nf0(s.total)}</span><span>المتبقي <b>${nf0(s.remaining)}</b></span></div>
      ${s.next && c.alerts ? `<p class="sm mut" style="margin:6px 0 0">القسط الجاي: ${nf0(s.next.left)} · ${dd(s.next.due)}</p>` : ''}
      ${c.note ? `<p class="sm mut" style="margin:4px 0 0">${esc(c.note)}</p>` : ''}
    </div>`).join('') || '<p class="empty2">ما فيه عقود</p>'}
    ${isMgrA() ? '<button class="ghost wide" onclick="conEdit()">＋ عقد جديد</button>' : ''}`);
}
function vContract(id) {
  const c = AC.d.cons.find(x => x.id === id); if (!c) return shell('غير موجود', '', true);
  const s = conStat(c), trucks = AC.d.eq.filter(e => e.contract_id === id);
  const SL = { ok: ['ok', 'مسدد'], part: ['part', 'جزئي'], late: ['late', 'متأخر'], fut: ['fut', 'قادم'], wait: ['fut', 'معلّق'] };
  const revd = new Set(s.pays.filter(p => p.rev_of).map(p => p.rev_of));
  return shell(c.name, `
    <div class="k3"><div class="pr"><small>المتبقي</small><b>${nf0(s.remaining)}</b></div><div class="red"><small>متأخر الحين</small><b>${nf0(s.overdue)}</b></div><div><small>المسدد</small><b>${nf0(s.paid)}</b></div></div>
    ${!c.alerts ? '<p class="bar warn">هذا العقد بدون تنبيه وما ينحسب عليه متأخر لين تبدأون السداد. أول ما تسجلون دفعة، فعّلوا التنبيه من «تعديل العقد».</p>' : ''}
    <div class="sp" style="margin-bottom:12px">${canW() ? `<button class="btn wr" onclick="payForm(${id})">💳 تسجيل سداد</button>` : '<span></span>'}${isMgrA() ? `<span><button class="ghost sm" onclick="conEdit(${id})">✏️ تعديل العقد</button> <button class="ghost sm" onclick="instGen(${id})">＋ أقساط</button></span>` : ''}</div>
    <div class="card"><h3>جدول الأقساط</h3><div style="overflow-x:auto"><table class="tb"><tr><th>#</th><th>الاستحقاق</th><th class="n">القسط</th><th class="n">المسدد منه</th><th>الحالة</th></tr>
      ${s.inst.map((i, k) => `<tr><td>${k + 1}</td><td class="n">${i.due}</td><td class="n">${money(i.amount)}</td><td class="n">${i.got ? money(i.got) : '—'}</td><td><span class="stt ${SL[i.st][0]}">${SL[i.st][1]}</span></td></tr>`).join('')}
      <tr class="tot"><td></td><td>المجموع</td><td class="n">${money(s.total)}</td><td class="n">${money(s.paid)}</td><td></td></tr></table></div>
      ${+c.paid_before ? `<p class="sm mut">منه ${money(c.paid_before)} مسدد قبل التطبيق</p>` : ''}</div>
    <div class="card"><h3>التحويلات</h3>
      ${[...s.pays].reverse().map(p => `<div class="rw ${p.rev_of || revd.has(p.id) ? 'rev' : ''}" onclick="payShow(${p.id})"><div class="ic">${p.rev_of ? '↩' : '💳'}</div><div class="t"><b>${dd(p.day)}</b><small>${esc(p.note || p.ref || '')}${p.photos?.length ? ' · 📷' : ''}${p.by_name ? ' · ' + esc(p.by_name) : ''}</small></div><div class="v">${nf(p.amount)}</div></div>`).join('') || '<p class="empty2">ما فيه تحويلات</p>'}</div>
    ${trucks.length ? `<div class="card"><h3>القلابات على العقد (${trucks.length})</h3><div class="chips">${trucks.map(e => `<button onclick="go('eq/${encodeURIComponent(e.id)}')">${esc(eqLabel(e.id))}</button>`).join('')}</div></div>` : ''}`, true);
}
function payShow(id) {
  const p = AC.d.pays.find(x => x.id === id); if (!p) return;
  const revd = AC.d.pays.some(x => x.rev_of === id);
  const el = accSheet(`<h3>تحويل ${nf(p.amount)}</h3><table class="tb"><tr><th>التاريخ</th><td>${p.day}</td></tr><tr><th>العقد</th><td>${esc(AC.d.cons.find(c => c.id === p.contract_id)?.name || '')}</td></tr>
    ${p.ref ? `<tr><th>رقم الحوالة</th><td>${esc(p.ref)}</td></tr>` : ''}${p.note ? `<tr><th>ملاحظات</th><td>${esc(p.note)}</td></tr>` : ''}<tr><th>سجّله</th><td>${esc(p.by_name || 'نقل من ملف الإكسل')}</td></tr></table>
    ${p.photos?.length ? `<div class="phs" style="margin-top:10px">${p.photos.map(x => mediaTag(x)).join('')}</div>` : ''}
    <div class="row2"><button class="ghost" data-cancel>إغلاق</button>${canW() && !p.rev_of && !revd ? '<button class="btn red" id="rv">إلغاء القيد</button>' : ''}</div>`);
  signMedia(el);
  el.q('[data-cancel]').onclick = () => el.close();
  if (el.q('#rv')) el.q('#rv').onclick = () => { el.close(); setTimeout(() => reverseAsk('pay', id, 'تحويل ' + money(p.amount)), 300); };
}
function payForm(cid) {
  if (!canW()) return;
  const photos = [];
  const el = accSheet(`<h3>تسجيل سداد قسط</h3>
    <div class="fg"><label>العقد</label><select id="pC">${AC.d.cons.filter(c => c.active).map(c => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
    <p class="hint" id="pH"></p>
    <div class="f2"><div class="fg"><label>المبلغ المحوّل</label><input id="pA" inputmode="decimal" dir="ltr"></div><div class="fg"><label>التاريخ</label><input id="pD" type="date" value="${rDate()}" max="${rDate()}"></div></div>
    <div class="fg"><label>رقم الحوالة / البنك</label><input id="pR"></div>
    <div class="fg"><label>صورة الإيصال</label><div class="phs" id="pPh"></div><button type="button" class="ghost" id="pF" style="margin-top:6px">📎 إرفاق</button></div>
    <div class="fg"><label>ملاحظات</label><input id="pN" placeholder="مثال: جزء من القسط 6"></div>
    <p class="err" id="pE"></p>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="pS">حفظ</button></div>`);
  const hint = () => { const c = AC.d.cons.find(x => x.id === +el.q('#pC').value), s = c && conStat(c); el.q('#pH').innerHTML = s ? `المتبقي ${nf(s.remaining)}${s.next ? ` · القسط الجاي ${nf(s.next.left)} (${s.next.due})` : ''}` : ''; };
  el.q('#pC').onchange = hint; hint();
  el.q('#pF').onclick = async () => { const p = await pickImage(); if (p) { photos.push(p); el.q('#pPh').innerHTML = photos.map(x => x.startsWith('data:application/pdf') ? '<span class="th pdf">PDF</span>' : `<img class="th" src="${x}">`).join(''); } };
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#pS').onclick = async () => {
    const a = num(el.q('#pA').value), day = el.q('#pD').value;
    if (!(a > 0)) return el.q('#pE').textContent = 'اكتب المبلغ';
    if (isClosed(day.slice(0, 7))) return el.q('#pE').textContent = 'الشهر مقفل';
    el.q('#pS').disabled = true;
    try {
      const ph = []; for (const p of photos) ph.push(await up(`acc/${day.slice(0, 7)}/pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${extOf(p)}`, p));
      const { error } = await sb.from('acc_pay').insert({ contract_id: +el.q('#pC').value, day, amount: a, ref: el.q('#pR').value.trim() || null, note: el.q('#pN').value.trim() || null, photos: ph.length ? ph : null });
      if (error) throw error;
      el.close(); toast('تم تسجيل السداد ✓'); await accLoad(); render();
    } catch (e) { el.q('#pS').disabled = false; el.q('#pE').textContent = errMsg(e); }
  };
}
function conEdit(id) {
  if (!isMgrA()) return;
  const c = AC.d.cons.find(x => x.id === id) || { name: '', vendor: '', total: '', paid_before: 0, alerts: true, note: '', active: true };
  const el = accSheet(`<h3>${id ? 'تعديل العقد' : 'عقد جديد'}</h3>
    <div class="fg"><label>اسم العقد</label><input id="cN" value="${esc(c.name)}"></div>
    <div class="f2"><div class="fg"><label>الشركة</label><input id="cV" value="${esc(c.vendor || '')}"></div><div class="fg"><label>قيمة العقد (0 = مجموع الأقساط)</label><input id="cT" inputmode="decimal" dir="ltr" value="${c.total}"></div></div>
    <div class="fg"><label>مسدد قبل التطبيق (إذا ما بتسجلون التحويلات القديمة)</label><input id="cP" inputmode="decimal" dir="ltr" value="${c.paid_before}"></div>
    <label class="sw"><input type="checkbox" id="cA" ${c.alerts ? 'checked' : ''}> ينبّه ويحسب المتأخر</label>
    <label class="sw" style="margin-top:8px"><input type="checkbox" id="cAc" ${c.active ? 'checked' : ''}> العقد ساري</label>
    <div class="fg" style="margin-top:10px"><label>ملاحظات</label><input id="cNo" value="${esc(c.note || '')}"></div>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="cS">حفظ</button></div>`);
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#cS').onclick = async () => {
    const row = { name: el.q('#cN').value.trim(), vendor: el.q('#cV').value.trim() || null, total: num(el.q('#cT').value) || 0, paid_before: num(el.q('#cP').value) || 0, alerts: el.q('#cA').checked, active: el.q('#cAc').checked, note: el.q('#cNo').value.trim() || null };
    if (!row.name) return toast('اكتب اسم العقد', true);
    const r = id ? await sb.from('acc_contracts').update(row).eq('id', id) : await sb.from('acc_contracts').insert(row);
    if (r.error) return toast(errMsg(r.error), true);
    el.close(); toast('تم الحفظ ✓'); await accLoad(); render();
  };
}
function instGen(id) {
  if (!isMgrA()) return;
  const el = accSheet(`<h3>إضافة أقساط للجدول</h3>
    <div class="f2"><div class="fg"><label>أول استحقاق</label><input id="gD" type="date"></div><div class="fg"><label>مبلغ القسط</label><input id="gA" inputmode="decimal" dir="ltr"></div></div>
    <div class="f2"><div class="fg"><label>عدد الأقساط</label><input id="gN" inputmode="numeric" value="1" dir="ltr"></div><div class="fg"><label>كل كم شهر</label><select id="gE"><option value="1">كل شهر</option><option value="3">كل 3 أشهر</option><option value="6">كل 6 أشهر</option><option value="12">كل سنة</option></select></div></div>
    <p class="hint">أقساط الجدول ما تنحذف. لو فيه غلط، عدّل «قيمة العقد» أو كلمني.</p>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="gS">إضافة</button></div>`);
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#gS').onclick = async () => {
    const d0 = el.q('#gD').value, a = num(el.q('#gA').value), n = Math.min(120, parseInt(toLatin(el.q('#gN').value)) || 0), ev = +el.q('#gE').value;
    if (!d0 || !(a > 0) || !(n > 0)) return toast('عبّ كل الخانات', true);
    const [y, m, d] = d0.split('-').map(Number), rows = [];
    for (let i = 0; i < n; i++) { const ym = ymAdd(y + '-' + pad(m), i * ev); rows.push({ contract_id: id, due: ym + '-' + pad(Math.min(d, daysIn(ym))), amount: a }); }
    const { error } = await sb.from('acc_inst').insert(rows);
    if (error) return toast(errMsg(error), true);
    el.close(); toast('تمت الإضافة ✓'); await accLoad(); render();
  };
}

/* ---------- المزيد ---------- */
function vMore() {
  const I = (k, ic, t, s) => `<div class="rw" onclick="go('${k}')"><div class="ic">${ic}</div><div class="t"><b>${t}</b><small>${s}</small></div><span class="mut">‹</span></div>`;
  return shell('المزيد', `<div class="card">
    ${I('proj', '🏗', 'المشاريع والأسعار', 'سعر كل مشروع: بالساعة أو بالرد، والضريبة والزكاة، واللي على صاحب المشروع')}
    ${I('stock', '🗄', 'المخزون', 'الكفرات والزيت: المشترى، والمصروف لكل قلاب، والباقي')}
    ${I('cats', '🏷', 'أنواع المصاريف', 'الأنواع وتحت أي بند تنحسب')}
    </div>
    <div class="card"><div class="rw" onclick="location.href='./#admin'"><div class="ic">👷</div><div class="t"><b>لوحة إدارة العمال</b><small>الحضور والقلابات والرواتب</small></div></div>
    <div class="rw" onclick="accLogout()"><div class="ic">⎋</div><div class="t"><b class="red">تسجيل الخروج</b></div></div></div>
    <p class="center mut sm">${BRAND.ar} · الحسابات · المرحلة الأولى</p>`);
}

/* ---------- المشاريع والأسعار ---------- */
const curPrice = (pid, day = rDate()) => AC.d.prices.find(p => p.project_id === pid && p.from_day <= day);
const priceText = p => !p ? '<span class="red">ما تحدد سعر</span>' : p.method === 'hour'
  ? `بالساعة: ${money(p.monthly)} شهرياً (${p.std_hours}س × ${p.std_days} يوم) = ${money(p.monthly / (p.std_hours * p.std_days))} للساعة`
  : `بالرد: ${money(p.trip)} للرد${p.daily ? ` · يومية ${money(p.daily)} + ${money(p.trip)} لكل رد` : ''}`;
function vProjects() {
  return shell('المشاريع والأسعار', `<p class="hint">المشاريع نفسها من لوحة إدارة العمال. هنا تحدد سعر كل مشروع، ولو تغيّر السعر تضيف سعر جديد بتاريخه، والأيام القديمة تبقى بسعرها.</p>
    <div class="card">${AC.d.proj.map(p => { const c = curPrice(p.id); return `<div class="rw" onclick="go('proj/${p.id}')"><div class="ic">🏗</div><div class="t"><b>${esc(p.name)}${p.active === false ? ' <span class="tag">موقوف</span>' : ''}</b><small>${priceText(c)}${c?.client ? ' · ' + esc(c.client) : ''}</small></div><span class="mut">‹</span></div>`; }).join('') || '<p class="empty2">ما فيه مشاريع</p>'}</div>`, true);
}
function vProject(id) {
  const p = AC.d.proj.find(x => x.id === id); if (!p) return shell('غير موجود', '', true);
  const L = AC.d.prices.filter(x => x.project_id === id), c = curPrice(id);
  const row = x => `<div class="card sm"><div class="sp"><b>من ${dd(x.from_day)}</b>${x === c ? '<span class="stt ok">الحالي</span>' : x.from_day > rDate() ? '<span class="stt next">قادم</span>' : '<span class="stt fut">سابق</span>'}</div>
    <p style="margin:6px 0">${priceText(x)}</p>
    <div class="chips sm">${[x.vat ? 'عليه ضريبة 15٪' : 'بدون ضريبة', x.zakat ? 'عليه زكاة 2.5٪' : 'بدون زكاة', x.method === 'hour' ? (x.night_double ? 'الليل السعر مضاعف' : 'الليل نفس السعر') : '', x.method === 'hour' ? (x.friday_paid ? 'الجمعة تنحسب بالساعة' : 'الجمعة ما تنحسب') : '', x.pay_days ? 'السداد بعد ' + x.pay_days + ' يوم من الفاتورة' : ''].filter(Boolean).map(t => `<span class="tag">${t}</span>`).join(' ')}</div>
    ${x.client ? `<p class="sm" style="margin:6px 0 0">الشركة: ${esc(x.client)}</p>` : ''}
    ${x.on_client?.length ? `<p class="sm" style="margin:4px 0 0">على صاحب المشروع: ${x.on_client.map(k => ON_CLIENT[k] || k).join('، ')}</p>` : ''}
    ${x.note ? `<p class="sm mut" style="margin:4px 0 0">${esc(x.note)}</p>` : ''}</div>`;
  return shell(p.name, `${isMgrA() ? `<button class="btn wide" style="margin-bottom:12px" onclick="priceForm(${id})">＋ ${L.length ? 'سعر جديد (تغيّر السعر)' : 'تحديد السعر'}</button>` : ''}
    ${L.map(row).join('') || '<p class="empty2">ما تحدد سعر لهذا المشروع</p>'}`, true);
}
function priceForm(pid) {
  if (!isMgrA()) return;
  const c = curPrice(pid) || { method: 'hour', std_hours: 10, std_days: 26, vat: true, zakat: true, night_double: true, friday_paid: true, on_client: [] };
  const el = accSheet(`<h3>سعر المشروع</h3>
    <div class="fg"><label>يبدأ من تاريخ</label><input id="xD" type="date" value="${rDate()}"></div>
    <div class="fg"><label>طريقة الحساب</label><div class="seg" id="xM"><button type="button" data-m="hour">بالساعة</button><button type="button" data-m="trip">بالرد</button></div></div>
    <div id="xH"><div class="fg"><label>السعر الشهري للقلاب (بدون ضريبة)</label><input id="xMo" inputmode="decimal" dir="ltr" value="${c.monthly ?? ''}" placeholder="15000"></div>
      <div class="f2"><div class="fg"><label>ساعات اليوم</label><input id="xSh" inputmode="decimal" dir="ltr" value="${c.std_hours}"></div><div class="fg"><label>أيام الشهر</label><input id="xSd" inputmode="numeric" dir="ltr" value="${c.std_days}"></div></div>
      <p class="hint" id="xRate"></p>
      <label class="sw"><input type="checkbox" id="xN" ${c.night_double ? 'checked' : ''}> شفت الليل = السعر مضاعف</label>
      <label class="sw" style="margin-top:6px"><input type="checkbox" id="xF" ${c.friday_paid ? 'checked' : ''}> الجمعة تنحسب بنفس سعر الساعة</label></div>
    <div id="xT"><div class="f2"><div class="fg"><label>سعر الرد</label><input id="xTr" inputmode="decimal" dir="ltr" value="${c.trip ?? ''}" placeholder="50"></div><div class="fg"><label>اليومية المضمونة (إذا فيه)</label><input id="xDa" inputmode="decimal" dir="ltr" value="${c.daily ?? ''}" placeholder="600"></div></div></div>
    <label class="sw" style="margin-top:8px"><input type="checkbox" id="xV" ${c.vat ? 'checked' : ''}> عليه ضريبة 15٪</label>
    <label class="sw" style="margin-top:6px"><input type="checkbox" id="xZ" ${c.zakat ? 'checked' : ''}> عليه زكاة ودخل 2.5٪</label>
    <div class="fg" style="margin-top:10px"><label>الشركة صاحبة المشروع</label><input id="xC" value="${esc(c.client || '')}"></div>
    <div class="fg"><label>على صاحب المشروع</label><div class="chips" id="xO">${Object.entries(ON_CLIENT).map(([k, l]) => `<button type="button" data-o="${k}" class="${(c.on_client || []).includes(k) ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="f2"><div class="fg"><label>السداد بعد الفاتورة (يوم)</label><input id="xP" inputmode="numeric" dir="ltr" value="${c.pay_days ?? ''}"></div><div class="fg"><label>ملاحظات</label><input id="xNo"></div></div>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="xS">حفظ</button></div>`);
  let m = c.method;
  const draw = () => { el.querySelectorAll('#xM button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); el.q('#xH').hidden = m !== 'hour'; el.q('#xT').hidden = m !== 'trip'; const mo = num(el.q('#xMo').value), h = num(el.q('#xSh').value), d = num(el.q('#xSd').value); el.q('#xRate').innerHTML = mo > 0 && h > 0 && d > 0 ? `سعر الساعة = ${nf(mo / (h * d))}` : ''; };
  el.querySelectorAll('#xM button').forEach(b => b.onclick = () => { m = b.dataset.m; draw(); });
  ['#xMo', '#xSh', '#xSd'].forEach(s => el.q(s).oninput = draw);
  el.querySelectorAll('#xO button').forEach(b => b.onclick = () => b.classList.toggle('on'));
  draw();
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#xS').onclick = async () => {
    const row = { project_id: pid, from_day: el.q('#xD').value, method: m, vat: el.q('#xV').checked, zakat: el.q('#xZ').checked, client: el.q('#xC').value.trim() || null, on_client: [...el.querySelectorAll('#xO button.on')].map(b => b.dataset.o), pay_days: parseInt(toLatin(el.q('#xP').value)) || null, note: el.q('#xNo').value.trim() || null };
    if (!row.from_day) return toast('اختر التاريخ', true);
    if (m === 'hour') { Object.assign(row, { monthly: num(el.q('#xMo').value), std_hours: num(el.q('#xSh').value) || 10, std_days: parseInt(toLatin(el.q('#xSd').value)) || 26, night_double: el.q('#xN').checked, friday_paid: el.q('#xF').checked }); if (!(row.monthly > 0)) return toast('اكتب السعر الشهري', true); }
    else { const d = num(el.q('#xDa').value); Object.assign(row, { trip: num(el.q('#xTr').value), daily: d > 0 ? d : null }); if (!(row.trip > 0)) return toast('اكتب سعر الرد', true); }
    const { error } = await sb.from('acc_prices').insert(row);
    if (error) return toast(/duplicate|unique/i.test(errMsg(error)) ? 'فيه سعر بنفس التاريخ. اختر تاريخ ثاني' : errMsg(error), true);
    el.close(); toast('تم حفظ السعر ✓'); await accLoad(); render();
  };
}

/* ---------- المخزون ---------- */
function stockBal() {
  const B = {};
  AC.d.stockIn.forEach(s => { const b = B[s.item] = B[s.item] || { inQ: 0, inV: 0, outQ: 0, outV: 0 }; b.inQ += +s.qty || 0; b.inV += +s.net; });
  AC.d.stockOut.forEach(s => { const b = B[s.item] = B[s.item] || { inQ: 0, inV: 0, outQ: 0, outV: 0 }; b.outQ += +s.qty; b.outV += s.qty * s.unit_price; });
  Object.values(B).forEach(b => { b.avg = b.inQ > 0 ? b.inV / b.inQ : 0; b.q = b.inQ - b.outQ; b.v = b.inV - b.outV; });
  return B;
}
function vStock() {
  const B = stockBal(), out = AC.d.stockOut.filter(s => s.day.startsWith(AC.ym)), revd = new Set(AC.d.stockOut.filter(s => s.rev_of).map(s => s.rev_of));
  return shell('المخزون', `${canW() ? '<button class="btn wide wr" style="margin-bottom:12px" onclick="stockForm()">🗄 صرف لقلاب</button>' : ''}
    <div class="card"><h3>الرصيد الحين</h3><table class="tb"><tr><th>الصنف</th><th class="n">المشترى</th><th class="n">المصروف</th><th class="n">الباقي</th><th class="n">قيمة الباقي</th></tr>
      ${Object.entries(B).map(([k, b]) => `<tr><td>${esc(k)}</td><td class="n">${b.inQ}</td><td class="n">${b.outQ}</td><td class="n"><b>${b.q}</b></td><td class="n">${money(b.v)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty2">المخزون فاضي</td></tr>'}</table>
      <p class="sm mut">الشراء يتسجل من «مصروف جديد» ← على: مخزون. الصرف لقلاب ينحسب عليه.</p></div>
    <div class="card"><div class="sp"><h3>المصروف من المخزون</h3>${monthPick()}</div>
      ${out.map(s => `<div class="rw ${s.rev_of || revd.has(s.id) ? 'rev' : ''}" onclick="stockShow(${s.id})"><div class="ic">${s.rev_of ? '↩' : '🗄'}</div><div class="t"><b>${esc(s.item)} × ${s.qty} ← ${esc(s.eq_id)}</b><small>${dd(s.day)}${s.detail ? ' · ' + esc(s.detail) : ''}</small></div><div class="v">${nf(s.qty * s.unit_price)}</div></div>`).join('') || '<p class="empty2">ما انصرف شيء هذا الشهر</p>'}</div>`, true);
}
function stockShow(id) {
  const s = AC.d.stockOut.find(x => x.id === id); if (!s) return;
  const revd = AC.d.stockOut.some(x => x.rev_of === id);
  const el = accSheet(`<h3>${esc(s.item)} × ${s.qty}</h3><table class="tb"><tr><th>القلاب</th><td>${esc(eqLabel(s.eq_id))}</td></tr><tr><th>التاريخ</th><td>${s.day}</td></tr><tr><th>سعر الوحدة</th><td>${nf(s.unit_price)}</td></tr><tr><th>المبلغ</th><td>${nf(s.qty * s.unit_price)}</td></tr>${s.detail ? `<tr><th>التفاصيل</th><td>${esc(s.detail)}</td></tr>` : ''}${s.ref ? `<tr><th>مرجع</th><td>${esc(s.ref)}</td></tr>` : ''}<tr><th>سجّله</th><td>${esc(s.by_name || 'نقل من ملف الإكسل')}</td></tr></table>
    <div class="row2"><button class="ghost" data-cancel>إغلاق</button>${canW() && !s.rev_of && !revd ? '<button class="btn red" id="rv">إلغاء القيد</button>' : ''}</div>`);
  el.q('[data-cancel]').onclick = () => el.close();
  if (el.q('#rv')) el.q('#rv').onclick = () => { el.close(); setTimeout(() => reverseAsk('stock', id, s.item + ' ← ' + s.eq_id), 300); };
}
function stockForm() {
  if (!canW()) return;
  const B = stockBal(), items = Object.keys(B);
  const el = accSheet(`<h3>صرف من المخزون لقلاب</h3>
    <div class="f2"><div class="fg"><label>الصنف</label><select id="sI">${items.map(i => `<option>${esc(i)}</option>`).join('')}<option value="_">صنف ثاني…</option></select></div><div class="fg"><label>الكمية</label><input id="sQ" inputmode="decimal" dir="ltr" value="1"></div></div>
    <input id="sI2" placeholder="اسم الصنف" hidden style="margin-bottom:10px">
    <p class="hint" id="sH"></p>
    <div class="f2"><div class="fg"><label>القلاب</label><select id="sE">${FLEET_ORDER.map(f => [f, acctEq().filter(e => e.fleet === f)]).filter(x => x[1].length).map(([f, L]) => `<optgroup label="${FLEET[f]}">${L.map(e => `<option value="${esc(e.id)}">${esc(eqLabel(e.id))}</option>`).join('')}</optgroup>`).join('')}</select></div><div class="fg"><label>التاريخ</label><input id="sD" type="date" value="${rDate()}" max="${rDate()}"></div></div>
    <div class="fg"><label>سعر الوحدة (بدون ضريبة)</label><input id="sP" inputmode="decimal" dir="ltr"></div>
    <div class="fg"><label>التفاصيل (مكان الكفر، العداد…)</label><input id="sT"></div>
    <p class="err" id="sX"></p>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="sS">حفظ</button></div>`);
  const upd = () => { const it = el.q('#sI').value, b = B[it]; el.q('#sI2').hidden = it !== '_'; if (b) { el.q('#sP').value = r2(b.avg).toFixed(2); el.q('#sH').textContent = `الباقي في المخزون: ${b.q} · متوسط سعر الوحدة ${money(b.avg)}`; } else el.q('#sH').textContent = ''; };
  el.q('#sI').onchange = upd; upd();
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#sS').onclick = async () => {
    const item = el.q('#sI').value === '_' ? el.q('#sI2').value.trim() : el.q('#sI').value, qty = num(el.q('#sQ').value), price = num(el.q('#sP').value), day = el.q('#sD').value;
    if (!item) return el.q('#sX').textContent = 'اكتب الصنف';
    if (!(qty > 0)) return el.q('#sX').textContent = 'اكتب الكمية';
    if (!(price >= 0)) return el.q('#sX').textContent = 'اكتب سعر الوحدة';
    if (B[item] && qty > B[item].q + 0.001 && !await confirmSheet(`الباقي في المخزون ${B[item].q} بس. تكمل؟`, 'أكمل', 'رجوع')) return;
    el.q('#sS').disabled = true;
    const { error } = await sb.from('acc_stock_out').insert({ day, item, qty, unit_price: price, eq_id: el.q('#sE').value, detail: el.q('#sT').value.trim() || null });
    if (error) { el.q('#sS').disabled = false; return el.q('#sX').textContent = errMsg(error); }
    el.close(); toast('تم الصرف ✓'); await accLoad(); render();
  };
}

/* ---------- أنواع المصاريف ---------- */
function vCats() {
  const grps = [...new Set(AC.d.cats.map(c => c.grp))];
  return shell('أنواع المصاريف', `${grps.map(g => `<div class="card"><h3>${esc(g)}</h3>${AC.d.cats.filter(c => c.grp === g).map(c => `<div class="rw" style="cursor:default"><div class="t"><b>${esc(c.name)}${c.active ? '' : ' <span class="tag">موقوف</span>'}</b><small>${c.in_cost ? 'يدخل في التكاليف' : 'ما يدخل في التكاليف'}</small></div>${isMgrA() ? `<button class="ghost xs" onclick="catEdit(${c.id})">تعديل</button>` : ''}</div>`).join('')}</div>`).join('')}
    ${isMgrA() ? '<button class="ghost wide" onclick="catEdit()">＋ نوع جديد</button>' : ''}`, true);
}
function catEdit(id) {
  const c = AC.d.cats.find(x => x.id === id) || { name: '', grp: '', in_cost: true, active: true };
  const grps = [...new Set(AC.d.cats.map(x => x.grp))];
  const el = accSheet(`<h3>${id ? 'تعديل النوع' : 'نوع جديد'}</h3>
    <div class="fg"><label>الاسم</label><input id="kN" value="${esc(c.name)}"></div>
    <div class="fg"><label>يُحسب تحت</label><input id="kG" list="kGL" value="${esc(c.grp)}"><datalist id="kGL">${grps.map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>
    <label class="sw"><input type="checkbox" id="kC" ${c.in_cost ? 'checked' : ''}> يدخل في التكاليف</label>
    <label class="sw" style="margin-top:6px"><input type="checkbox" id="kA" ${c.active ? 'checked' : ''}> مفعّل</label>
    <div class="row2"><button class="ghost" data-cancel>إلغاء</button><button class="btn" id="kS">حفظ</button></div>`);
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#kS').onclick = async () => {
    const row = { name: el.q('#kN').value.trim(), grp: el.q('#kG').value.trim(), in_cost: el.q('#kC').checked, active: el.q('#kA').checked };
    if (!row.name || !row.grp) return toast('اكتب الاسم والبند', true);
    const r = id ? await sb.from('acc_cats').update(row).eq('id', id) : await sb.from('acc_cats').insert(row);
    if (r.error) return toast(errMsg(r.error), true);
    el.close(); toast('تم الحفظ ✓'); await accLoad(); render();
  };
}

/* ---------- التشغيل ---------- */
document.title = 'حسابات النحاس';
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
accBoot().catch(e => { app().innerHTML = `<div class="login"><p class="err">تعذر التشغيل: ${esc(errMsg(e))}</p><button class="btn" onclick="location.reload()">إعادة المحاولة</button></div>`; });
