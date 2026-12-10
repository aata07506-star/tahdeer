-- =====================================================================
-- التحديث الخامس: أرشفة الصور القديمة (تنزيلها على الجوال ثم مسحها)
-- آمن للتشغيل أكثر من مرة
-- =====================================================================

-- سجل عمليات الأرشفة (للمراجعة)
create table if not exists public.media_purges (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  month      text not null,
  files      int not null default 0,
  bytes      bigint not null default 0,
  by_user    uuid default auth.uid(),
  by_name    text
);
alter table public.media_purges enable row level security;
drop policy if exists p_read on public.media_purges;
drop policy if exists p_ins  on public.media_purges;
create policy p_read on public.media_purges for select to authenticated using (public.is_staff());
create policy p_ins  on public.media_purges for insert to authenticated with check (public.is_owner());

create or replace function public.media_purge_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.by_user := auth.uid();
  new.by_name := (select coalesce(name, email) from public.staff where id = auth.uid());
  return new;
end $$;
drop trigger if exists media_purge_name on public.media_purges;
create trigger media_purge_name before insert on public.media_purges
  for each row execute function public.media_purge_name();

-- حجم التخزين المستخدم (للإدارة)
create or replace function public.media_usage()
returns table (files bigint, bytes bigint, oldest timestamptz)
language plpgsql stable security definer set search_path = public, storage as $$
begin
  if not public.is_staff() then raise exception 'غير مسموح'; end if;
  return query
    select count(*)::bigint, coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint, min(o.created_at)
    from storage.objects o where o.bucket_id = 'media';
end $$;

-- قائمة الملفات الأقدم من تاريخ معيّن (للرئيس فقط)
-- أوراق العمال (الإقامات والرخص) في مجلد docs لا تُمسح أبداً
create or replace function public.media_files(p_before timestamptz)
returns table (name text, size bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = public, storage as $$
begin
  if not public.is_owner() then raise exception 'هذي العملية للرئيس فقط'; end if;
  return query
    select o.name, coalesce((o.metadata->>'size')::bigint, 0), o.created_at
    from storage.objects o
    where o.bucket_id = 'media'
      and o.created_at < p_before
      and coalesce((storage.foldername(o.name))[2], '') <> 'docs'
    order by o.created_at
    limit 20000;
end $$;

revoke all on function public.media_files(timestamptz) from public, anon;
revoke all on function public.media_usage() from public, anon;
grant execute on function public.media_files(timestamptz) to authenticated;
grant execute on function public.media_usage() to authenticated;

select 'تم التحديث الخامس بنجاح ✅' as result;
