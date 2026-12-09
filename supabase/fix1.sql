-- إصلاح 1: صلاحيات الجداول + تسجيل المالك
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- إذا ما فيه مالك مسجل: أول حساب إدارة يصير المالك
insert into public.staff (id, email, name, role)
select id, lower(email), split_part(email, '@', 1), 'owner'
from auth.users
where email not like '%@workers.tahdeer.app'
  and not exists (select 1 from public.staff)
order by created_at
limit 1;

select email as "البريد", role as "الصلاحية" from public.staff;
