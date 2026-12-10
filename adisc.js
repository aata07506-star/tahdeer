/* =====================================================================
   الجزاءات الرسمية: لفت نظر / إنذار كتابي / إنذار نهائي + إيقاف عن العمل + حسم
   مع خطاب رسمي قابل للطباعة — يعمل في لوحة الإدارة وتطبيق العامل
   ===================================================================== */
'use strict';
const DK = {
  late: ['التأخر عن مواعيد العمل', 'کام پر دیر سے آنا', 'Late arrival'],
  absent: ['الغياب عن العمل بدون عذر مقبول', 'بغیر عذر غیر حاضری', 'Absence without excuse'],
  early: ['ترك العمل قبل انتهاء الدوام بدون إذن', 'اجازت کے بغیر جلدی چلے جانا', 'Leaving work early'],
  safety: ['مخالفة تعليمات السلامة', 'حفاظتی ہدایات کی خلاف ورزی', 'Safety violation'],
  driving: ['القيادة المتهورة أو المخالفة لأنظمة المرور', 'لاپرواہی سے ڈرائیونگ', 'Reckless driving'],
  phone: ['استخدام الجوال أثناء القيادة أو العمل', 'گاڑی چلاتے ہوئے موبائل کا استعمال', 'Phone use while driving/working'],
  equipment: ['الإهمال في المعدة أو التسبب في تلفها', 'گاڑی/مشین میں لاپرواہی', 'Negligence with equipment'],
  orders: ['عدم تنفيذ تعليمات العمل', 'کام کی ہدایات پر عمل نہ کرنا', 'Not following instructions'],
  conduct: ['سوء السلوك أو التعامل', 'برا رویہ', 'Misconduct'],
  fraud: ['التلاعب في تسجيل الحضور', 'حاضری میں دھوکہ', 'Attendance fraud'],
  other: ['مخالفة أخرى', 'دوسری خلاف ورزی', 'Other violation']
};
const WL_UR = { verbal: 'زبانی تنبیہ', notice: 'توجہ دلانے کا نوٹس', first: 'پہلی تحریری وارننگ', second: 'دوسری تحریری وارننگ', final: 'آخری وارننگ' };
const WL_EN = { verbal: 'Verbal notice', notice: 'Notice', first: 'First written warning', second: 'Second written warning', final: 'Final warning', dismiss: 'Termination of employment' };
const LVL_AR = { verbal: 'تنبيه شفهي', notice: 'لفت نظر', first: 'إنذار كتابي أول', second: 'إنذار كتابي ثاني', final: 'إنذار كتابي نهائي', dismiss: 'فصل / إنهاء خدمة' };
// حالات المادة (80) من نظام العمل — الفصل دون مكافأة أو إشعار أو تعويض
const ART80 = {
  1: ['الاعتداء على صاحب العمل أو المدير المسؤول أو أحد رؤسائه أثناء العمل أو بسببه', 'کام کے دوران مالک یا افسر پر حملہ'],
  2: ['عدم أداء الالتزامات الجوهرية المترتبة على عقد العمل، أو عدم إطاعة الأوامر المشروعة، أو عدم مراعاة تعليمات سلامة العمل المعلن عنها، رغم إنذاره كتابياً', 'تحریری وارننگ کے باوجود بنیادی ذمہ داریاں پوری نہ کرنا یا جائز احکام نہ ماننا یا حفاظتی ہدایات کی خلاف ورزی'],
  3: ['ثبوت اتباعه سلوكاً سيئاً أو ارتكابه عملاً مخلاً بالشرف أو الأمانة', 'برا رویہ یا دیانت داری کے خلاف عمل ثابت ہونا'],
  4: ['وقوع فعل أو تقصير منه عمداً قصد به إلحاق خسارة مادية بصاحب العمل، على أن يبلغ صاحب العمل الجهات المختصة خلال أربع وعشرين ساعة من وقت علمه', 'جان بوجھ کر مالک کو مالی نقصان پہنچانا'],
  5: ['ثبوت لجوئه إلى التزوير ليحصل على العمل', 'ملازمت حاصل کرنے کے لیے جعلسازی'],
  6: ['كونه معيناً تحت الاختبار', 'آزمائشی مدت کے دوران'],
  7: ['تغيبه دون سبب مشروع أكثر من ثلاثين يوماً خلال السنة العقدية الواحدة، أو أكثر من خمسة عشر يوماً متتالية، على أن يسبق الفصل إنذار كتابي بعد غيابه عشرة أيام في الحالة الأولى وخمسة أيام في الثانية', 'بغیر جائز وجہ کے سال میں 30 دن سے زیادہ یا لگاتار 15 دن سے زیادہ غیر حاضری'],
  8: ['ثبوت حصوله بطريقة غير مشروعة على نتيجة أو كسب شخصي مستغلاً وظيفته', 'عہدے کا ناجائز فائدہ اٹھانا'],
  9: ['ثبوت إفشائه الأسرار الصناعية أو التجارية الخاصة بالعمل', 'کاروباری راز افشا کرنا']
};
Object.assign(WL, LVL_AR);
const dkName = (k, i = 0) => (DK[k] || DK.other)[i];
const suspDays = w => w.suspend_from ? Math.round((at(w.suspend_to, '12:00') - at(w.suspend_from, '12:00')) / 864e5) + 1 : 0;
const isActiveW = w => (w.status || 'active') === 'active';
const suspOn = (warns, ds) => (warns || []).find(w => isActiveW(w) && w.suspend_from && ds >= w.suspend_from && ds <= w.suspend_to);
const hijri = ds => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(at(ds, '12:00')); } catch (e) { return ''; } };
const refOf = w => w.ref_no || ('W-' + w.id);

/* ---------- الخطاب الرسمي ---------- */
function discLetter(w, c) {
  const s = st(), lv = LVL_AR[w.level] || w.level, sd = suspDays(w), day = w.day || rDate();
  const pen = [];
  pen.push(`<li><b>${lv}</b>.</li>`);
  if (sd) pen.push(`<li><b>الإيقاف عن العمل مع الحرمان من الأجر</b> لمدة (${sd}) ${sd > 2 ? 'أيام' : 'يوم'}، من يوم ${esc(w.suspend_from)} إلى يوم ${esc(w.suspend_to)}، ولا يحق له مباشرة العمل أو تسجيل الحضور خلالها.</li>`);
  if (+w.deduct_days) pen.push(`<li><b>حسم أجر (${+w.deduct_days}) ${+w.deduct_days > 2 ? 'أيام' : 'يوم'}</b> من راتبه${w.amount ? ` بمبلغ (${money(w.amount)}) ريال` : ''}.</li>`);
  else if (+w.amount) pen.push(`<li><b>حسم مبلغ (${money(w.amount)}) ريال</b> من راتبه.</li>`);
  const inv = w.no_statement ? 'وقد رفض العامل الإدلاء بأقواله أو الرد على ما نُسب إليه.' : w.investigation ? `وبسؤاله أفاد بما يلي: «${esc(w.investigation)}».` : '';
  const urSum = `${WL_UR[w.level] || ''} — ${dkName(w.kind, 1)}${sd ? ` — کام سے معطلی ${sd} دن (${w.suspend_from} سے ${w.suspend_to} تک)، ان دنوں کی تنخواہ نہیں ملے گی اور حاضری نہیں لگے گی` : ''}${+w.deduct_days ? ` — ${+w.deduct_days} دن کی تنخواہ کی کٹوتی` : ''}${w.level === 'final' ? ' — دوبارہ خلاف ورزی پر ملازمت ختم کی جا سکتی ہے' : ''}`;
  if (w.level === 'dismiss') return dismissLetter(w, c);
  return `<div class="letter" dir="rtl">${lHead(w, day)}
    <h2 class="lt">${w.level === 'final' ? 'إنذار نهائي وإشعار بجزاء تأديبي' : sd || +w.deduct_days || +w.amount ? 'إشعار بجزاء تأديبي' : lv}</h2>
    ${lWorker(c, w)}
    <p>نحيطكم علماً بأنه قد ثبت ارتكابكم المخالفة التالية: <b>${esc(dkName(w.kind))}</b>، وذلك بتاريخ ${esc(w.occurred_on || day)} م.</p>
    ${w.details || w.reason ? `<p><b>تفاصيل المخالفة:</b> ${esc(w.details || w.reason)}</p>` : ''}
    ${inv ? `<p>وقد تم التحقيق معكم وإبلاغكم بما نُسب إليكم، ${inv}</p>` : ''}
    <p>وعليه، واستناداً إلى المادة (66) من نظام العمل ولائحة تنظيم العمل المعتمدة في المنشأة، تقرر إيقاع ما يلي:</p>
    <ol class="lp">${pen.join('')}</ol>
    ${w.level === 'final' ? '<p class="lwarn">ونلفت انتباهكم إلى أن هذا الإنذار نهائي، وأن تكرار المخالفة أو ارتكاب مخالفة مماثلة سيعرّضكم لجزاءات أشد قد تصل إلى الفصل من العمل وفقاً لأحكام نظام العمل.</p>' : '<p>ونأمل منكم الالتزام وعدم تكرار المخالفة، علماً بأن تكرارها يعرّضكم لجزاءات أشد وفقاً لنظام العمل ولائحة تنظيم العمل.</p>'}
    <p class="mut2">يحق لكم التظلم من هذا الجزاء كتابياً لدى إدارة المنشأة.</p>
    ${!isActiveW(w) ? `<p class="lwarn">⚠ هذا الجزاء ملغى${w.cancel_note ? ': ' + esc(w.cancel_note) : ''}</p>` : ''}
    <div class="lsig"><div><b>صاحب العمل / المفوض</b><span>الاسم: ${esc(s.signer || w.issued_name || '')}</span><span>الصفة: ${esc(s.signer_job || '')}</span><span>التوقيع: ..................</span><span>الختم:</span></div>
      <div><b>إقرار استلام العامل</b><span>أقر بأنني استلمت نسخة من هذا الإشعار.</span><span>التوقيع: ..................</span><span>التاريخ: ${w.ack_at ? esc(fDT(w.ack_at)) + ' (اطلع عليه في التطبيق)' : '..................'}</span></div></div>
    <p class="mut2">في حال رفض العامل الاستلام: الشاهد ...................... التوقيع ............</p>
    <div class="lur" dir="rtl" lang="ur"><b>خلاصہ (اردو):</b> ${esc(urSum)}</div>
    ${letterFoot()}</div>`;
}
const lHead = (w, day) => `${letterHead()}<div class="lref2"><span>الرقم: <b dir="ltr">${esc(refOf(w))}</b></span><span>التاريخ: ${esc(day)} م</span><span>الموافق: ${esc(hijri(day))}</span></div>`;
const lWorker = (c, w) => `<table class="lw"><tr><th>اسم العامل</th><td>${esc(c?.name || '')}</td><th>رقم الإقامة/الهوية</th><td dir="ltr">${esc(c?.iqama_no || '')}</td></tr>
      <tr><th>المهنة</th><td>${esc(c?.profession || '')}</td><th>الرقم الوظيفي</th><td dir="ltr">${esc(w.code)}</td></tr>
      <tr><th>الجنسية</th><td>${esc(c?.nationality || '')}</td><th>تاريخ المباشرة</th><td dir="ltr">${esc(c?.start_date || c?.join_date || '')}</td></tr></table>`;
function dismissLetter(w, c) {
  const s = st(), day = w.day || rDate(), a80 = w.end_kind === 'art80', cs = ART80[w.art80_case] || ['', ''];
  const inv = w.no_statement ? 'وقد رفض العامل الإدلاء بأقواله أو الرد على ما نُسب إليه.' : w.investigation ? `وبسؤاله أفاد بما يلي: «${esc(w.investigation)}».` : '';
  const prev = (S.kind === 'staff' ? D_().warns : W.warns || []).filter(x => x.code === w.code && x.id !== w.id && isActiveW(x) && x.level !== 'dismiss');
  const urSum = a80 ? `ملازمت سے برطرفی (سعودی لیبر قانون دفعہ 80، شق ${w.art80_case}: ${cs[1]})۔ آخری کام کا دن: ${w.last_day}۔ آپ کی تنخواہ آخری دن تک اور چھٹیوں کا حساب ادا کیا جائے گا۔ کمپنی کا سامان واپس کریں۔` : `ملازمت کا معاہدہ ختم کرنے کا نوٹس (دفعہ 75)۔ نوٹس کی مدت ${w.notice_days || ''} دن۔ آخری کام کا دن: ${w.last_day}۔ آپ کے تمام قانونی واجبات بشمول اختتامِ خدمت انعام ادا کیے جائیں گے۔`;
  return `<div class="letter" dir="rtl">${lHead(w, day)}
    <h2 class="lt">${a80 ? 'قرار فصل من العمل' : 'إشعار بإنهاء عقد العمل'}</h2>
    ${lWorker(c, w)}
    ${a80 ? `<p>بالإشارة إلى ما ثبت في حقكم من: <b>${esc(dkName(w.kind))}</b>${w.occurred_on ? ` بتاريخ ${esc(w.occurred_on)} م` : ''}.</p>
    ${w.details || w.reason ? `<p><b>تفاصيل الواقعة:</b> ${esc(w.details || w.reason)}</p>` : ''}
    ${prev.length ? `<p><b>السوابق المسجلة:</b> ${prev.map(x => `${esc(LVL_AR[x.level] || x.level)} رقم ${esc(refOf(x))} بتاريخ ${esc(x.day)}`).join('، ')}.</p>` : ''}
    ${inv ? `<p>وقد تم التحقيق معكم ومنحكم الفرصة لإبداء أسباب اعتراضكم على الفصل، ${inv}</p>` : ''}
    <p>وحيث إن ذلك يندرج تحت الفقرة (${w.art80_case}) من المادة (80) من نظام العمل: «${esc(cs[0])}»،</p>
    <p>فقد تقرر <b>فصلكم من العمل دون مكافأة أو إشعار أو تعويض</b>، استناداً إلى المادة (80) من نظام العمل، على أن يكون آخر يوم عمل لكم هو <b>${esc(w.last_day)} م</b>.</p>
    <ol class="lp"><li>يُصرف لكم أجركم المستحق حتى آخر يوم عمل، والتعويض عن رصيد إجازاتكم السنوية غير المستخدمة وفقاً لنظام العمل.</li>
      <li>عليكم تسليم جميع العهد والمعدات والوثائق الخاصة بالمؤسسة قبل استلام المخالصة النهائية.</li>
      <li>يُوقف حسابكم في نظام الحضور اعتباراً من اليوم التالي لآخر يوم عمل.</li></ol>`
    : `<p>نشعركم بأن المؤسسة قررت <b>إنهاء عقد العمل المبرم معكم</b> استناداً إلى المادة (75) من نظام العمل${w.details || w.reason ? `، وذلك بسبب: ${esc(w.details || w.reason)}` : ''}.</p>
    <p>وتبدأ مدة الإشعار وقدرها <b>(${esc(w.notice_days || '')}) يوماً</b> من تاريخ هذا الإشعار، ويكون آخر يوم عمل لكم <b>${esc(w.last_day)} م</b>.</p>
    <ol class="lp"><li>تستمر علاقة العمل خلال مدة الإشعار ويُصرف لكم أجركم كاملاً عنها.</li>
      <li>تُصرف لكم جميع مستحقاتكم النظامية، بما فيها مكافأة نهاية الخدمة والتعويض عن رصيد الإجازات، وفقاً لنظام العمل.</li>
      <li>عليكم تسليم جميع العهد والمعدات والوثائق الخاصة بالمؤسسة قبل استلام المخالصة النهائية.</li></ol>`}
    <p class="mut2">يحق لكم الاعتراض على هذا القرار لدى الجهات المختصة وفقاً لنظام العمل.</p>
    ${!isActiveW(w) ? `<p class="lwarn">⚠ هذا القرار ملغى${w.cancel_note ? ': ' + esc(w.cancel_note) : ''}</p>` : ''}
    <div class="lsig"><div><b>صاحب العمل / المفوض</b><span>الاسم: ${esc(s.signer || w.issued_name || '')}</span><span>الصفة: ${esc(s.signer_job || '')}</span><span>التوقيع: ..................</span><span>الختم:</span></div>
      <div><b>إقرار استلام العامل</b><span>أقر بأنني استلمت نسخة من هذا ${a80 ? 'القرار' : 'الإشعار'}.</span><span>التوقيع: ..................</span><span>التاريخ: ${w.ack_at ? esc(fDT(w.ack_at)) + ' (اطلع عليه في التطبيق)' : '..................'}</span></div></div>
    <p class="mut2">في حال رفض العامل الاستلام: الشاهد الأول ................ الشاهد الثاني ................</p>
    <div class="lur" dir="rtl" lang="ur"><b>خلاصہ (اردو):</b> ${esc(urSum)}</div>
    ${letterFoot()}</div>`;
}
function showLetter(w, c) {
  const el = document.createElement('div'); el.className = 'letterov';
  el.innerHTML = `<div class="ltool"><button class="btn" id="lpr">🖨 طباعة / حفظ PDF</button><button class="ghost" id="lcl">إغلاق</button></div>${discLetter(w, c)}`;
  document.body.append(el); document.body.classList.add('printing');
  const close = () => { el.remove(); document.body.classList.remove('printing'); };
  el.close = close; el.q = s => el.querySelector(s);
  el.q('#lcl').onclick = () => el.close();
  el.q('#lpr').onclick = () => window.print();
  if (window.navPushOverlay) navPushOverlay(el);
  return el;
}

/* ---------- الإدارة: قسم الجزاءات ---------- */
fWarns = function () {
  const D = D_(), list = D.warns.slice().sort((a, b) => (b.created_at || b.day) > (a.created_at || a.day) ? 1 : -1);
  const actv = list.filter(isActiveW), today = rDate(), susNow = D.codes.filter(c => suspOn(D.warns.filter(w => w.code === c.code), today));
  return `<div class="kpis"><div><small>جزاءات هذا الشهر</small><b>${actv.filter(w => (w.day || '').slice(0, 7) === rYM()).length}</b></div><div><small>موقوفين اليوم</small><b class="${susNow.length ? 'red' : ''}">${susNow.length}</b></div><div><small>ما اطلعوا</small><b>${actv.filter(w => !w.ack_at).length}</b></div></div>
    <button class="btn big" data-a="discNew">＋ إنذار / جزاء رسمي</button>
    ${susNow.length ? `<div class="bar warn">⛔ موقوفين اليوم: ${susNow.map(c => esc(c.name || c.code)).join('، ')}</div>` : ''}
    ${list.map(w => { const sd = suspDays(w); return `<div class="card sm dcard ${isActiveW(w) ? '' : 'off'}"><div class="sp"><b><span class="tag ${w.level === 'final' || w.level === 'dismiss' ? 'red' : w.level === 'notice' || w.level === 'verbal' ? '' : 'amber'}">${LVL_AR[w.level] || w.level}</span> <button class="lnk" data-w="${w.code}">${esc(cName(w.code))}</button></b><small dir="ltr">${esc(refOf(w))}</small></div>
      <p>${esc(w.kind ? dkName(w.kind) : '')}${w.kind && (w.details || w.reason) ? ' — ' : ''}${esc(w.details || w.reason || '')}</p>
      <div class="chips">${w.level === 'dismiss' ? `<span class="tag red">${w.end_kind === 'art80' ? 'المادة 80 فقرة ' + w.art80_case : 'إشعار ' + (w.notice_days || '') + ' يوم'} · آخر يوم ${w.last_day}</span>` : ''}${sd ? `<span class="tag red">⛔ إيقاف ${sd} يوم: ${w.suspend_from} ← ${w.suspend_to}</span>` : ''}${+w.deduct_days ? `<span class="tag red">حسم ${+w.deduct_days} يوم</span>` : ''}${+w.amount ? `<span class="tag red">−${money(w.amount)}</span>` : ''}${!isActiveW(w) ? '<span class="tag">ملغى</span>' : ''}<span class="tag ${w.ack_at ? 'green' : ''}">${w.ack_at ? '✓ اطلع ' + fDT(w.ack_at) : '⏳ ما اطلع'}</span></div>
      <div class="row3"><small class="mut">${w.day}${w.issued_name ? ' · ' + esc(w.issued_name) : ''}</small>${w.proof_path ? thumb(w.proof_path, 'th sm') : ''}<span><button class="ghost xs" data-a="discLetter" data-id="${w.id}">📄 الخطاب</button>${isOwnerR() && isActiveW(w) ? ` <button class="ghost xs red" data-a="discCancel" data-id="${w.id}">إلغاء</button>` : ''}</span></div></div>`; }).join('') || '<p class="mut">لا يوجد</p>'}`;
};

function discForm() {
  const D = D_(), today = rDate();
  const el = sheet(`<h3>إنذار / جزاء رسمي</h3>
    <form id="dzf" class="frm">
      <label>العامل${wSel('c', '', false)}</label>
      <label>نوع المخالفة<select name="k">${Object.entries(DK).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></label>
      <label>تاريخ المخالفة<input type="date" name="o" value="${today}"></label>
      <label>تفاصيل المخالفة<textarea name="r" rows="2" required placeholder="مثال: غاب يومي 5 و 6 بدون إبلاغ"></textarea></label>
      <label>درجة الإنذار / القرار<select name="l">${['notice', 'first', 'second', 'final', 'verbal'].concat(isOwnerR() ? ['dismiss'] : []).map(k => `<option value="${k}">${LVL_AR[k]}</option>`).join('')}</select></label>
      <div id="dzhist" class="hint"></div>
      <fieldset class="pen dzt" hidden><legend>⛔ الفصل / إنهاء الخدمة</legend>
        <label>نوع الإنهاء<select name="ek"><option value="art80">فصل بموجب المادة (80) — بدون مكافأة أو إشعار أو تعويض</option><option value="notice">إنهاء عقد مع إشعار (المادة 75) — مع كامل المستحقات</option></select></label>
        <label class="dza">سبب الفصل حسب المادة (80)<select name="ac">${Object.entries(ART80).map(([k, v]) => `<option value="${k}" ${k === '2' ? 'selected' : ''}>${k}) ${v[0].length > 95 ? v[0].slice(0, 95) + '…' : v[0]}</option>`).join('')}</select></label>
        <label class="dzn" hidden>مدة الإشعار<select name="nd"><option value="60">60 يوماً (الأجر شهري)</option><option value="30">30 يوماً (غير ذلك)</option></select></label>
        <label>آخر يوم عمل<input type="date" name="ld" value="${today}"></label>
        <p class="hint bad">⚠ الفصل بموجب المادة 80 مقصور على الحالات المذكورة فيها، ولازم يسبقه تحقيق مكتوب مع العامل. الفصل بدون سبب مشروع قد يُلزم المؤسسة بالتعويض (المادة 77). يُفضّل مراجعة مستشار قانوني قبل الإصدار.</p>
      </fieldset>
      <fieldset class="pen dzp"><legend>الجزاء الإضافي</legend>
        <label class="chkl"><input type="checkbox" name="su"> ⛔ إيقاف عن العمل مع الحرمان من الأجر</label>
        <div class="row2 dzs" hidden><label>من يوم<input type="date" name="sf" value="${addDays(today, 1)}"></label><label>عدد الأيام (1–5)<input type="number" name="sn" min="1" max="5" value="1" dir="ltr"></label></div>
        ${canMoney() ? `<label class="chkl"><input type="checkbox" name="de"> حسم أيام من الراتب</label>
        <div class="dzd" hidden><label>عدد الأيام (1–5)<input type="number" name="dn" min="0.5" max="5" step="0.5" value="1" dir="ltr"></label><small class="mut" id="dzamt"></small></div>` : ''}
      </fieldset>
      <fieldset class="pen dzi" hidden><legend>التحقيق (مطلوب قبل الإيقاف أو الحسم)</legend>
        <label>أقوال العامل ودفاعه<textarea name="iv" rows="2" placeholder="وش قال العامل لما سألناه؟"></textarea></label>
        <label class="chkl"><input type="checkbox" name="ns"> رفض الإدلاء بأقواله</label>
      </fieldset>
      <label class="chkl"><input type="checkbox" name="ph"> 📷 صورة إثبات</label>
      <p class="hint">بعد الحفظ يطلع لك الخطاب الرسمي جاهز للطباعة، ويوصل للعامل في التطبيق مع ملخص بلغته، ويضغط «اطلعت عليه». الإيقاف يمنع العامل من تسجيل الحضور في أيامه، ونظام العمل لا يسمح بأكثر من 5 أيام إيقاف أو حسم في الشهر.</p>
      <p class="err" hidden></p>
      <div class="row2"><button type="button" class="ghost" id="dzx">إلغاء</button><button class="btn red" id="dzo">حفظ وإصدار الخطاب</button></div>
    </form>`, 'rtl');
  const f = el.q('#dzf'), E = f.elements;
  const upd = () => {
    const isD = E.l.value === 'dismiss', a80 = E.ek.value === 'art80';
    el.q('.dzt').hidden = !isD; el.q('.dzp').hidden = isD; el.q('.dza').hidden = !a80; el.q('.dzn').hidden = a80;
    if (isD) { E.su.checked = false; if (E.de) E.de.checked = false; }
    if (isD && !a80 && !E.ld.dataset.touched) E.ld.value = addDays(today, +E.nd.value);
    if (isD && a80 && !E.ld.dataset.touched) E.ld.value = today;
    el.q('#dzo').textContent = isD ? 'إصدار قرار الفصل' : 'حفظ وإصدار الخطاب';
    el.q('.dzs').hidden = !E.su.checked;
    if (E.de) { el.q('.dzd').hidden = !E.de.checked; const c = cOf(E.c.value), daily = r2(+(c?.salary || st().salary) / 30); el.q('#dzamt').textContent = E.de.checked ? `= ${money(r2(daily * (+E.dn.value || 0)))} ريال (اليومية ${money(daily)})` : ''; }
    el.q('.dzi').hidden = !(E.su.checked || (E.de && E.de.checked) || (isD && a80));
    el.q('.dzi legend').textContent = isD ? 'التحقيق وأقوال العامل (مطلوب قبل الفصل)' : 'التحقيق (مطلوب قبل الإيقاف أو الحسم)';
    const prev = D.warns.filter(w => w.code === E.c.value && isActiveW(w));
    el.q('#dzhist').innerHTML = prev.length ? `سوابق العامل: ${prev.map(w => `${LVL_AR[w.level]} (${w.day})`).join('، ')}` : 'ما عليه إنذارات سابقة';
    if (!f.dataset.touched) { const n = prev.filter(w => ['first', 'second', 'final'].includes(w.level)).length; E.l.value = n === 0 ? (prev.length ? 'first' : 'notice') : n === 1 ? 'second' : 'final'; }
  };
  E.l.onchange = () => { f.dataset.touched = '1'; };
  E.ld.oninput = () => { E.ld.dataset.touched = '1'; };
  f.oninput = f.onchange = e => { if (e && e.target === E.l) f.dataset.touched = '1'; upd(); };
  upd();
  el.q('#dzx').onclick = () => el.close();
  f.onsubmit = async e => {
    e.preventDefault();
    const err = el.q('.err'); err.hidden = true;
    const bad = m => { err.textContent = m; err.hidden = false; };
    const c = cOf(E.c.value); if (!c) return bad('اختر العامل');
    const reason = E.r.value.trim(); if (!reason) return bad('اكتب تفاصيل المخالفة');
    const su = E.su.checked, sn = +E.sn.value, de = E.de && E.de.checked, dn = de ? +E.dn.value : 0;
    if (su && (!(sn >= 1) || sn > 5)) return bad('أيام الإيقاف من 1 إلى 5');
    if (de && (!(dn > 0) || dn > 5)) return bad('أيام الحسم من 0.5 إلى 5');
    if ((su || de) && !E.iv.value.trim() && !E.ns.checked) return bad('اكتب أقوال العامل أو اختر «رفض الإدلاء بأقواله»');
    const isD = E.l.value === 'dismiss', a80 = isD && E.ek.value === 'art80';
    if (isD) {
      if (!E.ld.value) return bad('حدد آخر يوم عمل');
      if (a80 && !E.iv.value.trim() && !E.ns.checked) return bad('الفصل بموجب المادة 80 يحتاج أقوال العامل في التحقيق، أو اختر «رفض الإدلاء بأقواله»');
      const prevW = D.warns.filter(w => w.code === c.code && isActiveW(w) && ['first', 'second', 'final'].includes(w.level));
      if (a80 && ['2', '7'].includes(E.ac.value) && !prevW.length && !confirm('هذه الحالة من المادة 80 تشترط إنذاراً كتابياً سابقاً، وما فيه إنذار كتابي مسجل لهذا العامل. تبي تكمل؟')) return;
      if (!confirm(`تأكيد ${a80 ? 'فصل' : 'إنهاء عقد'} ${c.name || c.code}؟\nسيُوقف ملف العامل وتُفك المعدة بعد آخر يوم عمل (${E.ld.value}).`)) return;
    }
    const daily = r2(+(c.salary || st().salary) / 30), amount = de ? r2(daily * dn) : null;
    const btn = el.q('#dzo'); btn.disabled = true; btn.classList.add('busy');
    try {
      const proof = E.ph.checked ? await pickImage().then(v => v ? uploadAdmin(v) : null) : null;
      const row = { code: c.code, level: E.l.value, day: rDate(), kind: E.k.value, occurred_on: E.o.value || null, reason, details: reason, investigation: E.iv.value.trim() || null, no_statement: E.ns.checked, suspend_from: su ? E.sf.value : null, suspend_to: su ? addDays(E.sf.value, sn - 1) : null, deduct_days: de ? dn : null, amount, proof_path: proof };
      if (isD) Object.assign(row, { end_kind: E.ek.value, art80_case: a80 ? +E.ac.value : null, last_day: E.ld.value, notice_days: a80 ? null : +E.nd.value, suspend_from: null, suspend_to: null, deduct_days: null, amount: null });
      const r = await sb.from('warnings').insert(row).select().single();
      if (r.error) { btn.disabled = false; btn.classList.remove('busy'); return bad(friendly(r.error)); }
      await aLoad();
      const w = r.data || D_().warns.filter(x => x.code === c.code && x.reason === reason).sort((a, b) => (b.id || 0) - (a.id || 0))[0] || row;
      if (amount && canMoney()) { await sb.from('payslip_items').insert({ code: c.code, month: row.day.slice(0, 7), kind: 'deduction', amount, reason: `جزاء ${refOf(w)}: حسم ${dn} يوم — ${dkName(row.kind)}` }); await aLoad(); }
      el.close();
      toast(isD ? 'تم إصدار قرار الإنهاء ✅' : 'تم إصدار الجزاء ✅');
      aRender(true);
      showLetter(w, c);
    } catch (x) { btn.disabled = false; btn.classList.remove('busy'); bad(friendly(x)); }
  };
}

const _aActDisc = aActField;
aActField = async function (act, d, el, ev, run) {
  const D = D_();
  switch (act) {
    case 'discNew': return discForm();
    case 'discLetter': { const w = D.warns.find(x => String(x.id) === String(d.id)); if (w) showLetter(w, cOf(w.code)); return; }
    case 'discCancel': {
      const w = D.warns.find(x => String(x.id) === String(d.id)); if (!w) return;
      const n = prompt(`إلغاء الجزاء ${refOf(w)} لـ ${cName(w.code)}؟\nاكتب سبب الإلغاء:`); if (n == null) return;
      if (!n.trim()) return toast('اكتب سبب الإلغاء', true);
      const ok = await run(sb.from('warnings').update({ status: 'cancelled', cancel_note: n.trim() }).eq('id', w.id), 'تم إلغاء الجزاء');
      if (ok && +w.amount) toast('تذكير: احذف الحسم من تمشيط العامل إذا تبي ترجّعه', true);
      return;
    }
  }
  return _aActDisc(act, d, el, ev, run);
};

/* ---------- العامل: عرض الجزاءات والإيقاف ---------- */
const WT = {
  ar: { suspended: '⛔ أنت موقوف عن العمل من {a} إلى {b}. لا يمكنك تسجيل الحضور.', letter: '📄 عرض الخطاب', susp: 'إيقاف عن العمل', ded: 'حسم من الراتب', days: 'يوم' },
  en: { suspended: '⛔ You are suspended from work from {a} to {b}. You cannot check in.', letter: '📄 View letter', susp: 'Suspension', ded: 'Salary deduction', days: 'days' },
  ur: { suspended: '⛔ آپ {a} سے {b} تک کام سے معطل ہیں۔ آپ حاضری نہیں لگا سکتے۔', letter: '📄 خط دیکھیں', susp: 'کام سے معطلی', ded: 'تنخواہ سے کٹوتی', days: 'دن' }
};
const wt = () => WT[S.lang] || WT.ar;
const wLvl = l => S.lang === 'ps' && window.WL_PS ? WL_PS[l] : S.lang === 'ur' ? WL_UR[l] : S.lang === 'en' ? WL_EN[l] : LVL_AR[l];
const kindI = () => S.lang === 'ps' ? 3 : S.lang === 'ur' ? 1 : S.lang === 'en' ? 2 : 0;

wInboxField = function () {
  const T = t(), X = wt(), ws = (W.warns || []).filter(isActiveW);
  if (!ws.length) return '';
  return `<section class="card"><h3>⚠ ${esc(T.warnT)}</h3>${ws.map(w => {
    const acked = w.ack_at || QCACHE.some(o => o.t === 'warnAck' && o.wid === w.id), sd = suspDays(w);
    return `<div class="warnrow ${acked ? '' : 'new'}"><div class="sp"><b>${esc(wLvl(w.level) || '')}</b><small>${w.day}</small></div>
      ${w.kind ? `<p><b>${esc(dkName(w.kind, kindI()))}</b></p>` : ''}<p>${esc(w.details || w.reason || '')}</p>
      ${sd ? `<p class="red">⛔ ${esc(X.susp)}: ${sd} ${esc(X.days)} (${w.suspend_from} → ${w.suspend_to})</p>` : ''}
      ${+w.amount ? `<p class="red">${esc(X.ded)}: −${money(w.amount)} ${esc(T.sar)}</p>` : ''}
      <div class="row3"><button class="ghost xs" data-act="discLetter" data-id="${w.id}">${esc(X.letter)}</button>${acked ? '<small class="mut">✓</small>' : `<button class="btn xs" data-act="warnAck" data-id="${w.id}">${esc(T.ack)}</button>`}</div></div>`;
  }).join('')}</section>`;
};
const _wHomeDisc = wHomeField;
wHomeField = function () {
  const sp = suspOn(W.warns, rDate());
  return (sp ? `<div class="bar bad">${esc(wt().suspended.replace('{a}', sp.suspend_from).replace('{b}', sp.suspend_to))}</div>` : '') + _wHomeDisc();
};
const _wActDisc = wActField;
wActField = async function (act, d) {
  if (act === 'discLetter') { const w = (W.warns || []).find(x => String(x.id) === String(d.id)); if (w) showLetter(w, S.me); return; }
  return _wActDisc(act, d);
};
