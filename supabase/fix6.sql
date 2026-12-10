-- =====================================================================
-- التحديث السادس: الجزاءات الرسمية (إنذار + إيقاف عن العمل + حسم) وخطاب رسمي
-- آمن للتشغيل أكثر من مرة
-- =====================================================================

-- بيانات ترويسة الخطاب
alter table public.settings add column if not exists cr_no      text;   -- السجل التجاري
alter table public.settings add column if not exists address    text;   -- العنوان
alter table public.settings add column if not exists signer     text;   -- اسم المفوض بالتوقيع
alter table public.settings add column if not exists signer_job text;   -- صفته

-- حقول الجزاء الرسمي
alter table public.warnings drop constraint if exists warnings_level_check;
alter table public.warnings add constraint warnings_level_check
  check (level in ('verbal','notice','first','second','final'));
alter table public.warnings add column if not exists ref_no        text;
alter table public.warnings add column if not exists kind          text;          -- نوع المخالفة
alter table public.warnings add column if not exists occurred_on   date;          -- تاريخ المخالفة
alter table public.warnings add column if not exists details       text;          -- تفاصيل المخالفة
alter table public.warnings add column if not exists investigation text;          -- أقوال العامل في التحقيق
alter table public.warnings add column if not exists no_statement  boolean not null default false; -- رفض الإدلاء بأقواله
alter table public.warnings add column if not exists deduct_days   numeric;       -- حسم أيام من الأجر
alter table public.warnings add column if not exists suspend_from  date;          -- إيقاف عن العمل من
alter table public.warnings add column if not exists suspend_to    date;          -- إلى
alter table public.warnings add column if not exists issued_by     uuid;
alter table public.warnings add column if not exists issued_name   text;
alter table public.warnings add column if not exists status        text not null default 'active';
alter table public.warnings add column if not exists cancel_note   text;
alter table public.warnings drop constraint if exists warnings_status_check;
alter table public.warnings add constraint warnings_status_check check (status in ('active','cancelled'));
alter table public.warnings drop constraint if exists warnings_susp_check;
alter table public.warnings add constraint warnings_susp_check
  check ((suspend_from is null and suspend_to is null) or (suspend_from is not null and suspend_to is not null and suspend_to >= suspend_from));

create or replace function public.warn_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; used int;
begin
  if not can_money() then
    new.amount := case when tg_op = 'UPDATE' then old.amount else null end;
    new.deduct_days := case when tg_op = 'UPDATE' then old.deduct_days else null end;
  end if;
  if tg_op = 'INSERT' then
    new.issued_by := auth.uid();
    new.issued_name := (select coalesce(name, email) from staff where id = auth.uid());
    new.status := 'active';
    if new.ref_no is null then
      select count(*) + 1 into n from warnings where extract(year from day) = extract(year from new.day);
      new.ref_no := extract(year from new.day)::int || '/' || lpad(n::text, 3, '0');
    end if;
  end if;
  -- نظام العمل: الإيقاف مع الحرمان من الأجر لا يزيد على 5 أيام في الشهر، وكذلك الحسم
  if new.status = 'active' and new.suspend_from is not null then
    if new.suspend_to - new.suspend_from + 1 > 5 then raise exception 'الإيقاف عن العمل لا يزيد على 5 أيام في الشهر (نظام العمل)'; end if;
    select coalesce(sum(suspend_to - suspend_from + 1), 0) into used from warnings
      where code = new.code and status = 'active' and suspend_from is not null and id is distinct from new.id
        and date_trunc('month', suspend_from) = date_trunc('month', new.suspend_from);
    if used + (new.suspend_to - new.suspend_from + 1) > 5 then
      raise exception 'العامل موقوف % أيام هذا الشهر، والحد الأعلى 5 أيام (نظام العمل)', used;
    end if;
  end if;
  if new.status = 'active' and coalesce(new.deduct_days, 0) > 5 then
    raise exception 'الحسم لا يزيد على أجر 5 أيام في الشهر (نظام العمل)';
  end if;
  if new.status = 'active' and (new.suspend_from is not null or coalesce(new.deduct_days, 0) > 0 or coalesce(new.amount, 0) > 0)
     and coalesce(trim(new.investigation), '') = '' and not new.no_statement then
    raise exception 'لازم تكتب أقوال العامل (التحقيق) قبل الإيقاف أو الحسم، أو تختار «رفض الإدلاء بأقواله»';
  end if;
  return new;
end $$;
drop trigger if exists warn_guard on public.warnings;
create trigger warn_guard before insert or update on public.warnings for each row execute function public.warn_guard();

-- منع تسجيل الحضور أثناء الإيقاف
create or replace function public.att_suspend() returns trigger
language plpgsql security definer set search_path = public as $$
declare w record;
begin
  if is_staff() or tg_op <> 'INSERT' then return new; end if;
  select * into w from warnings
    where code = new.code and status = 'active' and suspend_from is not null
      and new.day between suspend_from and suspend_to
    limit 1;
  if found then
    raise exception 'موقوف عن العمل من % إلى % — SUSPENDED', w.suspend_from, w.suspend_to;
  end if;
  return new;
end $$;
drop trigger if exists att_zsuspend on public.attendance;
create trigger att_zsuspend before insert on public.attendance
  for each row execute function public.att_suspend();

select 'تم التحديث السادس بنجاح ✅' as result;
