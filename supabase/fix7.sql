-- =====================================================================
-- التحديث السابع: المدير التنفيذي (اطلاع وتقارير فقط) + رئيسان للإدارة
-- + الفصل / إنهاء الخدمة + بيانات المؤسسة في الخطابات
-- آمن للتشغيل أكثر من مرة
-- =====================================================================

-- ---------- الأدوار ----------
-- المدير التنفيذي: يشاهد كل شيء ولا يعدّل شيئاً
create or replace function public.is_viewer() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role = 'exec') $$;
-- الإدارة الكاملة صارت للرئيس فقط (يمكن أن يكون أكثر من رئيس)
create or replace function public.is_mgr() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role = 'owner') $$;

-- منع أي إضافة أو تعديل أو حذف من حساب المدير التنفيذي في كل الجداول
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and rowsecurity loop
    execute format('drop policy if exists z_ro_ins on public.%I', t);
    execute format('drop policy if exists z_ro_upd on public.%I', t);
    execute format('drop policy if exists z_ro_del on public.%I', t);
    execute format('create policy z_ro_ins on public.%I as restrictive for insert to authenticated with check (not public.is_viewer())', t);
    execute format('create policy z_ro_upd on public.%I as restrictive for update to authenticated using (not public.is_viewer())', t);
    execute format('create policy z_ro_del on public.%I as restrictive for delete to authenticated using (not public.is_viewer())', t);
  end loop;
end $$;
drop policy if exists z_ro_ins on storage.objects;
drop policy if exists z_ro_del on storage.objects;
create policy z_ro_ins on storage.objects as restrictive for insert to authenticated with check (not public.is_viewer());
create policy z_ro_del on storage.objects as restrictive for delete to authenticated using (not public.is_viewer());

-- سجل التعديلات: للرئيس وللمدير التنفيذي (اطلاع)
drop policy if exists p_read on public.audit;
create policy p_read on public.audit for select to authenticated using (is_mgr() or is_viewer());

create or replace function public.job_cancel(p_id bigint, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update jobs set status = 'cancelled', cancel_note = p_note
   where id = p_id and status in ('open','taken') and (code = my_code() or (is_staff() and not is_viewer()));
  if not found then raise exception 'ما يمكن الإلغاء'; end if;
end $$;

-- دعوة رئيس ثانٍ (شريك) — لا يدعو رئيساً إلا رئيس
alter table public.staff_invites drop constraint if exists staff_invites_role_check;
alter table public.staff_invites add constraint staff_invites_role_check check (role in ('owner','exec','supervisor','accountant'));
drop policy if exists p_write on public.staff_invites;
create policy p_write on public.staff_invites for all to authenticated
  using (is_mgr()) with check (is_mgr());

-- ---------- بيانات المؤسسة ----------
alter table public.settings add column if not exists company_en text;
alter table public.settings add column if not exists email      text;
alter table public.settings add column if not exists email2     text;
alter table public.settings add column if not exists phone      text;
update public.settings set
  company    = case when company is null or company in ('مؤسستي','') then 'مؤسسة مروان إبراهيم النحاس للمقاولات' else company end,
  company_en = coalesce(nullif(company_en, ''), 'MARWAN IBRAHIM ALNAHAS Contracting EST'),
  cr_no      = coalesce(nullif(cr_no, ''), '4650265651'),
  email      = coalesce(nullif(email, ''), 'office@alnahaasco.com'),
  email2     = coalesce(nullif(email2, ''), 'alnahasest2023@gmail.com')
where id = 1;

-- ---------- الفصل / إنهاء الخدمة ----------
alter table public.warnings drop constraint if exists warnings_level_check;
alter table public.warnings add constraint warnings_level_check
  check (level in ('verbal','notice','first','second','final','dismiss'));
alter table public.warnings add column if not exists end_kind    text;   -- art80 = فصل بموجب المادة 80 ، notice = إنهاء عقد مع إشعار
alter table public.warnings add column if not exists art80_case  int;    -- رقم الحالة من المادة 80
alter table public.warnings add column if not exists last_day    date;   -- آخر يوم عمل
alter table public.warnings add column if not exists notice_days int;    -- مدة الإشعار
alter table public.warnings drop constraint if exists warnings_end_check;
alter table public.warnings add constraint warnings_end_check check (
  level <> 'dismiss' or (end_kind in ('art80','notice') and last_day is not null
    and (end_kind <> 'art80' or art80_case between 1 and 9)));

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
  if new.level = 'dismiss' then
    if not is_mgr() and (tg_op = 'INSERT' or new.status is distinct from old.status) then
      raise exception 'قرار الفصل وإلغاؤه للرئيس فقط';
    end if;
    if new.status = 'active' and new.end_kind = 'art80' and coalesce(trim(new.investigation), '') = '' and not new.no_statement then
      raise exception 'الفصل بموجب المادة 80 يحتاج تحقيقاً مكتوباً مع العامل (أقواله) أو اختيار «رفض الإدلاء بأقواله»';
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

-- عند الفصل: يُوقف ملف العامل وتُفك المعدة، وعند إلغاء القرار يرجع
create or replace function public.warn_dismiss() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.level <> 'dismiss' then return new; end if;
  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active') then
    update codes set status = 'locked', stop_date = new.last_day, equipment_id = null,
      stop_reason = 'إنهاء خدمة — قرار ' || coalesce(new.ref_no, '')
     where code = new.code;
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status = 'active' then
    update codes set status = 'active', stop_date = null, stop_reason = null
     where code = new.code and stop_reason like 'إنهاء خدمة%';
  end if;
  return new;
end $$;
drop trigger if exists warn_zdismiss on public.warnings;
create trigger warn_zdismiss after insert or update on public.warnings for each row execute function public.warn_dismiss();

select 'تم التحديث السابع بنجاح ✅' as result;
