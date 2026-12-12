/* تحضير v2 — الأساسيات: الأدوات، اللغات، الدخول، قائمة الانتظار، الكاميرا، الحساب */
'use strict';
const SB_URL = 'https://plahvnzvsqthbqbabtdq.supabase.co';
const SB_KEY = 'sb_publishable_f0TXpNjtUB9uCSh0GPUGaQ_9JYxCli5';
const DOMAIN = 'workers.tahdeer.app';
const legacyPass = c => 'tz#' + c + '#2026';
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

/* ---------- أدوات ---------- */
const $ = s => document.querySelector(s);
const app = () => $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const TZ = 'Asia/Riyadh';
const rDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d));
const rYM = d => rDate(d).slice(0, 7);
const rHour = (d = new Date()) => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date(d));
const at = (ds, t) => new Date(ds + 'T' + String(t || '00:00').slice(0, 5) + ':00+03:00');
const isFri = ds => new Date(ds + 'T12:00:00Z').getUTCDay() === 5;
const addDays = (ds, n) => { const d = new Date(ds + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const daysTo = ds => Math.round((at(ds, '12:00') - at(rDate(), '12:00')) / 864e5);
const r2 = n => Math.round((+n || 0) * 100) / 100;
const money = n => r2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const H = 36e5;
const t5 = t => String(t || '').slice(0, 5);
const toLatin = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
function normPhone(p) {
  p = toLatin(p).replace(/[\s\-()]/g, '');
  if (p.startsWith('+966')) p = '0' + p.slice(4);
  else if (p.startsWith('00966')) p = '0' + p.slice(5);
  else if (p.startsWith('966')) p = '0' + p.slice(3);
  else if (/^5\d{8}$/.test(p)) p = '0' + p;
  return p;
}
function fT(d, lg) {
  if (!d) return '—';
  return new Date(d).toLocaleTimeString(lg === 'en' ? 'en-US' : 'ar-SA-u-nu-latn', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
}
const fTT = (t, lg) => t ? fT(at('2026-01-01', t), lg) : '—';
const HU = { ar: ['ساعة', 'دقيقة', 'و'], ur: ['گھنٹے', 'منٹ', ''], en: ['h', 'm', ''] };
function hT(ms, lg = 'ar') {
  const m = Math.max(0, Math.round(ms / 6e4)), h = Math.floor(m / 60), mm = m % 60, u = HU[lg] || HU.ar;
  if (lg === 'en') return h + 'h ' + mm + 'm';
  return (h ? h + ' ' + u[0] : '') + (h && mm ? ' ' + u[2] + ' ' : '') + (mm || !h ? mm + ' ' + u[1] : '');
}
const hNum = ms => Math.round(ms / H * 100) / 100;
function distM(a, b, c, d) {
  if (a == null || c == null) return null;
  const R = 6371000, r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(+a1, +b1) - Math.max(+a0, +b0));
let toastT;
function toast(msg, bad) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.append(t); }
  t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 3600);
}
function dataURLtoBlob(u) {
  const [h, b] = u.split(','), mime = h.match(/:(.*?);/)[1], bin = atob(b), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
}
const blobToDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const errMsg = e => (e && (e.message || e.error_description || e.msg)) || String(e || '');
const isNetErr = e => /fetch|network|Failed to fetch|NetworkError|timeout/i.test(errMsg(e));
function randPass() { const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 28); }

/* ---------- الحالة العامة ---------- */
const S = { session: null, kind: null, me: null, st: null, lang: localStorage.getItem('tz-lang') || 'ar' };
const DEF_ST = { salary: 2300, daily_rate: 76.67, friday_pay: 76.67, ot_rate: 10, std_hours: 10, day_start: '05:00', day_end: '18:30', night_start: '18:00', night_end: '05:00', last_in_day: '09:00', last_in_night: '22:00', break_from: '12:00', break_to: '13:00', late_grace: 30 };
const st = () => Object.assign({}, DEF_ST, S.st || {});

/* ---------- النصوص الإضافية للعامل ---------- */
const X = {
  ar: {
    r: { brk: 'عطل في المعدة', flat: 'بنشر / كفر', wait: 'انتظار تعليمات', rest: 'استراحة', owner: 'توقف من مالك المشروع', fuel: 'ديزل', sick: 'مرض / مستشفى', oth: 'أخرى' },
    gps: 'جاري تحديد موقعك…', noGps: 'ما قدرنا نحدد موقعك. شغّل الموقع (GPS) واسمح للتطبيق', outside: 'أنت بعيد عن الموقع ({d} متر). بيتم التسجيل وتنبيه الإدارة', snap: 'التقط', excuse: 'العذر', rec: 'ابدأ التسجيل', stopRec: 'إيقاف', voiceOk: 'تم التسجيل ✓', sending: 'جاري الإرسال…', netErr: 'تعذر الاتصال، حاول مرة ثانية', bad2: 'الكود غير صحيح أو موقوف', bound: 'هذا الكود مربوط بجوال آخر. اطلب من الإدارة كود جديد', send: 'إرسال', none: 'لا يوجد', openStop: 'متوقف منذ', endStop: 'رجعت للعمل', q: 'بانتظار الإرسال: {n}', admin: 'دخول الإدارة',
    termsT: 'الشروط والأحكام', termsAgree: 'قرأت الشروط وأوافق عليها', next: 'التالي', save: 'حفظ',
    terms: ['الراتب الشهري {sal} ريال. اليومية {day} ريال، والساعة {hr} ريال. الدوام {std} ساعات يومياً بعد خصم الاستراحة.', 'الأوفر تايم: كل ساعة بعد {std} ساعات بـ {ot} ريال، بشرط تسجيلها في التطبيق واعتماد الإدارة.', 'الجمعة: يوميتها محسوبة لك حتى لو ما اشتغلت. وإذا اشتغلت، كل ساعة بـ {ot} ريال إضافية.', 'بداية حساب الراتب من أول يوم عمل فعلي تسجّل فيه بداية الدوام في المشروع، وليس من يوم الوصول.', 'الراتب الشهري ثابت {sal} ريال إذا اشتغلت الشهر كاملاً، سواء كان الشهر 28 أو 29 أو 30 أو 31 يوماً.', 'إذا كانت ساعاتك أقل من {std} أو لم تداوم، لازم تكتب عذرك أو تسجله بصوتك، والإدارة تقرر احتسابه. اليوم بدون تسجيل وبدون عذر بدون أجر.', 'المرض: سجّله من التطبيق، وأرفق التقرير الطبي.', 'يلتقط التطبيق صورتك وموقعك عند بداية ونهاية الدوام فقط لإثبات الحضور، وتبقى بياناتك عند المؤسسة.', 'الكود شخصي ومربوط بجوالك. لا تعطيه لأحد.'],
    profT: 'بياناتك', fName: 'الاسم الكامل', fId: 'رقم الهوية أو الإقامة', fPhone: 'رقم الجوال', fNat: 'الجنسية', fProf: 'المهنة', fIqExp: 'تاريخ انتهاء الإقامة', fLicExp: 'تاريخ انتهاء الرخصة', fIqPh: 'صورة الهوية / الإقامة', fLicPh: 'صورة الرخصة', optional: '(اختياري)', pick: 'صوّر أو اختر صورة', req: 'مطلوب', idErr: '10 أرقام تبدأ بـ 1 أو 2', phoneErr: 'يبدأ بـ 05 ويتكون من 10 أرقام',
    truck: 'المعدة', plate: 'اللوحة', noTruck: 'ما عندك معدة اليوم، راجع المشرف', truckBroken: 'معدتك معطلة، راجع المشرف', meterIn: 'قراءة العداد الآن (بداية الدوام)', meterOut: 'قراءة العداد الآن (نهاية الدوام)', meterErr: 'القراءة أقل من قراءة البداية ({m})',
    closed: 'التسجيل مغلق الآن', opensAt: 'وقت تسجيل البداية من {a} إلى {b}', viewOnly: 'تقدر تشوف دوامك ورسائلك وراتبك فقط',
    notWorked: 'لم أداوم اليوم', otToggle: 'أداوم اليوم أوفر تايم', otNow: 'أوفر تايم الآن: {h} = {sar} ريال', otNote: 'تنبيه من الإدارة', otUntil: 'اليوم عندك أوفر تايم حتى الساعة {t}. لا تنهِ دوامك إلا عند خروجك',
    shortT: 'ساعاتك اليوم {h}، أقل من {std} ساعات', shortH: 'اكتب عذرك أو سجّله بصوتك (إلزامي)', excPh: 'اكتب هنا…', excOr: 'أو', excDone: 'تم إرسال العذر',
    absT: 'لم أداوم اليوم', absR: { sick: 'مرض', personal: 'ظرف شخصي', other: 'أخرى' }, report: 'التقرير الطبي', attachRep: 'أرفق التقرير الطبي', repNeed: 'التقرير الطبي مطلوب', repLater: 'أرفقه لاحقاً',
    annualBtn: 'اليوم آخر يوم عمل لي (إجازة سنوية)', annualQ: 'متأكد إن اليوم آخر يوم عمل لك قبل الإجازة السنوية؟', annualSent: 'تم إرسال طلب الإجازة للإدارة', onLeave: 'أنت في إجازة', leaveReq: 'طلب الإجازة قيد المراجعة',
    mediaReq: 'صوّر العطل (صورة أو فيديو) — إلزامي', photo2: 'صورة', video: 'فيديو', recV: 'جاري تصوير الفيديو…', noteOrVoice: 'اكتب السبب أو سجّل صوتك', sickEnds: 'المرض ينهي دوامك الآن',
    month: 'دوامي هذا الشهر', mDays: 'الأيام', mHours: 'الساعات', mOt: 'أوفر تايم', wage: 'أجرتي', daily: 'اليومية', hourly: 'الساعة', otRate: 'ساعة الأوفر تايم', due: 'مستحقك حتى اليوم',
    exP: 'قيد المراجعة', exA: 'احتُسب', exR: 'لم يُحتسب', legend: '✓ كامل · ⚠ ناقص · 🌙 أوفر تايم · ✕ لم يسجل · ☆ جمعة · 🩺 مرضي · 🌴 إجازة',
    docs: 'وثائقي', docUpd: 'تحديث', expIn: 'تنتهي خلال {n} يوم', expd: 'منتهية!', docSaved: 'تم الحفظ', helpBtn: 'إذا ما تعرف اضغط هنا', listen: '🔊 استمع للشرح',
    help: { home: 'لبداية الدوام: اضغط الدائرة الكبيرة، اكتب قراءة العداد، وصوّر وجهك. إذا توقفت عن العمل اضغط «توقفت» واختر السبب. وفي آخر الدوام اضغط «انصراف» وصوّر وجهك. إذا ما داومت اضغط «لم أداوم اليوم».', month: 'هنا تشوف كل أيام الشهر وساعاتك ومستحقك حتى اليوم. العلامة ✓ يوم كامل، و⚠ يوم ناقص، و✕ يوم بدون تسجيل.', inbox: 'هنا رسائل الإدارة. تقدر ترسل رسالة أو تطلب سلفة.', docs: 'هنا تواريخ إقامتك ورخصتك. إذا قربت تنتهي حدّثها وصوّر الوثيقة الجديدة.' },
    tabs: { home: 'الرئيسية', month: 'دوامي', inbox: 'الرسائل', docs: 'وثائقي' }
  },
  en: {
    r: { brk: 'Equipment breakdown', flat: 'Flat tyre', wait: 'Waiting for instructions', rest: 'Break', owner: 'Stopped by project owner', fuel: 'Fuel', sick: 'Sick / hospital', oth: 'Other' },
    gps: 'Getting your location…', noGps: 'Could not get your location. Turn on GPS and allow the app', outside: 'You are far from the site ({d} m). It will be recorded and management alerted', snap: 'Capture', excuse: 'Excuse', rec: 'Start recording', stopRec: 'Stop', voiceOk: 'Recorded ✓', sending: 'Sending…', netErr: 'Connection failed, try again', bad2: 'Wrong or locked code', bound: 'This code is linked to another phone. Ask management for a new code', send: 'Send', none: 'Nothing yet', openStop: 'Stopped since', endStop: 'Back to work', q: 'Waiting to send: {n}', admin: 'Management login',
    termsT: 'Terms and conditions', termsAgree: 'I have read and agree', next: 'Next', save: 'Save',
    terms: ['Monthly salary {sal} SAR. Daily rate {day} SAR, hourly {hr} SAR. Work day is {std} hours after the break.', 'Overtime: each hour after {std} hours is {ot} SAR, if you record it in the app and management approves.', 'Friday: you are paid the daily rate even if you do not work. If you work, each hour is +{ot} SAR.', 'Pay starts from your first actual work day in the project (first check-in), not your arrival day.', 'Monthly salary is fixed at {sal} SAR for a full month, whether the month has 28, 29, 30 or 31 days.', 'If you work less than {std} hours or do not work, you must write or record an excuse. Management decides. A day with no record and no excuse is unpaid.', 'Sickness: record it in the app and attach the medical report.', 'The app takes your photo and location only at start and end of work, as proof of attendance. Your data stays with the company.', 'Your code is personal and linked to your phone. Do not share it.'],
    profT: 'Your details', fName: 'Full name', fId: 'ID / Iqama number', fPhone: 'Mobile number', fNat: 'Nationality', fProf: 'Profession', fIqExp: 'Iqama expiry date', fLicExp: 'Licence expiry date', fIqPh: 'ID / Iqama photo', fLicPh: 'Licence photo', optional: '(optional)', pick: 'Take or choose a photo', req: 'Required', idErr: '10 digits starting with 1 or 2', phoneErr: 'Starts with 05, 10 digits',
    truck: 'Equipment', plate: 'Plate', noTruck: 'No equipment today, contact the supervisor', truckBroken: 'Your equipment is broken, contact the supervisor', meterIn: 'Meter reading now (start)', meterOut: 'Meter reading now (end)', meterErr: 'Lower than the start reading ({m})',
    closed: 'Check-in is closed now', opensAt: 'Check-in time from {a} to {b}', viewOnly: 'You can only view your time, messages and pay',
    notWorked: 'I did not work today', otToggle: 'I am working overtime today', otNow: 'Overtime now: {h} = {sar} SAR', otNote: 'Note from management', otUntil: 'Overtime today until {t}. Do not check out until you leave',
    shortT: 'Your hours today: {h}, less than {std} hours', shortH: 'Write or record your excuse (required)', excPh: 'Write here…', excOr: 'or', excDone: 'Excuse sent',
    absT: 'I did not work today', absR: { sick: 'Sick', personal: 'Personal reason', other: 'Other' }, report: 'Medical report', attachRep: 'Attach medical report', repNeed: 'Medical report required', repLater: 'Attach later',
    annualBtn: 'Today is my last day (annual leave)', annualQ: 'Is today your last work day before annual leave?', annualSent: 'Leave request sent', onLeave: 'You are on leave', leaveReq: 'Leave request under review',
    mediaReq: 'Take a photo or video of the problem (required)', photo2: 'Photo', video: 'Video', recV: 'Recording video…', noteOrVoice: 'Write the reason or record your voice', sickEnds: 'Sickness ends your shift now',
    month: 'My time this month', mDays: 'Days', mHours: 'Hours', mOt: 'Overtime', wage: 'My pay', daily: 'Daily', hourly: 'Hourly', otRate: 'Overtime hour', due: 'Earned so far',
    exP: 'Under review', exA: 'Accepted', exR: 'Not accepted', legend: '✓ full · ⚠ short · 🌙 overtime · ✕ no record · ☆ Friday · 🩺 sick · 🌴 leave',
    docs: 'My documents', docUpd: 'Update', expIn: 'Expires in {n} days', expd: 'Expired!', docSaved: 'Saved', helpBtn: 'Tap here if you need help', listen: '🔊 Listen',
    help: { home: 'To start work: tap the big circle, enter the meter reading and take a selfie. If you stop, tap "Work stopped" and choose the reason. At the end tap "Check out" and take a selfie. If you did not work, tap "I did not work today".', month: 'Here you see every day of the month, your hours and your pay so far. ✓ full day, ⚠ short day, ✕ no record.', inbox: 'Messages from management. You can send a message or request an advance.', docs: 'Your iqama and licence dates. If they are about to expire, update them and take a photo of the new document.' },
    tabs: { home: 'Home', month: 'My time', inbox: 'Messages', docs: 'Documents' }
  },
  ur: {
    r: { brk: 'مشین خراب', flat: 'ٹائر پنکچر', wait: 'ہدایات کا انتظار', rest: 'آرام', owner: 'پروجیکٹ مالک نے روکا', fuel: 'ڈیزل', sick: 'بیماری / ہسپتال', oth: 'دیگر' },
    gps: 'آپ کا مقام معلوم کیا جا رہا ہے…', noGps: 'مقام معلوم نہیں ہو سکا۔ GPS آن کریں اور اجازت دیں', outside: 'آپ سائٹ سے دور ہیں ({d} میٹر)۔ درج ہو جائے گا اور انتظامیہ کو اطلاع ملے گی', snap: 'تصویر لیں', excuse: 'عذر', rec: 'ریکارڈنگ شروع', stopRec: 'روکیں', voiceOk: 'ریکارڈ ہو گیا ✓', sending: 'بھیجا جا رہا ہے…', netErr: 'رابطہ نہیں ہو سکا، دوبارہ کوشش کریں', bad2: 'کوڈ غلط یا بند ہے', bound: 'یہ کوڈ دوسرے فون سے جڑا ہے۔ انتظامیہ سے نیا کوڈ لیں', send: 'بھیجیں', none: 'ابھی کچھ نہیں', openStop: 'کام رکا ہوا ہے از', endStop: 'کام دوبارہ شروع', q: 'بھیجنے کے انتظار میں: {n}', admin: 'انتظامیہ',
    termsT: 'شرائط و ضوابط', termsAgree: 'میں نے شرائط پڑھ لیں اور متفق ہوں', next: 'اگلا', save: 'محفوظ کریں',
    terms: ['ماہانہ تنخواہ {sal} ریال۔ یومیہ {day} ریال، فی گھنٹہ {hr} ریال۔ ڈیوٹی وقفے کے بعد روزانہ {std} گھنٹے۔', 'اوور ٹائم: {std} گھنٹے کے بعد ہر گھنٹہ {ot} ریال، اگر ایپ میں درج کریں اور انتظامیہ منظور کرے۔', 'جمعہ: کام نہ کریں تب بھی یومیہ ملے گی۔ کام کریں تو ہر گھنٹہ {ot} ریال اضافی۔', 'تنخواہ پروجیکٹ میں پہلے حقیقی کام کے دن (پہلی حاضری) سے شروع ہوگی، پہنچنے کے دن سے نہیں۔', 'پورا مہینہ کام کرنے پر تنخواہ {sal} ریال مقرر ہے، مہینہ 28، 29، 30 یا 31 دن کا ہو۔', 'اگر {std} گھنٹے سے کم کام کریں یا غیر حاضر ہوں تو عذر لکھنا یا آواز میں ریکارڈ کرنا لازمی ہے۔ فیصلہ انتظامیہ کرے گی۔ بغیر حاضری اور بغیر عذر کے دن کی اجرت نہیں۔', 'بیماری: ایپ میں درج کریں اور میڈیکل رپورٹ لگائیں۔', 'ایپ صرف ڈیوٹی کے شروع اور آخر میں آپ کی تصویر اور مقام لیتی ہے، حاضری کے ثبوت کے لیے۔ آپ کا ڈیٹا کمپنی کے پاس رہتا ہے۔', 'کوڈ ذاتی ہے اور آپ کے فون سے جڑا ہے۔ کسی کو نہ دیں۔'],
    profT: 'آپ کی معلومات', fName: 'پورا نام', fId: 'شناختی / اقامہ نمبر', fPhone: 'موبائل نمبر', fNat: 'قومیت', fProf: 'پیشہ', fIqExp: 'اقامہ ختم ہونے کی تاریخ', fLicExp: 'لائسنس ختم ہونے کی تاریخ', fIqPh: 'اقامہ کی تصویر', fLicPh: 'لائسنس کی تصویر', optional: '(اختیاری)', pick: 'تصویر لیں یا منتخب کریں', req: 'لازمی', idErr: '10 ہندسے، 1 یا 2 سے شروع', phoneErr: '05 سے شروع، 10 ہندسے',
    truck: 'مشین', plate: 'نمبر پلیٹ', noTruck: 'آج آپ کے پاس مشین نہیں، سپروائزر سے رابطہ کریں', truckBroken: 'آپ کی مشین خراب ہے، سپروائزر سے رابطہ کریں', meterIn: 'میٹر ریڈنگ (شروع)', meterOut: 'میٹر ریڈنگ (آخر)', meterErr: 'شروع کی ریڈنگ ({m}) سے کم ہے',
    closed: 'حاضری ابھی بند ہے', opensAt: 'حاضری کا وقت {a} سے {b} تک', viewOnly: 'آپ صرف اپنی حاضری، پیغامات اور تنخواہ دیکھ سکتے ہیں',
    notWorked: 'آج کام نہیں کیا', otToggle: 'آج اوور ٹائم کر رہا ہوں', otNow: 'اوور ٹائم: {h} = {sar} ریال', otNote: 'انتظامیہ کی اطلاع', otUntil: 'آج اوور ٹائم {t} بجے تک ہے۔ نکلنے سے پہلے چھٹی درج نہ کریں',
    shortT: 'آج آپ کے گھنٹے {h}، {std} گھنٹے سے کم', shortH: 'اپنا عذر لکھیں یا آواز میں ریکارڈ کریں (لازمی)', excPh: 'یہاں لکھیں…', excOr: 'یا', excDone: 'عذر بھیج دیا گیا',
    absT: 'آج کام نہیں کیا', absR: { sick: 'بیماری', personal: 'ذاتی وجہ', other: 'دیگر' }, report: 'میڈیکل رپورٹ', attachRep: 'میڈیکل رپورٹ لگائیں', repNeed: 'میڈیکل رپورٹ درکار ہے', repLater: 'بعد میں لگاؤں گا',
    annualBtn: 'آج میرا آخری دن ہے (سالانہ چھٹی)', annualQ: 'کیا آج سالانہ چھٹی سے پہلے آپ کا آخری دن ہے؟', annualSent: 'چھٹی کی درخواست بھیج دی گئی', onLeave: 'آپ چھٹی پر ہیں', leaveReq: 'چھٹی کی درخواست زیر غور',
    mediaReq: 'خرابی کی تصویر یا ویڈیو لیں (لازمی)', photo2: 'تصویر', video: 'ویڈیو', recV: 'ویڈیو بن رہی ہے…', noteOrVoice: 'وجہ لکھیں یا آواز ریکارڈ کریں', sickEnds: 'بیماری سے آپ کی ڈیوٹی ابھی ختم',
    month: 'اس مہینے کی حاضری', mDays: 'دن', mHours: 'گھنٹے', mOt: 'اوور ٹائم', wage: 'میری اجرت', daily: 'یومیہ', hourly: 'فی گھنٹہ', otRate: 'اوور ٹائم گھنٹہ', due: 'اب تک کی کمائی',
    exP: 'زیر غور', exA: 'منظور', exR: 'نامنظور', legend: '✓ مکمل · ⚠ کم · 🌙 اوور ٹائم · ✕ درج نہیں · ☆ جمعہ · 🩺 بیمار · 🌴 چھٹی',
    docs: 'میرے کاغذات', docUpd: 'تازہ کریں', expIn: '{n} دن میں ختم', expd: 'ختم ہو چکا!', docSaved: 'محفوظ ہو گیا', helpBtn: 'مدد کے لیے یہاں دبائیں', listen: '🔊 سنیں',
    help: { home: 'ڈیوٹی شروع کرنے کے لیے بڑا دائرہ دبائیں، میٹر ریڈنگ لکھیں اور اپنی تصویر لیں۔ کام رکے تو «کام رک گیا» دبائیں اور وجہ چنیں۔ آخر میں «چھٹی» دبائیں اور تصویر لیں۔ کام نہ کیا ہو تو «آج کام نہیں کیا» دبائیں۔', month: 'یہاں مہینے کے سب دن، گھنٹے اور اب تک کی کمائی ہے۔ ✓ مکمل دن، ⚠ کم دن، ✕ درج نہیں۔', inbox: 'انتظامیہ کے پیغامات۔ آپ پیغام بھیج سکتے ہیں یا ایڈوانس مانگ سکتے ہیں۔', docs: 'اقامہ اور لائسنس کی تاریخیں۔ ختم ہونے سے پہلے نئی تصویر کے ساتھ تازہ کریں۔' },
    tabs: { home: 'ہوم', month: 'حاضری', inbox: 'پیغامات', docs: 'کاغذات' }
  }
};
for (const k in X) { const r = Object.assign({}, L[k].r, X[k].r); Object.assign(L[k], X[k]); L[k].r = r; }
const t = () => L[S.lang] || L.ar;
function speak(text, lg) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = { ar: 'ar-SA', en: 'en-US', ur: 'ur-PK', ps: 'ps-AF' }[lg || S.lang]; u.rate = .9; speechSynthesis.speak(u); } catch (e) { }
}

/* ---------- قائمة الانتظار (IndexedDB) — تتحمل الصور والفيديو بدون نت ---------- */
const IDB = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open('tahdeer', 1); r.onupgradeneeded = () => r.result.createObjectStore('q', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const x = db.transaction('q', mode), s = x.objectStore('q'), out = fn(s); x.oncomplete = () => res(out && out.result); x.onerror = () => rej(x.error); }); },
  all() { return this.tx('readonly', s => s.getAll()); },
  put(v) { return this.tx('readwrite', s => s.put(v)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); },
  clear() { return this.tx('readwrite', s => s.clear()); }
};
let QCACHE = [];
async function qLoad() { try { const me = S.me?.code; QCACHE = ((await IDB.all()) || []).filter(o => !o.code || !me || o.code === me); QCACHE.sort((a, b) => a.id < b.id ? -1 : 1); } catch (e) { QCACHE = []; } return QCACHE; }
async function enqueue(op) {
  op.id = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  op.ym = op.ym || rYM(); op.code = op.code || S.me?.code || null;
  await IDB.put(op); QCACHE.push(op);
  flush();
}
let flushing = false, onFlushed = null;
const Q_KEEP = new Set(['in', 'out', 'stop', 'stopEnd', 'excuse', 'ot']);
const Q_NAME = { in: 'تسجيل بداية الدوام', out: 'تسجيل نهاية الدوام', stop: 'تسجيل التوقف', stopEnd: 'إنهاء التوقف', excuse: 'العذر', ot: 'الأوفر تايم' };
const isAuthErr = e => /jwt|token|not authenticated|401/i.test(errMsg(e));
async function flush() {
  if (flushing || !navigator.onLine || S.kind !== 'worker' || !S.me) return;
  flushing = true; let changed = false, lastErr = null;
  try {
    for (const op of await qLoad()) {
      try { await runOp(op); await IDB.del(op.id); changed = true; }
      catch (e) {
        lastErr = e; if (isNetErr(e)) break;
        if (isAuthErr(e)) { try { await sb.auth.refreshSession(); } catch (_) { } break; }
        op.tries = (op.tries || 0) + 1; op.err = errMsg(e); op.errAt = new Date().toISOString();
        if (op.tries === 1) toast(errMsg(e), true);
        // الدوام والتوقفات والأعذار ما تنحذف أبداً من الجوال: تبقى وتنعاد لين توصل، وتُبلّغ الإدارة
        if (!Q_KEEP.has(op.t) && op.tries > 3) { await IDB.del(op.id); }
        else {
          if (Q_KEEP.has(op.t) && op.tries >= 2 && !op.reported) {
            try { const r = await sb.from('messages').insert({ code: S.me.code, body: `⚠ ${Q_NAME[op.t] || op.t} ما وصل للنظام (${op.day || ''} ${new Date(op.at || Date.now()).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })}): ${op.err}` }); if (!r.error) op.reported = 1; } catch (_) { }
          }
          await IDB.put(op);
        }
        break;
      }
    }
  } finally { flushing = false; await qLoad(); }
  if (changed && onFlushed) onFlushed();
}
async function up(path, dataUrl) {
  const blob = dataURLtoBlob(dataUrl);
  const { error } = await sb.storage.from('media').upload(path, blob, { contentType: blob.type, upsert: false });
  if (error && !/exists|Duplicate/i.test(errMsg(error))) throw error;
  return path;
}
const extOf = u => { const m = (u.match(/^data:([^;]+)/) || [])[1] || ''; return m.includes('jpeg') ? 'jpg' : m.includes('png') ? 'png' : m.includes('pdf') ? 'pdf' : m.includes('mp4') ? (m.startsWith('video') ? 'mp4' : 'm4a') : m.includes('quicktime') ? 'mov' : m.includes('ogg') ? 'ogg' : m.includes('mpeg') ? 'mp3' : 'webm'; };
async function runOp(op) {
  const c = S.me.code, base = op.t.startsWith('job') ? `${c}/jobs/${op.id}` : `${c}/${op.ym}/${op.id}`, f = {};
  for (const k in op.files || {}) if (op.files[k]) f[k] = await up(`${base}-${k}.${extOf(op.files[k])}`, op.files[k]);
  let r;
  const T = sb.from.bind(sb);
  switch (op.t) {
    case 'in': r = await T('attendance').insert({ code: c, day: op.day, in_at: op.at, in_photo: f.photo, in_lat: op.lat, in_lng: op.lng, meter_in: op.meter, checklist: op.checklist || null }); if (r.error?.code === '23505') r.error = null; break;
    case 'out': r = await T('attendance').update({ out_at: op.at, out_photo: f.photo || null, out_lat: op.lat, out_lng: op.lng, meter_out: op.meter ?? null, out_reason: op.reason || null }).eq('code', c).eq('day', op.day); break;
    case 'ot': r = await T('attendance').update({ ot_claim: op.v }).eq('code', c).eq('day', op.day); break;
    case 'stop': r = await T('stops').insert({ code: c, day: op.day, reason: op.reason, note: op.note || null, started_at: op.at, voice_path: f.voice || null, media_path: f.media || null }); break;
    case 'stopEnd': { let q = T('stops').update({ ended_at: op.at }).eq('code', c).is('ended_at', null); r = op.sid ? await q.eq('id', op.sid) : await q.eq('started_at', op.start); break; }
    case 'excuse': {
      const row = { code: c, day: op.day, kind: op.kind, text: op.text || null, voice_path: f.voice || null, report_path: f.report || null };
      r = await T('excuses').insert(row);
      if (r.error?.code === '23505') r = await T('excuses').update({ text: row.text, voice_path: row.voice_path, ...(row.report_path ? { report_path: row.report_path } : {}) }).eq('code', c).eq('day', op.day);
      break;
    }
    case 'report': r = await T('excuses').update({ report_path: f.report }).eq('id', op.eid); break;
    case 'msg': r = await T('messages').insert({ code: c, body: op.text || null, voice_path: f.voice || null }); break;
    case 'adv': r = await T('advances').insert({ code: c, amount: op.amount, month: op.ym }); break;
    case 'annual': r = await T('leaves').insert({ code: c, kind: 'annual', from_day: addDays(rDate(), 1) }); break;
    case 'doc': r = await T('documents').insert({ code: c, kind: op.kind, path: f.doc || null, expiry: op.expiry || null }); break;
    default: r = await runOp2(op, f, c);
  }
  if (r && r.error) throw r.error;
}
window.addEventListener('online', flush);
setInterval(flush, 30000);

/* ---------- الموقع ---------- */
function getLoc() {
  return new Promise(res => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), () => res(null), { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  });
}

/* ---------- نوافذ منبثقة ---------- */
function sheet(html, dir) {
  const el = document.createElement('div'); el.className = 'ov'; el.innerHTML = `<div class="sheet" dir="${dir || document.documentElement.dir}">${html}</div>`;
  document.body.append(el); requestAnimationFrame(() => el.classList.add('in'));
  el.close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 250); };
  el.q = s => el.querySelector(s);
  return el;
}
function confirmSheet(msg, okLabel, cancelLabel) {
  return new Promise(res => {
    const el = sheet(`<p class="big2">${esc(msg)}</p><div class="row2"><button class="ghost" id="n">${esc(cancelLabel || L[S.lang].cancel)}</button><button class="btn" id="y">${esc(okLabel || L[S.lang].confirm)}</button></div>`);
    el.q('#n').onclick = () => { el.close(); res(false); }; el.q('#y').onclick = () => { el.close(); res(true); };
  });
}

/* الكاميرا: selfie (أمامية) | photo (خلفية) | video (خلفية) — تصوير مباشر فقط */
function capture(mode = 'selfie') {
  return new Promise(async res => {
    const T = t(), vid = mode === 'video', facing = mode === 'selfie' ? 'user' : 'environment';
    const el = sheet(`<h3>${esc(mode === 'selfie' ? T.camT : vid ? T.video : T.photo2)}</h3><p class="mut sm">${esc(T.camHint)}</p>
      <div class="cam ${mode === 'selfie' ? 'mirror' : ''}"><video playsinline autoplay muted></video><canvas hidden></canvas><img hidden alt=""><video class="pv" hidden playsinline controls></video><b class="rect" hidden>● REC <span></span></b></div>
      <p class="err" hidden></p>
      <div class="row2"><button class="ghost" id="cx">${esc(T.cancel)}</button><button class="btn" id="cs">${esc(vid ? T.rec : T.snap)}</button></div>
      <input type="file" accept="${vid ? 'video/*' : 'image/*'}" capture="${facing}" hidden id="cf">`, t().dir);
    const video = el.q('video'), canvas = el.q('canvas'), img = el.q('img'), pv = el.q('.pv'), err = el.q('.err'), btn = el.q('#cs'), rect = el.q('.rect');
    let stream = null, shot = null, rec = null, chunks = [], timer;
    const stop = () => stream && stream.getTracks().forEach(x => x.stop());
    const done = v => { stop(); clearInterval(timer); el.close(); res(v); };
    el.q('#cx').onclick = () => { if (rec && rec.state === 'recording') { rec.onstop = null; rec.stop(); } done(null); };
    const fromImage = src => { const w = Math.min(mode === 'selfie' ? 480 : 1000, src.width || 1000), h = Math.round(w * src.height / src.width) || 640; canvas.width = w; canvas.height = h; canvas.getContext('2d').drawImage(src, 0, 0, w, h); return canvas.toDataURL('image/jpeg', 0.72); };
    const confirmMode = () => { btn.textContent = T.confirm; btn.onclick = () => done(shot); const rt = document.createElement('button'); rt.className = 'ghost'; rt.textContent = T.retake; rt.onclick = () => { stop(); el.close(); capture(mode).then(res); }; el.q('#cx').replaceWith(rt); };
    const fallback = () => {
      video.hidden = true; const f = el.q('#cf'); btn.textContent = T.openCam; btn.onclick = () => f.click();
      f.onchange = async () => {
        const file = f.files[0]; if (!file) return;
        if (Date.now() - file.lastModified > 3 * 6e4) { err.textContent = T.oldPhoto; err.hidden = false; f.value = ''; return; }
        err.hidden = true;
        if (vid) { if (file.size > 24e6) { err.textContent = 'max 24MB'; err.hidden = false; return; } shot = await blobToDataURL(file); pv.src = URL.createObjectURL(file); pv.hidden = false; confirmMode(); }
        else { const im = new Image(); im.onload = () => { shot = fromImage(im); img.src = shot; img.hidden = false; confirmMode(); }; im.src = URL.createObjectURL(file); }
      };
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: vid ? 640 : 1280 } }, audio: vid });
      video.srcObject = stream;
      if (!vid) btn.onclick = () => {
        if (!video.videoWidth) return;
        const w = Math.min(mode === 'selfie' ? 480 : 1000, video.videoWidth), h = Math.round(w * video.videoHeight / video.videoWidth);
        canvas.width = w; canvas.height = h; canvas.getContext('2d').drawImage(video, 0, 0, w, h); shot = canvas.toDataURL('image/jpeg', 0.72);
        stop(); img.src = shot; img.hidden = false; video.hidden = true; confirmMode();
      };
      else btn.onclick = () => {
        if (rec && rec.state === 'recording') return rec.stop();
        const mt = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
        rec = new MediaRecorder(stream, { mimeType: mt || undefined, videoBitsPerSecond: 700000 }); chunks = [];
        rec.ondataavailable = e => chunks.push(e.data);
        rec.onstop = async () => { clearInterval(timer); rect.hidden = true; const b = new Blob(chunks, { type: (rec.mimeType || 'video/webm').split(';')[0] }); shot = await blobToDataURL(b); stop(); video.hidden = true; pv.src = URL.createObjectURL(b); pv.hidden = false; confirmMode(); };
        rec.start(500); const t0 = Date.now(); rect.hidden = false; btn.textContent = L[S.lang].stopRec || '■';
        timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); rect.querySelector('span').textContent = '0:' + pad(s); if (s >= 20) rec.stop(); }, 300);
      };
    } catch (e) { fallback(); }
  });
}
/* اختيار صورة من الكاميرا أو المعرض (للوثائق والتقارير) */
function pickImage() {
  return new Promise(res => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*,application/pdf';
    f.onchange = async () => {
      const file = f.files[0]; if (!file) return res(null);
      if (file.type === 'application/pdf') return res(file.size > 8e6 ? null : await blobToDataURL(file));
      const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), w = Math.min(1400, im.width), h = Math.round(w * im.height / im.width); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); res(c.toDataURL('image/jpeg', 0.75)); };
      im.onerror = () => res(null); im.src = URL.createObjectURL(file);
    };
    f.click();
  });
}
/* مسجل صوت داخل أي نافذة: يرجّع عنصر HTML ودالة القيمة */
function voiceBox(onChange) {
  const T = t(), id = 'v' + Math.random().toString(36).slice(2, 7);
  const html = `<div class="recbox" id="${id}"><button type="button" class="recb">${ICON.mic}</button><span class="rs">${esc(T.tapRec)}</span><audio controls hidden></audio><input type="file" accept="audio/*" capture hidden></div>`;
  const bind = root => {
    const box = root.querySelector('#' + id), rb = box.querySelector('.recb'), rs = box.querySelector('.rs'), ra = box.querySelector('audio'), fi = box.querySelector('input');
    let rec = null, chunks = [], timer;
    const setVoice = async blob => { const v = await blobToDataURL(blob); ra.src = URL.createObjectURL(blob); ra.hidden = false; rs.textContent = T.voiceOk; rb.classList.remove('on'); onChange(v); };
    rb.onclick = async () => {
      if (rec && rec.state === 'recording') return rec.stop();
      if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return fi.click();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        rec = new MediaRecorder(stream); chunks = [];
        rec.ondataavailable = e => chunks.push(e.data);
        rec.onstop = () => { stream.getTracks().forEach(x => x.stop()); clearInterval(timer); setVoice(new Blob(chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] })); };
        rec.start(); const t0 = Date.now(); rb.classList.add('on');
        timer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); rs.textContent = T.recording + ' 0:' + pad(s); if (s >= 90) rec.stop(); }, 400);
      } catch (e) { fi.click(); }
    };
    fi.onchange = () => { const f = fi.files[0]; if (!f) return; if (Date.now() - f.lastModified > 3 * 6e4) { rs.textContent = T.oldVoice; return; } if (f.size > 8e6) { rs.textContent = 'max 8MB'; return; } setVoice(f); };
  };
  return { html, bind };
}

/* ---------- روابط الملفات الخاصة ---------- */
const urlCache = {};
async function signMedia(root) {
  const els = [...root.querySelectorAll('[data-path]')];
  const need = [...new Set(els.map(e => e.dataset.path).filter(p => p && !urlCache[p]))], missing = new Set();
  for (let i = 0; i < need.length; i += 100) {
    const { data } = await sb.storage.from('media').createSignedUrls(need.slice(i, i + 100), 3600);
    (data || []).forEach(d => { if (d.signedUrl) urlCache[d.path] = d.signedUrl; else if (d.error && d.path) missing.add(d.path); });
  }
    els.forEach(e => {
    const u = urlCache[e.dataset.path];
    if (!u) { if (missing.has(e.dataset.path)) { const g = document.createElement('span'); g.className = (e.className || '') + ' gone'; g.textContent = '🗄 مؤرشفة'; e.replaceWith(g); } return; }
    if (e.tagName === 'A') e.href = u; else e.src = u;
  });
}
const isVideo = p => /\.(webm|mp4|mov|3gp)$/i.test(p || '') && !/voice/.test(p || '');
const isPdf = p => /\.pdf$/i.test(p || '');
function mediaTag(p, cls = 'th') {
  if (!p) return `<span class="${cls} empty"></span>`;
  if (isPdf(p)) return `<a class="${cls} pdf" data-path="${esc(p)}" target="_blank">PDF</a>`;
  if (isVideo(p)) return `<video class="${cls}" data-path="${esc(p)}" controls preload="metadata" playsinline></video>`;
  return `<img class="${cls}" data-path="${esc(p)}" data-zoom alt="" loading="lazy">`;
}

/* =====================================================================
   محرك الحساب — مشترك بين العامل والإدارة
   ===================================================================== */
// شفت العامل: من شفت المشروع أو الافتراضي
function shiftOf(c, shifts) {
  // الشفت المحدد للعامل، وإذا ما له شفت: شفت مشروعه (نفس النوع) — وإلا الافتراضي من الإعدادات
  const s = st(), kd = c.shift === 'night' ? 'night' : 'day', L = shifts || [];
  const sh = L.find(x => x.id === c.shift_id) || (c.project_id ? L.filter(x => x.project_id === c.project_id && x.active && x.kind === kd).sort((a, b) => a.id - b.id)[0] : null);
  if (sh) return { kind: sh.kind, name: sh.name, start: t5(sh.start_t), end: t5(sh.end_t), last_in: t5(sh.last_in), bf: t5(sh.break_from), bt: t5(sh.break_to) };
  const n = c.shift === 'night';
  return { kind: n ? 'night' : 'day', name: n ? 'ليلي' : 'نهاري', start: t5(n ? s.night_start : s.day_start), end: t5(n ? s.night_end : s.day_end), last_in: t5(n ? s.last_in_night : s.last_in_day), bf: n ? '' : t5(s.break_from), bt: n ? '' : t5(s.break_to) };
}
function shiftEnd(ds, sh) { const s = at(ds, sh.start); let e = at(ds, sh.end); if (e <= s) e = at(addDays(ds, 1), sh.end); return e; }
// نافذة التسجيل: من قبل البداية بساعتين إلى آخر وقت للتسجيل
function inWindow(sh, now = new Date()) {
  const lt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
  const mins = x => { const [h, m] = x.split(':').map(Number); return h * 60 + m; };
  const n = mins(lt), op = (mins(sh.start) - 120 + 1440) % 1440, cl = mins(sh.last_in);
  return op <= cl ? n >= op && n <= cl : n >= op || n <= cl;
}
const openAt = sh => { const [h, m] = sh.start.split(':').map(Number); const x = (h * 60 + m - 120 + 1440) % 1440; return pad(Math.floor(x / 60)) + ':' + pad(x % 60); };
// صافي الساعات بعد خصم الاستراحة وتوقفات «استراحة»
function netMs(a, sh, stops, now = new Date()) {
  if (!a || !a.in_at) return 0;
  const i = new Date(a.in_at), live = !a.out_at && a.day >= addDays(rDate(), -1);
  const e = a.out_at ? new Date(a.out_at) : live ? now : null;
  if (!e) return 0;
  let ms = e - i;
  if (sh.bf && sh.bt) ms -= overlap(i, e, at(a.day, sh.bf), at(a.day, sh.bt));
  (stops || []).filter(s => s.reason === 'rest' && s.day === a.day).forEach(s => ms -= overlap(i, e, new Date(s.started_at), s.ended_at ? new Date(s.ended_at) : e));
  return Math.max(0, ms);
}
const leaveOn = (leaves, ds) => (leaves || []).find(l => l.status === 'approved' && l.from_day <= ds && (!l.to_day || l.to_day >= ds) || l.status === 'ended' && l.from_day <= ds && l.to_day && l.to_day >= ds);
const otWindowFor = (wins, pid, ds) => (wins || []).find(w => w.project_id === pid && w.from_day <= ds && w.to_day >= ds);
function excAmount(e, daily, reg, hourly) {
  if (!e) return null;
  return { full: daily, p75: r2(daily * .75), half: r2(daily / 2), custom: +e.amount || 0, reject: e.kind === 'short' ? r2(reg * hourly) : 0 }[e.decision] ?? null;
}
/* حساب شهر لعامل. ctx: {att, stops, excuses, leaves, items, advs, shifts, wins, slip} */
function payCalc(c, ym, ctx) {
  const s = st(), sal = +(c.salary || s.salary), daily = r2(sal / 30), hourly = daily / s.std_hours, fri = +s.friday_pay, otr = +s.ot_rate, std = +s.std_hours * H;
  const nd = daysIn(ym), today = rDate(), sh = shiftOf(c, ctx.shifts);
  const start = c.start_date, stop = c.stop_date;
  const mine = arr => (arr || []).filter(x => x.code === undefined || x.code === c.code);
  const att = mine(ctx.att), stops = mine(ctx.stops), excs = mine(ctx.excuses), leaves = mine(ctx.leaves);
  const days = []; let susp = 0, base = 0, otAmt = 0, ms = 0, otMs = 0, full = 0, short = 0, none = 0, abs = 0, lvDays = 0, unpaid = 0, pend = 0, frWork = 0, late = 0, forgot = 0;
  for (let i = 1; i <= nd; i++) {
    const ds = `${ym}-${pad(i)}`, a = att.find(x => x.day === ds), e = excs.find(x => x.day === ds), lv = leaveOn(leaves, ds), F = isFri(ds);
    const d = { ds, a, e, lv, fri: F, kind: 'na', icon: '', h: 0, ot: 0, amt: 0, otAmt: 0, note: '' };
    days.push(d);
    if (!start || ds < start || ds > today || (stop && ds > stop)) { if (a) { d.kind = 'pre'; } continue; }
    const m = netMs(a, sh, stops); d.h = m;
    if (a && a.in_at) {
      const lateMin = (new Date(a.in_at) - at(ds, sh.start)) / 6e4; if (lateMin > s.late_grace) { late++; d.late = Math.round(lateMin); }
      if (!a.out_at && ds < addDays(today, -1)) { forgot++; d.forgot = true; }
    }
    const sp = (ctx.warns || []).find(w => (w.status || 'active') === 'active' && w.suspend_from && ds >= w.suspend_from && ds <= w.suspend_to && (w.code === undefined || w.code === c.code));
    if (sp && !(a && a.in_at)) { d.kind = 'susp'; d.icon = '⛔'; d.amt = 0; susp++; continue; }
    if (lv && !(a && a.in_at)) {
      d.kind = 'leave'; d.icon = '🌴'; lvDays++;
      if (lv.kind === 'unpaid') { unpaid++; d.amt = 0; } else d.amt = daily;
    } else if (F) {
      d.kind = 'fri'; d.icon = '☆'; d.amt = fri;
      if (m > 0) { d.ot = m; d.otAmt = r2(hNum(m) * otr); frWork++; d.icon = '☆🌙'; }
    } else if (a && a.status === 'leave') { d.kind = 'leave'; d.icon = '🌴'; d.amt = daily; lvDays++; }
    else if (a && a.status === 'absent') { d.kind = 'abs'; d.icon = '✕'; abs++; const x = excAmount(e, daily, 0, hourly); d.amt = x ?? 0; }
    else if (a && a.in_at) {
      const reg = Math.min(m, std), extra = Math.max(0, m - std);
      if (m >= std - 5 * 6e4) { d.kind = 'full'; d.icon = '✓'; d.amt = daily; full++; }
      else if (!a.out_at && ds >= addDays(today, -1)) { d.kind = 'live'; d.icon = '⏳'; d.amt = r2(hNum(reg) * hourly); }
      else {
        d.kind = 'short'; d.icon = d.forgot ? '⏳' : '⚠'; short++;
        const x = excAmount(e, daily, hNum(reg), hourly); d.amt = x ?? r2(hNum(reg) * hourly);
        if (!e || e.decision === 'pending') pend++;
      }
      const win = otWindowFor(ctx.wins, a.project_id, ds);
      if (extra > 0 && a.ot_claim && a.ot_status !== 'rejected') { d.ot = extra; d.otAmt = r2(hNum(extra) * otr); d.icon += '🌙'; d.otOk = a.ot_status === 'approved' || !!win; }
      else if (extra > 30 * 6e4) d.otUnclaimed = extra;
    } else {
      if (e) { d.kind = e.kind === 'sick' ? 'sick' : 'abs'; d.icon = e.kind === 'sick' ? '🩺' : '✕'; const x = excAmount(e, daily, 0, hourly); d.amt = x ?? 0; if (e.decision === 'pending') pend++; }
      else if (ds === today) { d.kind = 'today'; continue; }
      else { d.kind = 'none'; d.icon = '✕'; d.amt = 0; none++; }
      abs++;
    }
    base += d.amt; otAmt += d.otAmt; ms += m; otMs += d.ot;
  }
  const first = `${ym}-01`, last = `${ym}-${pad(nd)}`, done = last < today;
  const fullMonth = !!start && start <= first && (!stop || stop >= last) && done && unpaid === 0 && susp === 0;
  const settle = fullMonth ? r2(sal - nd * daily) : 0;
  const items = mine(ctx.items).filter(x => x.month === ym);
  const advs = mine(ctx.advs).filter(x => x.month === ym && x.status === 'approved');
  const bonus = items.filter(x => x.kind === 'bonus').reduce((n, x) => n + +x.amount, 0);
  const ded = items.filter(x => x.kind === 'deduction').reduce((n, x) => n + +x.amount, 0);
  const adv = items.filter(x => x.kind === 'advance').reduce((n, x) => n + +x.amount, 0) + advs.reduce((n, x) => n + +x.amount, 0);
  const system = r2(base + otAmt + settle + bonus - ded - adv);
  const slip = ctx.slip;
  const final = slip && slip.final_amount != null ? +slip.final_amount : system;
  // التقييم: المطلوب 260 ساعة بنسبة أيام العامل، بدون أيام الإجازة
  const effStart = start && start > first ? start : first, effEnd = done ? (stop && stop < last ? stop : last) : (stop && stop < today ? stop : today);
  const spanDays = start && effStart <= effEnd ? Math.round((at(effEnd, '12:00') - at(effStart, '12:00')) / 864e5) + 1 : 0;
  const req = Math.max(0, (spanDays - lvDays) / nd * 26 * +s.std_hours);
  const pct = req ? Math.min(150, hNum(ms) / req * 100) : 0;
  const grade = !req ? '—' : pct >= 95 ? 'ممتاز' : pct >= 85 ? 'جيد جداً' : pct >= 70 ? 'جيد' : pct >= 50 ? 'مقبول' : 'ضعيف';
  return { days, daily, hourly, fri, otr, base: r2(base), otAmt: r2(otAmt), otH: hNum(otMs), ms, settle, bonus, ded, adv, system, final, done, fullMonth, full, short, none, abs, lvDays, pend, frWork, late, forgot, req, pct: Math.round(pct), grade, present: full + short + frWork, susp, sh };
}

/* ---------- أيقونات ---------- */
const ICON = {
  logo: '<svg viewBox="0 0 48 48" class="lg-ic"><rect width="48" height="48" rx="14" fill="#0f766e"/><path d="M14 25l7 7 13-15" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3m-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zm-2 8h14v10H5z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 1-2"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m7 1.5V9h5.5zM8 13v2h8v-2zm0 4v2h5v-2z"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 5h11v9h1.5l2-4H21v6h-1a2.5 2.5 0 0 1-5 0H9a2.5 2.5 0 0 1-5 0H3zm3.5 10a1 1 0 1 0 0 2 1 1 0 0 0 0-2m11 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2"/></svg>'
};
