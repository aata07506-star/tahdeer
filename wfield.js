/* تحضير v3 — العامل: طلب البنشري، شغل البنشري، الديزل، الحوادث، العهدة، الإنذارات */
'use strict';
const Y = {
  ar: {
    mk: { oil: 'تغيير الزيت', filter: 'تغيير الفلاتر', grease: 'التشحيم', tyre: 'فحص الكفرات', brake: 'فحص الفرامل', service: 'الصيانة الدورية', other: 'صيانة' }, maintDue: 'قلابك عليه صيانة مستحقة: {k}', maintList: '🛠 صيانة مستحقة', maintStart: 'ابدأ الشغل', overdue: 'متأخر', soon: 'قرّب',
    jk: { flat: 'بنشر كفر', tyre: 'تغيير كفر', oil: 'تغيير زيت', filter: 'تغيير فلاتر', grease: 'تشحيم', other: 'أخرى' },
    reqTech: '🔧 طلب بنشري', reqWhy: 'وش تحتاج؟', reqPhoto: '📷 صورة (اختياري)', reqSentT: 'تم إرسال طلبك للبناشر', askTech: 'تبي تطلب بنشري الحين؟',
    jobOpen: 'طلبك بانتظار بنشري', jobTaken: '{n} استلم طلبك وهو في الطريق', jobArrived: '{n} وصل ويشتغل الحين', jobDoneT: 'تم الشغل', cancelReq: 'إلغاء الطلب', call: '📞 اتصال',
    fuelBtn: '⛽ تعبئة ديزل', liters: 'عدد اللترات', amountSar: 'المبلغ (ريال)', station: 'اسم المحطة', receipt: '📷 صورة الفاتورة (إلزامي)', fuelSaved: 'تم تسجيل التعبئة',
    accBtn: '🚨 بلاغ حادث', accT: 'بلاغ حادث', accHint: 'صوّر الحادث والأضرار (صورة أو فيديو). على الأقل وحدة', injuries: 'فيه إصابات؟', yes: 'نعم', no: 'لا', place: 'المكان', accSent: 'تم إرسال البلاغ للإدارة', addPhoto: '+ صورة', addVideo: '+ فيديو', whatHappened: 'وش صار؟',
    custody: 'عهدتي', warnT: 'الإنذارات', ack: 'اطلعت عليه', wl: { verbal: 'تنبيه شفهي', first: 'إنذار أول', second: 'إنذار ثاني', final: 'إنذار نهائي' },
    cs: { held: 'عندي', returned: 'سلّمتها', lost: 'مفقودة', damaged: 'تالفة' },
    newReqs: 'طلبات جديدة', myJobs: 'شغلي الحالي', take: 'استلام الطلب', release: 'ترك الطلب', arrive: '📍 وصلت — صوّر نفسك', docCase: '📸 توثيق الحالة', finish: '✅ انتهيت — صوّر نفسك',
    workNote: 'وش سويت؟', meterOpt: 'قراءة عداد المعدة (اختياري)', dur: 'المدة', resp: 'وقت الوصول', doneMonth: 'شغلي هذا الشهر', notifOn: '🔔 تفعيل التنبيهات', newJobAlert: 'طلب بنشري جديد',
    selfJob: '+ تسجيل شغل بدون طلب', truckSel: 'المعدة', docsN: 'صور التوثيق: {n}', needDoc: 'صوّر الحالة أولاً (صورة أو فيديو)', taken2: 'تم استلام الطلب', noJobs: 'ما فيه طلبات الحين', jobsCnt: 'عدد الشغلات', avgDur: 'متوسط المدة', from: 'من',
    keepOpen: 'خلّ التطبيق مفتوح عشان توصلك الطلبات أول بأول'
  },
  en: {
    mk: { oil: 'Oil change', filter: 'Filters change', grease: 'Greasing', tyre: 'Tyre check', brake: 'Brake check', service: 'Periodic service', other: 'Maintenance' }, maintDue: 'Your truck has maintenance due: {k}', maintList: '🛠 Maintenance due', maintStart: 'Start job', overdue: 'Overdue', soon: 'Soon',
    jk: { flat: 'Flat tyre', tyre: 'Tyre change', oil: 'Oil change', filter: 'Filters change', grease: 'Greasing', other: 'Other' },
    reqTech: '🔧 Call tyre-man', reqWhy: 'What do you need?', reqPhoto: '📷 Photo (optional)', reqSentT: 'Your request was sent to the tyre-men', askTech: 'Do you want to call a tyre-man now?',
    jobOpen: 'Waiting for a tyre-man', jobTaken: '{n} accepted and is on the way', jobArrived: '{n} arrived and is working', jobDoneT: 'Work done', cancelReq: 'Cancel request', call: '📞 Call',
    fuelBtn: '⛽ Diesel fill', liters: 'Litres', amountSar: 'Amount (SAR)', station: 'Station name', receipt: '📷 Receipt photo (required)', fuelSaved: 'Fill recorded',
    accBtn: '🚨 Report accident', accT: 'Accident report', accHint: 'Take photos or video of the accident and damage (at least one)', injuries: 'Any injuries?', yes: 'Yes', no: 'No', place: 'Place', accSent: 'Report sent to management', addPhoto: '+ Photo', addVideo: '+ Video', whatHappened: 'What happened?',
    custody: 'My custody items', warnT: 'Warnings', ack: 'I have read it', wl: { verbal: 'Verbal notice', first: 'First warning', second: 'Second warning', final: 'Final warning' },
    cs: { held: 'With me', returned: 'Returned', lost: 'Lost', damaged: 'Damaged' },
    newReqs: 'New requests', myJobs: 'My current jobs', take: 'Accept', release: 'Leave it', arrive: '📍 Arrived — take a selfie', docCase: '📸 Document the job', finish: '✅ Finished — take a selfie',
    workNote: 'What did you do?', meterOpt: 'Equipment meter (optional)', dur: 'Duration', resp: 'Arrival time', doneMonth: 'My work this month', notifOn: '🔔 Turn on alerts', newJobAlert: 'New tyre-man request',
    selfJob: '+ Record a job without a request', truckSel: 'Equipment', docsN: 'Job photos: {n}', needDoc: 'Document the job first (photo or video)', taken2: 'Request accepted', noJobs: 'No requests now', jobsCnt: 'Jobs', avgDur: 'Average time', from: 'from',
    keepOpen: 'Keep the app open to receive requests'
  },
  ur: {
    mk: { oil: 'تیل بدلنا', filter: 'فلٹر بدلنا', grease: 'گریس', tyre: 'ٹائر چیک', brake: 'بریک چیک', service: 'دورانیہ سروس', other: 'مرمت' }, maintDue: 'آپ کی گاڑی کی مرمت کا وقت ہو گیا: {k}', maintList: '🛠 مرمت کا وقت', maintStart: 'کام شروع کریں', overdue: 'تاخیر', soon: 'جلد',
    jk: { flat: 'ٹائر پنکچر', tyre: 'ٹائر بدلنا', oil: 'تیل بدلنا', filter: 'فلٹر بدلنا', grease: 'گریس', other: 'دیگر' },
    reqTech: '🔧 پنکچر والا بلائیں', reqWhy: 'کیا چاہیے؟', reqPhoto: '📷 تصویر (اختیاری)', reqSentT: 'آپ کی درخواست بھیج دی گئی', askTech: 'کیا ابھی پنکچر والا بلانا ہے؟',
    jobOpen: 'پنکچر والے کا انتظار', jobTaken: '{n} نے قبول کیا، راستے میں ہے', jobArrived: '{n} پہنچ گیا اور کام کر رہا ہے', jobDoneT: 'کام ہو گیا', cancelReq: 'درخواست منسوخ', call: '📞 کال',
    fuelBtn: '⛽ ڈیزل بھروایا', liters: 'لیٹر', amountSar: 'رقم (ریال)', station: 'اسٹیشن کا نام', receipt: '📷 رسید کی تصویر (لازمی)', fuelSaved: 'درج ہو گیا',
    accBtn: '🚨 حادثے کی اطلاع', accT: 'حادثے کی اطلاع', accHint: 'حادثے اور نقصان کی تصویر یا ویڈیو لیں (کم از کم ایک)', injuries: 'کوئی زخمی؟', yes: 'ہاں', no: 'نہیں', place: 'جگہ', accSent: 'اطلاع انتظامیہ کو بھیج دی گئی', addPhoto: '+ تصویر', addVideo: '+ ویڈیو', whatHappened: 'کیا ہوا؟',
    custody: 'میری امانت', warnT: 'وارننگ', ack: 'میں نے پڑھ لیا', wl: { verbal: 'زبانی تنبیہ', first: 'پہلی وارننگ', second: 'دوسری وارننگ', final: 'آخری وارننگ' },
    cs: { held: 'میرے پاس', returned: 'واپس کر دیا', lost: 'گم', damaged: 'خراب' },
    newReqs: 'نئی درخواستیں', myJobs: 'میرا موجودہ کام', take: 'قبول کریں', release: 'چھوڑ دیں', arrive: '📍 پہنچ گیا — اپنی تصویر لیں', docCase: '📸 کام کی تصویر', finish: '✅ کام ختم — اپنی تصویر لیں',
    workNote: 'کیا کام کیا؟', meterOpt: 'مشین کا میٹر (اختیاری)', dur: 'وقت', resp: 'پہنچنے کا وقت', doneMonth: 'اس مہینے کا کام', notifOn: '🔔 اطلاع آن کریں', newJobAlert: 'نئی درخواست',
    selfJob: '+ بغیر درخواست کام درج کریں', truckSel: 'مشین', docsN: 'تصاویر: {n}', needDoc: 'پہلے کام کی تصویر یا ویڈیو لیں', taken2: 'درخواست قبول', noJobs: 'ابھی کوئی درخواست نہیں', jobsCnt: 'کام', avgDur: 'اوسط وقت', from: 'سے',
    keepOpen: 'درخواستیں ملنے کے لیے ایپ کھلی رکھیں'
  }
};
for (const k in Y) Object.assign(L[k], Y[k]);
L.ar.tabs.jobs = 'الطلبات'; L.en.tabs.jobs = 'Requests'; L.ur.tabs.jobs = 'درخواستیں';
L.ar.help.jobs = 'هنا تجيك طلبات السائقين. اضغط «استلام الطلب»، ولما توصل اضغط «وصلت» وصوّر نفسك. صوّر الكفر أو الشغل قبل وبعد. ولما تخلص اضغط «انتهيت» وصوّر نفسك.';
L.en.help.jobs = 'Drivers\' requests arrive here. Tap Accept. When you arrive tap Arrived and take a selfie. Photograph the work before and after. When finished tap Finished and take a selfie.';
L.ur.help.jobs = 'ڈرائیوروں کی درخواستیں یہاں آتی ہیں۔ قبول کریں دبائیں۔ پہنچ کر «پہنچ گیا» دبائیں اور تصویر لیں۔ کام کی تصویر پہلے اور بعد میں لیں۔ ختم ہونے پر «کام ختم» دبائیں اور تصویر لیں۔';
ICON.wrench = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4"/></svg>';

/* ---------- عمليات قائمة الانتظار الإضافية ---------- */
async function runOp2(op, f, c) {
  const T = sb.from.bind(sb);
  switch (op.t) {
    case 'job': return T('jobs').insert({ kind: op.kind, note: op.note || null, voice_path: f.voice || null, photo_path: f.photo || null, lat: op.lat, lng: op.lng });
    case 'jobArrive': return sb.rpc('job_arrive', { p_id: op.jid, p_photo: f.photo, p_lat: op.lat, p_lng: op.lng, p_at: op.at });
    case 'jobMedia': return sb.rpc('job_media', { p_id: op.jid, p_path: f.media });
    case 'jobDone': return sb.rpc('job_done', { p_id: op.jid, p_photo: f.photo, p_lat: op.lat, p_lng: op.lng, p_note: op.note || null, p_meter: op.meter, p_at: op.at });
    case 'fuel': return T('fuel').insert({ liters: op.liters, amount: op.amount, station: op.station || null, meter: op.meter, receipt_path: f.receipt });
    case 'acc': return T('accidents').insert({ description: op.text || null, place: op.place || null, injuries: !!op.injuries, lat: op.lat, lng: op.lng, voice_path: f.voice || null, media: Object.keys(f).filter(k => k.startsWith('m')).sort().map(k => f[k]) });
    case 'warnAck': return sb.rpc('warn_ack', { p_id: op.wid });
  }
  return { error: { message: 'unknown op ' + op.t } };
}

/* الطلبات مع العمليات اللي لسا ما انرسلت */
function jobsView() {
  const js = W.jobs.map(j => ({ ...j, media: [...(j.media || [])] }));
  for (const op of QCACHE) {
    if (op.t === 'job') js.unshift({ kind: op.kind, note: op.note, code: S.me.code, status: 'open', created_at: op.at, day: rDate(), pend: 1 });
    const j = op.jid && js.find(x => x.id === op.jid); if (!j) continue;
    if (op.t === 'jobArrive' && j.status === 'taken') Object.assign(j, { status: 'arrived', arrive_at: op.at, pend: 1 });
    if (op.t === 'jobMedia') { j.media.push('pending'); j.pend = 1; }
    if (op.t === 'jobDone') Object.assign(j, { status: 'done', done_at: op.at, pend: 1 });
  }
  return js;
}
const openJobs = () => S.me?.is_tech ? jobsView().filter(j => j.status === 'open' && j.code !== S.me.code && j.id) : [];
const unackW = () => W.warns.filter(w => !w.ack_at && !QCACHE.some(o => o.t === 'warnAck' && o.wid === w.id)).length;
const durTxt = (a, b) => a && b ? hT(new Date(b) - new Date(a), S.lang) : '—';

/* ---------- الرئيسية: حالة طلب البنشري + الأزرار ---------- */
function wHomeField() {
  const T = t(), lg = S.lang, me = S.me;
  const mine = jobsView().filter(j => j.code === me.code && ['open', 'taken', 'arrived'].includes(j.status) && j.tech_code !== me.code);
  let h = mine.map(j => `<section class="card jobc st-${j.status}"><div class="sp"><b>🔧 ${esc(T.jk[j.kind] || j.kind)}</b><small class="mut">${fT(j.created_at, lg)}</small></div>
    <p class="big2">${j.status === 'open' ? '⏳ ' + esc(T.jobOpen) : j.status === 'taken' ? '🚗 ' + esc(T.jobTaken.replace('{n}', j.tech_name || '')) : '🛠 ' + esc(T.jobArrived.replace('{n}', j.tech_name || ''))}${j.pend ? ' ⏳' : ''}</p>
    <div class="row2">${j.tech_phone ? `<a class="btn green" href="tel:${esc(j.tech_phone)}">${esc(T.call)}</a>` : '<span></span>'}${j.status !== 'arrived' && j.id ? `<button class="ghost" data-act="jobCancel" data-id="${j.id}">${esc(T.cancelReq)}</button>` : ''}</div></section>`).join('');
  return h;
}
function wFieldBtns() {
  const T = t(), eq = myEq(rDate()); let h = '';
  const due = (W.maint || []).filter(m => eq && m.equipment_id === eq.id && m.state === 'overdue');
  if (due.length && !S.me.is_tech) h += `<div class="bar warn">🛠 ${esc(T.maintDue.replace('{k}', due.map(m => T.mk[m.kind]).join('، ')))}</div>`;
  h += `<div class="fbtns"><button class="btn dark" data-act="reqTech">${esc(T.reqTech)}</button><button class="ghost" data-act="fuel">${esc(T.fuelBtn)}</button><button class="ghost red" data-act="acc">${esc(T.accBtn)}</button></div>`;
  return h;
}

/* ---------- تبويب البنشري ---------- */
function wJobs() {
  const T = t(), lg = S.lang, me = S.me, js = jobsView(), ym = rYM();
  const open = js.filter(j => j.status === 'open' && j.code !== me.code && j.id);
  const mine = js.filter(j => j.tech_code === me.code && ['taken', 'arrived'].includes(j.status));
  const done = js.filter(j => j.tech_code === me.code && j.status === 'done' && (j.day || '').startsWith(ym));
  const durs = done.filter(j => j.arrive_at && j.done_at).map(j => new Date(j.done_at) - new Date(j.arrive_at));
  const card = (j, body) => `<section class="card jobc st-${j.status}"><div class="sp"><b>🔧 ${esc(T.jk[j.kind] || j.kind)}</b><small class="mut">${rDate(j.created_at)} ${fT(j.created_at, lg)}</small></div>
    <p>${esc(j.req_name || '')} · <b dir="ltr">${esc(j.equipment_id || '')}</b>${j.note ? '<br>' + esc(j.note) : ''}</p>
    ${j.photo_path ? mediaTag(j.photo_path, 'docimg') : ''}${j.voice_path ? `<audio controls preload="none" data-path="${esc(j.voice_path)}"></audio>` : ''}
    ${j.lat ? `<a class="ghost xs" target="_blank" href="https://maps.google.com/?q=${j.lat},${j.lng}">📍 ${esc(T.place)}</a>` : ''}${body}</section>`;
  let h = `${'Notification' in window && Notification.permission !== 'granted' ? `<button class="btn wide" data-act="notif">${esc(T.notifOn)}</button>` : ''}<p class="mut sm center">${esc(T.keepOpen)}</p>`;
  if (mine.length) h += `<h3>${esc(T.myJobs)}</h3>` + mine.map(j => card(j, `
    ${j.req_phone ? `<a class="btn green wide" href="tel:${esc(j.req_phone)}">${esc(T.call)}</a>` : ''}
    ${j.status === 'taken' ? `<button class="btn big" data-act="jobArrive" data-id="${j.id}">${esc(T.arrive)}</button>${j.code !== me.code ? `<button class="ghost wide" data-act="jobRelease" data-id="${j.id}">${esc(T.release)}</button>` : ''}`
      : `<p class="mut">📍 ${fT(j.arrive_at, lg)} · ${esc(T.dur)}: <b>${durTxt(j.arrive_at, new Date())}</b></p><p>${esc(T.docsN.replace('{n}', j.media.length))}</p>
         <div class="row2"><button class="btn dark" data-act="jobMedia" data-id="${j.id}" data-m="photo">📷 ${esc(T.photo2)}</button><button class="btn dark" data-act="jobMedia" data-id="${j.id}" data-m="video">🎥 ${esc(T.video)}</button></div>
         <button class="btn green big" data-act="jobDone" data-id="${j.id}">${esc(T.finish)}</button>`}`)).join('');
  h += `<h3>${esc(T.newReqs)}</h3>` + (open.map(j => card(j, `<button class="btn big" data-act="jobTake" data-id="${j.id}">${esc(T.take)}</button>`)).join('') || `<p class="mut">${esc(T.noJobs)}</p>`);
  const due = (W.maint || []).filter(m => m.state === 'overdue' || m.state === 'soon');
  if (due.length) h += `<h3>${esc(T.maintList)}</h3><section class="card">${due.map(m => `<div class="li"><span><b dir="ltr">${esc(m.equipment_id)}</b> · ${esc(T.mk[m.kind])} <span class="tag ${m.state === 'overdue' ? 'red' : 'amber'}">${esc(T[m.state])}</span></span>${T.jk[m.kind] ? `<button class="btn xs" data-act="jobMaint" data-e="${esc(m.equipment_id)}" data-k="${m.kind}">${esc(T.maintStart)}</button>` : ''}</div>`).join('')}</section>`;
  h += `<button class="ghost wide" data-act="jobSelf">${esc(T.selfJob)}</button>`;
  h += `<h3>${esc(T.doneMonth)}</h3><div class="grid3 card"><div><small>${esc(T.jobsCnt)}</small><b>${done.length}</b></div><div><small>${esc(T.avgDur)}</small><b>${durs.length ? hT(durs.reduce((a, b) => a + b, 0) / durs.length, lg) : '—'}</b></div><div><small>${esc(T.dur)}</small><b>${hT(durs.reduce((a, b) => a + b, 0), lg)}</b></div></div>
    ${done.map(j => `<div class="card sm"><div class="sp"><b>${esc(T.jk[j.kind] || j.kind)} · ${esc(j.equipment_id || '')}</b><small>${rDate(j.done_at)}</small></div><small class="mut">${esc(j.req_name || '')} · ${esc(T.dur)} ${durTxt(j.arrive_at, j.done_at)}${j.work_note ? ' · ' + esc(j.work_note) : ''}</small></div>`).join('')}`;
  return h + helpBtn('jobs');
}

/* ---------- الوثائق: العهدة ---------- */
function wDocsField() {
  const T = t();
  if (!W.custody.length) return '';
  return `<h3>${esc(T.custody)}</h3><section class="card">${W.custody.map(c => `<div class="li"><span>${c.photo_path ? mediaTag(c.photo_path, 'th sm') : ''} <b>${esc(c.item)}</b>${c.qty > 1 ? ' × ' + c.qty : ''} ${c.serial ? `<small dir="ltr">${esc(c.serial)}</small>` : ''}<br><small class="mut">${c.given_day}${c.returned_day ? ' → ' + c.returned_day : ''}</small></span><span class="tag ${c.status === 'held' ? 'green' : c.status === 'returned' ? '' : 'red'}">${esc(T.cs[c.status])}</span></div>`).join('')}</section>`;
}
/* ---------- الرسائل: الإنذارات ---------- */
function wInboxField() {
  const T = t();
  if (!W.warns.length) return '';
  return `<section class="card"><h3>⚠ ${esc(T.warnT)}</h3>${W.warns.map(w => { const acked = w.ack_at || QCACHE.some(o => o.t === 'warnAck' && o.wid === w.id); return `<div class="warnrow ${acked ? '' : 'new'}"><div class="sp"><b>${esc(T.wl[w.level])}</b><small>${w.day}</small></div><p>${esc(w.reason)}</p>${w.amount ? `<p class="red">−${money(w.amount)} ${esc(T.sar)}</p>` : ''}${acked ? '<small class="mut">✓</small>' : `<button class="btn xs" data-act="warnAck" data-id="${w.id}">${esc(T.ack)}</button>`}</div>`; }).join('')}</section>`;
}

/* ---------- الإجراءات ---------- */
function bindField() { }
async function requestTech(kind, photo, note) {
  const T = t(), loc = await getLoc();
  await enqueue({ t: 'job', kind, note: note || null, at: new Date().toISOString(), lat: loc?.lat ?? null, lng: loc?.lng ?? null, files: { photo } });
  toast(T.reqSentT);
}
function jobSheet() {
  return new Promise(res => {
    const T = t(); let kind = null, photo = null, voice = null;
    const vb = voiceBox(v => voice = v);
    const el = sheet(`<h3>${esc(T.reqWhy)}</h3><div class="chips">${Object.keys(T.jk).map(k => `<button data-k="${k}">${esc(T.jk[k])}</button>`).join('')}</div>
      <button class="ghost wide" id="jp">${esc(T.reqPhoto)}</button><div id="jprev"></div>
      <textarea id="jn" rows="2" class="bigtext" placeholder="${esc(T.details)}"></textarea>${vb.html}
      <div class="row2"><button class="ghost" id="jc">${esc(T.cancel)}</button><button class="btn" id="jo" disabled>${esc(T.send)}</button></div>`, T.dir);
    vb.bind(el);
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k; el.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); el.q('#jo').disabled = false; });
    el.q('#jp').onclick = async () => { const v = await capture('photo'); if (v) { photo = v; el.q('#jprev').innerHTML = `<img src="${v}" class="docimg" alt="">`; } };
    el.q('#jc').onclick = () => { el.close(); res(null); };
    el.q('#jo').onclick = () => { el.close(); res({ kind, photo, voice, note: el.q('#jn').value.trim() }); };
  });
}
async function direct(p, ok) {
  const T = t(); if (!navigator.onLine) return toast(T.netErr, true), false;
  const r = await p; if (r.error) { toast(isNetErr(r.error) ? T.netErr : errMsg(r.error), true); await wRefresh(); return false; }
  if (ok) toast(ok); await wRefresh(); return true;
}
async function wActField(act, d) {
  const T = t(), me = S.me, id = d.id ? +d.id : null;
  if (act === 'reqTech') {
    const r = await jobSheet(); if (!r) return;
    const loc = await getLoc();
    await enqueue({ t: 'job', kind: r.kind, note: r.note, at: new Date().toISOString(), lat: loc?.lat ?? null, lng: loc?.lng ?? null, files: { photo: r.photo, voice: r.voice } });
    toast(T.reqSentT); wRender();
  } else if (act === 'jobCancel') {
    if (!await confirmSheet(T.cancelReq + '?')) return;
    await direct(sb.rpc('job_cancel', { p_id: id, p_note: null }), T.cancelReq);
  } else if (act === 'jobTake') {
    await direct(sb.rpc('job_take', { p_id: id }), T.taken2); W.tab = 'jobs'; wRender();
  } else if (act === 'jobRelease') {
    if (!await confirmSheet(T.release + '?')) return;
    await direct(sb.rpc('job_release', { p_id: id }));
  } else if (act === 'jobArrive') {
    const loc = getLoc(), photo = await capture('selfie'); if (!photo) return;
    const p = await loc;
    await enqueue({ t: 'jobArrive', jid: id, at: new Date().toISOString(), lat: p?.lat ?? null, lng: p?.lng ?? null, files: { photo } });
    wRender();
  } else if (act === 'jobMedia') {
    const v = await capture(d.m); if (!v) return;
    await enqueue({ t: 'jobMedia', jid: id, files: { media: v } }); toast(T.sent); wRender();
  } else if (act === 'jobDone') {
    const j = jobsView().find(x => x.id === id); if (!j) return;
    if (!j.media.length) return toast(T.needDoc, true);
    const el = sheet(`<h3>${esc(T.workNote)}</h3><textarea id="wn" rows="3" class="bigtext"></textarea><label class="fl">${esc(T.meterOpt)}<input id="wm" inputmode="decimal" dir="ltr"></label>
      <div class="row2"><button class="ghost" id="wc">${esc(T.cancel)}</button><button class="btn" id="wo">${esc(T.confirm)}</button></div>`, T.dir);
    el.q('#wm').oninput = e => e.target.value = toLatin(e.target.value).replace(/[^\d.]/g, '');
    const r = await new Promise(res => { el.q('#wc').onclick = () => { el.close(); res(null); }; el.q('#wo').onclick = () => { el.close(); res({ note: el.q('#wn').value.trim(), meter: parseFloat(el.q('#wm').value) }); }; });
    if (!r) return;
    const loc = getLoc(), photo = await capture('selfie'); if (!photo) return;
    const p = await loc;
    await enqueue({ t: 'jobDone', jid: id, at: new Date().toISOString(), lat: p?.lat ?? null, lng: p?.lng ?? null, note: r.note, meter: isNaN(r.meter) ? null : r.meter, files: { photo } });
    toast(T.jobDoneT); wRender();
  } else if (act === 'jobSelf') {
    const el = sheet(`<h3>${esc(T.selfJob)}</h3><label class="fl">${esc(T.truckSel)}<select id="se">${W.eqs.map(e => `<option>${esc(e.id)}</option>`).join('')}</select></label>
      <div class="chips">${Object.keys(T.jk).map(k => `<button data-k="${k}">${esc(T.jk[k])}</button>`).join('')}</div><textarea id="sn" rows="2" class="bigtext" placeholder="${esc(T.details)}"></textarea>
      <div class="row2"><button class="ghost" id="sc">${esc(T.cancel)}</button><button class="btn" id="so" disabled>${esc(T.confirm)}</button></div>`, T.dir);
    let kind = null;
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k; el.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); el.q('#so').disabled = false; });
    el.q('#sc').onclick = el.close;
    el.q('#so').onclick = async () => { el.close(); await direct(sb.from('jobs').insert({ kind, equipment_id: el.q('#se').value, note: el.q('#sn').value.trim() || null, tech_code: me.code })); W.tab = 'jobs'; wRender(); };
  } else if (act === 'jobMaint') {
    if (!await confirmSheet(`${d.e} · ${T.mk[d.k]}`, T.maintStart)) return;
    await direct(sb.from('jobs').insert({ kind: d.k, equipment_id: d.e, note: T.mk[d.k], tech_code: me.code })); W.tab = 'jobs'; wRender();
  } else if (act === 'notif') {
    try { await Notification.requestPermission(); } catch (e) { }
    beep(); wRender();
  } else if (act === 'warnAck') {
    await enqueue({ t: 'warnAck', wid: id }); wRender();
  } else if (act === 'fuel') {
    const el = sheet(`<h3>${esc(T.fuelBtn)}</h3><div class="frm1"><label class="fl">${esc(T.liters)}<input id="fl" inputmode="decimal" dir="ltr"></label><label class="fl">${esc(T.amountSar)}<input id="fa" inputmode="decimal" dir="ltr"></label>
      <label class="fl">${esc(T.meterOpt)}<input id="fm" inputmode="decimal" dir="ltr"></label><label class="fl">${esc(T.station)}<input id="fs"></label>
      <button class="ghost wide" id="fr">${esc(T.receipt)}</button><div id="fprev"></div></div>
      <div class="row2"><button class="ghost" id="fc">${esc(T.cancel)}</button><button class="btn" id="fo" disabled>${esc(T.save)}</button></div>`, T.dir);
    let rc = null; const num = s => { const v = parseFloat(toLatin(el.q(s).value)); return isNaN(v) ? null : v; };
    el.querySelectorAll('[inputmode=decimal]').forEach(i => i.oninput = () => { i.value = toLatin(i.value).replace(/[^\d.]/g, ''); ok(); });
    const ok = () => el.q('#fo').disabled = !(rc && num('#fl'));
    el.q('#fr').onclick = async () => { const v = await capture('photo'); if (v) { rc = v; el.q('#fprev').innerHTML = `<img src="${v}" class="docimg" alt="">`; ok(); } };
    el.q('#fc').onclick = el.close;
    el.q('#fo').onclick = async () => { el.close(); await enqueue({ t: 'fuel', liters: num('#fl'), amount: num('#fa'), meter: num('#fm'), station: el.q('#fs').value.trim(), files: { receipt: rc } }); toast(T.fuelSaved); wRender(); };
  } else if (act === 'acc') {
    const media = []; let voice = null, inj = false;
    const vb = voiceBox(v => voice = v);
    const el = sheet(`<h3>🚨 ${esc(T.accT)}</h3><p class="err">${esc(T.accHint)}</p><div class="row2"><button class="btn dark" id="ap">${esc(T.addPhoto)}</button><button class="btn dark" id="av">${esc(T.addVideo)}</button></div><div id="aprev" class="aprev"></div>
      <p><b>${esc(T.injuries)}</b></p><div class="seg"><button data-i="0" class="on">${esc(T.no)}</button><button data-i="1">${esc(T.yes)}</button></div>
      <label class="fl">${esc(T.place)}<input id="apl"></label><textarea id="at" rows="3" class="bigtext" placeholder="${esc(T.whatHappened)}"></textarea>${vb.html}
      <div class="row2"><button class="ghost" id="ac">${esc(T.cancel)}</button><button class="btn red" id="ao" disabled>${esc(T.send)}</button></div>`, T.dir);
    vb.bind(el);
    el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { inj = b.dataset.i === '1'; el.querySelectorAll('[data-i]').forEach(x => x.className = x === b ? (inj ? 'on bad' : 'on') : ''); });
    const add = async m => { const v = await capture(m); if (!v || media.length >= 6) return; media.push(v); el.q('#aprev').insertAdjacentHTML('beforeend', m === 'video' ? `<video src="${v}" class="th"></video>` : `<img src="${v}" class="th" alt="">`); el.q('#ao').disabled = false; };
    el.q('#ap').onclick = () => add('photo'); el.q('#av').onclick = () => add('video');
    el.q('#ac').onclick = el.close;
    el.q('#ao').onclick = async () => {
      el.close(); const p = await getLoc(), files = { voice }; media.forEach((m, i) => files['m' + i] = m);
      await enqueue({ t: 'acc', text: el.q('#at').value.trim(), place: el.q('#apl').value.trim(), injuries: inj, lat: p?.lat ?? null, lng: p?.lng ?? null, files });
      toast(T.accSent); wRender();
    };
  }
}

/* ---------- متابعة الطلبات (والتطبيق مفتوح) ---------- */
function beep() {
  try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.value = .25; o.start(); setTimeout(() => { o.frequency.value = 660; }, 220); setTimeout(() => { o.stop(); a.close(); }, 500); } catch (e) { }
  try { navigator.vibrate && navigator.vibrate([300, 120, 300]); } catch (e) { }
}
function notify(title, body) {
  beep();
  try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification(title, { body, icon: 'icon-192.png', tag: 'tz-job', renotify: true })).catch(() => { }); } catch (e) { }
}
async function pollJobs() {
  if (S.kind !== 'worker' || !S.me || !navigator.onLine || document.hidden) return;
  const me = S.me, activeMine = W.jobs.some(j => j.code === me.code && ['open', 'taken', 'arrived'].includes(j.status));
  if (!me.is_tech && !activeMine) return;
  const { data, error } = await sb.from('jobs').select('*').gte('day', addDays(rDate(), -3)).order('created_at', { ascending: false }).limit(100);
  if (error || !data) return;
  const T = t(), seen = new Set(JSON.parse(localStorage.getItem('tz-seen-jobs') || '[]')); let changed = false, alert = null;
  for (const j of data) {
    const o = W.jobs.find(x => x.id === j.id);
    if (!o || o.status !== j.status) changed = true;
    if (me.is_tech && j.status === 'open' && j.code !== me.code && !seen.has(j.id)) { seen.add(j.id); alert = [T.newJobAlert, `${T.jk[j.kind] || ''} · ${j.req_name || ''} · ${j.equipment_id || ''}`]; }
    if (o && j.code === me.code && o.status !== j.status && ['taken', 'arrived'].includes(j.status)) alert = ['🔧', j.status === 'taken' ? T.jobTaken.replace('{n}', j.tech_name || '') : T.jobArrived.replace('{n}', j.tech_name || '')];
  }
  localStorage.setItem('tz-seen-jobs', JSON.stringify([...seen].slice(-300)));
  if (!changed) return;
  const ids = new Set(data.map(j => j.id)); W.jobs = [...data, ...W.jobs.filter(j => !ids.has(j.id))];
  if (alert) notify(alert[0], alert[1]);
  if (!document.querySelector('.ov') && !document.activeElement?.matches('input,textarea,select')) wRender();
}
setInterval(pollJobs, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pollJobs(); });
