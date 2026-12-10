-- =====================================================================
-- البداية من جديد: حذف كل العمال المسجلين وبيانات التجربة
-- ⚠ لا يمكن التراجع عنه. شغّله مرة واحدة فقط قبل إرسال الرابط للعمال.
-- يبقى كما هو: الإعدادات، المشاريع، الشفتات، المعدات وجداول صيانتها، فريق الإدارة.
-- =====================================================================

-- حسابات دخول العمال
delete from auth.users
 where lower(email) like '%@' || (select worker_domain from public.settings where id = 1);

-- العمال وكل ما يخصهم (الحضور، التوقفات، الأعذار، الإجازات، السلف، التماشيط، الرسائل،
-- الوثائق، البنوك، طلبات البنشري، العهد، الديزل، الإنذارات، المخالفات، الحوادث)
truncate table public.codes, public.code_log, public.attendance, public.stops, public.messages,
  public.advances, public.worker_bank, public.excuses, public.leaves, public.payslips,
  public.payslip_items, public.documents, public.jobs, public.custody, public.fuel,
  public.warnings, public.violations, public.accidents restart identity cascade;
truncate table public._unassigned;
-- سجل التعديلات أيام التجربة
truncate table public.audit restart identity;

-- 60 كود جديد جاهز للعمال
do $$
declare n int := 0; c text;
begin
  while (select count(*) from public.codes) < 60 loop
    c := lpad((floor(random() * 90000000) + 10000000)::bigint::text, 8, '0');
    insert into public.codes(code, login) values (c, c) on conflict do nothing;
    n := n + 1;
    exit when n > 1000;
  end loop;
end $$;

select 'تم مسح العمال والبدء من جديد ✅ — أكواد جاهزة: ' || count(*) as result from public.codes;
