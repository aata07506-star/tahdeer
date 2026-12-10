-- =====================================================================
-- التحديث الثامن: الرئيس الأساسي (صاحب المؤسسة) فوق الجميع
-- يقدر يوقف أو يحذف أو يغيّر صلاحية أي شخص، حتى الرئيس الشريك
-- والشريك ما يقدر يلمس حساب الرئيس الأساسي
-- آمن للتشغيل أكثر من مرة
-- =====================================================================
alter table public.staff add column if not exists is_super boolean not null default false;

-- أول رئيس سجّل (صاحب المؤسسة) هو الرئيس الأساسي
update public.staff set is_super = true
 where id = (select id from public.staff where role = 'owner' order by created_at limit 1)
   and not exists (select 1 from public.staff where is_super);

create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role = 'owner' and is_super) $$;

-- لا أحد يغيّر «الرئيس الأساسي» من التطبيق (فقط من Supabase)
create or replace function public.staff_super_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then new.is_super := false; return new; end if;
  if new.is_super is distinct from old.is_super then raise exception 'ما يمكن تغيير الرئيس الأساسي'; end if;
  if old.is_super and old.id <> auth.uid() then raise exception 'حساب الرئيس الأساسي محمي'; end if;
  return new;
end $$;
drop trigger if exists staff_super_guard on public.staff;
create trigger staff_super_guard before insert or update on public.staff
  for each row execute function public.staff_super_guard();

-- التعديل: الرئيس يعدّل غير الرؤساء، والرئيس الأساسي يعدّل الجميع (ما عدا نفسه)
drop policy if exists p_upd on public.staff;
create policy p_upd on public.staff for update to authenticated
  using ((is_mgr() and role <> 'owner') or (is_super() and id <> auth.uid()))
  with check ((is_mgr() and role <> 'owner') or (is_super() and id <> auth.uid()));
drop policy if exists p_del on public.staff;
create policy p_del on public.staff for delete to authenticated
  using ((is_mgr() and role <> 'owner') or (is_super() and id <> auth.uid() and not is_super));

-- دعوة رئيس جديد: للرئيس الأساسي فقط
drop policy if exists p_write on public.staff_invites;
create policy p_write on public.staff_invites for all to authenticated
  using (is_mgr() and (role <> 'owner' or is_super()))
  with check (is_mgr() and (role <> 'owner' or is_super()));

-- أول من يسجّل في نظام جديد يصير الرئيس الأساسي
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dom text; c text; r text; pj bigint[]; sup boolean := false;
begin
  select worker_domain into dom from settings where id = 1;
  if lower(new.email) like '%@' || dom then
    c := upper(split_part(new.email, '@', 1));
    update codes set user_id = new.id
     where login = c and status = 'active' and user_id is null
     returning code into c;
    if c is null then raise exception 'رمز غير صالح أو غير مفعّل'; end if;
    insert into code_log(code, action, by_uid) values (c, 'login_linked', new.id);
  else
    if not exists (select 1 from staff) then
      r := 'owner'; sup := true;
    else
      delete from staff_invites where email = lower(new.email) returning role, projects into r, pj;
      if r is null then raise exception 'هذا البريد غير مدعو للوحة الإدارة'; end if;
    end if;
    insert into staff(id, email, name, role, projects)
    values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), r, pj);
    if sup then update staff set is_super = true where id = new.id; end if;
  end if;
  return new;
end $$;

select 'تم التحديث الثامن بنجاح ✅ — الرئيس الأساسي: ' || coalesce((select email from public.staff where is_super), '—') as result;
