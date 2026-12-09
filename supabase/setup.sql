-- =====================================================================
--  تحضير — قاعدة بيانات تطبيق الحضور
--  الصقه كاملاً في Supabase → SQL Editor → New query ثم اضغط Run مرة واحدة
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- الجداول ----------

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  company     text    not null default 'مؤسستي',
  salary      numeric not null default 2300,
  daily_rate  numeric not null default 76.66,
  ot_rate     numeric not null default 10,
  stop_rate   numeric not null default 9.58,     -- خصم ساعة التوقف (إذا كان على العامل)
  day_start   time    not null default '05:00',
  day_end     time    not null default '18:30',
  night_start time    not null default '18:00',
  night_end   time    not null default '05:00',
  worker_domain text  not null default 'workers.tahdeer.app'
);
insert into public.settings (id) values (1) on conflict do nothing;

create table if not exists public.staff (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  name       text,
  role       text not null check (role in ('owner','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.staff_invites (
  email      text primary key,
  role       text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id       bigint generated always as identity primary key,
  name     text not null,
  lat      double precision,
  lng      double precision,
  radius_m int not null default 300,
  active   boolean not null default true
);

create table if not exists public.equipment (
  id            text primary key,             -- رقم المعدة / اللوحة
  kind          text,
  project_id    bigint references public.projects(id) on delete set null,
  istimara_exp  date,
  insurance_exp date,
  note          text
);

create table if not exists public.codes (
  code        text primary key,
  user_id     uuid unique references auth.users(id) on delete set null,
  status      text not null default 'free' check (status in ('free','active','locked')),
  name        text,
  name_en     text,
  phone       text,
  nationality text,
  lang        text not null default 'ar' check (lang in ('ar','en','ur')),
  sponsored   boolean not null default true,     -- على الكفالة أم لا
  shift       text not null default 'day' check (shift in ('day','night')),
  equipment_id text references public.equipment(id) on delete set null,
  project_id  bigint references public.projects(id) on delete set null,
  salary      numeric not null default 2300,
  iqama_no    text,
  iqama_exp   date,
  license_exp date,
  join_date   date,
  assigned_at timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists public.code_log (
  id     bigint generated always as identity primary key,
  code   text not null references public.codes(code) on delete cascade,
  action text not null,
  detail text,
  by_uid uuid,
  at     timestamptz not null default now()
);

create table if not exists public.attendance (
  id         bigint generated always as identity primary key,
  code       text not null references public.codes(code) on delete cascade,
  day        date not null,
  shift      text not null default 'day' check (shift in ('day','night')),
  status     text not null default 'present' check (status in ('present','absent','leave','manual')),
  project_id bigint references public.projects(id) on delete set null,
  equipment_id text,
  in_at      timestamptz,
  in_photo   text,
  in_lat     double precision,
  in_lng     double precision,
  in_dist    int,
  out_at     timestamptz,
  out_photo  text,
  out_lat    double precision,
  out_lng    double precision,
  out_dist   int,
  checklist  jsonb,
  photo_ok   boolean,                 -- مراجعة الصورة يدوياً (بديل مطابقة الوجه)
  note       text,
  synced_at  timestamptz not null default now(),
  edited_by  uuid,
  unique (code, day)
);

create table if not exists public.stops (
  id            bigint generated always as identity primary key,
  code          text not null references public.codes(code) on delete cascade,
  day           date not null,
  reason        text not null,
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  note          text,
  voice_path    text,
  excuse        text,
  excuse_voice  text,
  decision      text not null default 'pending' check (decision in ('pending','worker','not_worker')),
  decision_note text,
  decided_by    uuid,
  decided_at    timestamptz,
  created_at    timestamptz not null default now()
);

create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  code       text not null references public.codes(code) on delete cascade,
  from_staff boolean not null default false,
  body       text,
  voice_path text,
  sender     uuid default auth.uid(),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);

create table if not exists public.advances (
  id         bigint generated always as identity primary key,
  code       text not null references public.codes(code) on delete cascade,
  amount     numeric not null check (amount > 0),
  month      text not null check (month ~ '^\d{4}-\d{2}$'),
  note       text,
  status     text not null default 'requested' check (status in ('requested','approved','rejected')),
  decided_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.worker_bank (    -- خاص بالمالك فقط (مدد)
  code text primary key references public.codes(code) on delete cascade,
  bank text,
  iban text
);

create index if not exists att_day_idx    on public.attendance(day);
create index if not exists stops_code_idx on public.stops(code, day);
create index if not exists msg_code_idx   on public.messages(code, created_at);

-- ---------- دوال الصلاحيات ----------

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid()) $$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and role = 'owner') $$;

-- رمز العامل الحالي، فقط إذا كان الرمز مفعّلاً (المقفل لا يرى شيئاً)
create or replace function public.my_code() returns text
language sql stable security definer set search_path = public as
$$ select code from codes where user_id = auth.uid() and status = 'active' $$;

-- ---------- التسجيل: العامل بالرمز، والإدارة بالدعوة ----------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dom text; c text; r text;
begin
  select worker_domain into dom from settings where id = 1;
  if lower(new.email) like '%@' || dom then
    c := upper(split_part(new.email, '@', 1));
    update codes set user_id = new.id
     where code = c and status = 'active' and user_id is null;
    if not found then
      raise exception 'رمز غير صالح أو غير مفعّل';
    end if;
    insert into code_log(code, action, by_uid) values (c, 'login_linked', new.id);
  else
    if not exists (select 1 from staff) then
      r := 'owner';
    else
      delete from staff_invites where email = lower(new.email) returning role into r;
      if r is null then
        raise exception 'هذا البريد غير مدعو للوحة الإدارة';
      end if;
    end if;
    insert into staff(id, email, name, role)
    values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), r);
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- حماية البيانات من التلاعب ----------

-- المسافة بالمتر بين نقطتين
create or replace function public.dist_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns int language sql immutable as $$
  select case when lat1 is null or lat2 is null then null else
    round(6371000 * 2 * asin(sqrt(
      power(sin(radians(lat2-lat1)/2),2) +
      cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lng2-lng1)/2),2))))::int end $$;

-- الوقت المقبول من الجوال (للعمل بدون نت): لا مستقبل، ولا أقدم من 16 ساعة
create or replace function public.clamp_time(t timestamptz) returns timestamptz
language sql stable as $$
  select case when t is null or t > now() + interval '3 min' or t < now() - interval '16 hours'
              then now() else t end $$;

create or replace function public.att_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record; c record;
begin
  if is_staff() then
    new.edited_by := auth.uid();
    if tg_op = 'INSERT' and new.status is null then new.status := 'manual'; end if;
  else
    select * into c from codes where code = my_code();
    if c is null then raise exception 'غير مصرح'; end if;
    new.code := c.code;
    if tg_op = 'INSERT' then
      new.status := 'present';
      new.in_at := clamp_time(new.in_at);
      new.day := (new.in_at at time zone 'Asia/Riyadh')::date;
      if c.shift = 'night' and extract(hour from new.in_at at time zone 'Asia/Riyadh') < 12 then
        new.day := new.day - 1;     -- الوردية الليلية تُحسب ليوم بدايتها
      end if;
      new.shift := c.shift;
      new.project_id := coalesce(new.project_id, c.project_id);
      new.equipment_id := coalesce(new.equipment_id, c.equipment_id);
      new.out_at := null; new.out_photo := null; new.photo_ok := null; new.note := null;
      if new.in_photo is null then raise exception 'السيلفي إلزامي'; end if;
    else
      -- العامل لا يغيّر بيانات الدخول، فقط يسجّل الخروج والقائمة اليومية
      new.code := old.code; new.day := old.day; new.shift := old.shift; new.status := old.status;
      new.in_at := old.in_at; new.in_photo := old.in_photo; new.in_lat := old.in_lat;
      new.in_lng := old.in_lng; new.project_id := old.project_id; new.photo_ok := old.photo_ok;
      new.note := old.note; new.edited_by := old.edited_by;
      if old.out_at is not null then
        new.out_at := old.out_at; new.out_photo := old.out_photo;
        new.out_lat := old.out_lat; new.out_lng := old.out_lng;
      elsif new.out_at is not null then
        new.out_at := greatest(clamp_time(new.out_at), old.in_at);
        if new.out_photo is null then raise exception 'السيلفي إلزامي'; end if;
      end if;
    end if;
    new.synced_at := now();
  end if;
  select * into p from projects where id = new.project_id;
  if p.id is not null then
    new.in_dist  := dist_m(new.in_lat,  new.in_lng,  p.lat, p.lng);
    new.out_dist := dist_m(new.out_lat, new.out_lng, p.lat, p.lng);
  end if;
  return new;
end $$;

drop trigger if exists att_guard on public.attendance;
create trigger att_guard before insert or update on public.attendance
  for each row execute function public.att_guard();

create or replace function public.stop_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if is_staff() then
    if new.decision is distinct from old.decision then
      new.decided_by := auth.uid(); new.decided_at := now();
      if new.decision <> 'pending' and coalesce(trim(new.decision_note),'') = '' then
        raise exception 'اكتب سبب القرار';
      end if;
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.code := my_code();
    if new.code is null then raise exception 'غير مصرح'; end if;
    new.started_at := clamp_time(new.started_at);
    new.day := (new.started_at at time zone 'Asia/Riyadh')::date;
    new.ended_at := null;
    new.decision := 'pending'; new.decision_note := null; new.decided_by := null; new.decided_at := null;
    if new.voice_path is null then raise exception 'التسجيل الصوتي إلزامي'; end if;
  else
    new.code := old.code; new.day := old.day; new.reason := old.reason;
    new.started_at := old.started_at; new.voice_path := old.voice_path; new.note := old.note;
    new.decision := old.decision; new.decision_note := old.decision_note;
    new.decided_by := old.decided_by; new.decided_at := old.decided_at;
    if old.ended_at is not null then new.ended_at := old.ended_at;
    elsif new.ended_at is not null then new.ended_at := greatest(clamp_time(new.ended_at), old.started_at);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists stop_guard on public.stops;
create trigger stop_guard before insert or update on public.stops
  for each row execute function public.stop_guard();

create or replace function public.msg_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.sender := auth.uid();
  new.created_at := now();
  if is_staff() then new.from_staff := true;
  else new.from_staff := false; new.code := my_code(); new.read_at := null;
  end if;
  return new;
end $$;
drop trigger if exists msg_guard on public.messages;
create trigger msg_guard before insert on public.messages
  for each row execute function public.msg_guard();

create or replace function public.adv_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if is_staff() then
    if tg_op = 'UPDATE' and new.status is distinct from old.status then new.decided_by := auth.uid(); end if;
  else
    new.code := my_code(); new.status := 'requested'; new.decided_by := null;
  end if;
  return new;
end $$;
drop trigger if exists adv_guard on public.advances;
create trigger adv_guard before insert or update on public.advances
  for each row execute function public.adv_guard();

-- سجل الرموز: كل تعيين / قفل / فتح يُحفظ للأرشيف
create or replace function public.code_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'active' and old.status = 'free' then new.assigned_at := now(); end if;
    insert into code_log(code, action, detail, by_uid)
    values (new.code, old.status || '→' || new.status, new.name, auth.uid());
  end if;
  if new.name is distinct from old.name and old.name is not null then
    insert into code_log(code, action, detail, by_uid)
    values (new.code, 'rename', old.name || '→' || coalesce(new.name,''), auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists code_audit on public.codes;
create trigger code_audit before update on public.codes
  for each row execute function public.code_audit();

-- ---------- سياسات الصلاحيات (RLS) ----------

alter table public.settings      enable row level security;
alter table public.staff         enable row level security;
alter table public.staff_invites enable row level security;
alter table public.projects      enable row level security;
alter table public.equipment     enable row level security;
alter table public.codes         enable row level security;
alter table public.code_log      enable row level security;
alter table public.attendance    enable row level security;
alter table public.stops         enable row level security;
alter table public.messages      enable row level security;
alter table public.advances      enable row level security;
alter table public.worker_bank   enable row level security;

do $$ declare t text; begin
  foreach t in array array['settings','staff','staff_invites','projects','equipment','codes',
    'code_log','attendance','stops','messages','advances','worker_bank'] loop
    execute format('drop policy if exists p_read on public.%I', t);
    execute format('drop policy if exists p_write on public.%I', t);
    execute format('drop policy if exists p_ins on public.%I', t);
    execute format('drop policy if exists p_upd on public.%I', t);
    execute format('drop policy if exists p_del on public.%I', t);
  end loop;
end $$;

-- الإعدادات والمشاريع والمعدات: الكل يقرأ، المالك يعدّل الإعدادات، الإدارة تعدّل المشاريع والمعدات
create policy p_read  on public.settings  for select to authenticated using (true);
create policy p_upd   on public.settings  for update to authenticated using (is_owner()) with check (is_owner());
create policy p_read  on public.projects  for select to authenticated using (true);
create policy p_write on public.projects  for all    to authenticated using (is_staff()) with check (is_staff());
create policy p_read  on public.equipment for select to authenticated using (is_staff() or my_code() is not null);
create policy p_write on public.equipment for all    to authenticated using (is_staff()) with check (is_staff());

-- الإدارة والدعوات: الإدارة تقرأ، المالك فقط يضيف ويحذف
create policy p_read  on public.staff         for select to authenticated using (is_staff());
create policy p_del   on public.staff         for delete to authenticated using (is_owner() and role <> 'owner');
create policy p_read  on public.staff_invites for select to authenticated using (is_staff());
create policy p_write on public.staff_invites for all    to authenticated using (is_owner()) with check (is_owner());

-- الرموز: الإدارة تقرأ، المالك فقط يعيّن ويقفل ويفتح. العامل يرى رمزه فقط
create policy p_read  on public.codes    for select to authenticated using (is_staff() or code = my_code());
create policy p_upd   on public.codes    for update to authenticated using (is_owner()) with check (is_owner());
create policy p_ins   on public.codes    for insert to authenticated with check (is_owner());
create policy p_read  on public.code_log for select to authenticated using (is_staff());

-- الحضور والتوقفات والرسائل والسلف: العامل بياناته فقط، الإدارة الكل
create policy p_read on public.attendance for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.attendance for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.attendance for update to authenticated using (is_staff() or code = my_code());
create policy p_del  on public.attendance for delete to authenticated using (is_owner());

create policy p_read on public.stops for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.stops for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.stops for update to authenticated using (is_staff() or code = my_code());
create policy p_del  on public.stops for delete to authenticated using (is_owner());

create policy p_read on public.messages for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.messages for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.messages for update to authenticated using (is_staff() or code = my_code());

create policy p_read on public.advances for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.advances for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.advances for update to authenticated using (is_staff());
create policy p_del  on public.advances for delete to authenticated using (is_owner());

-- بيانات البنك (مدد): المالك فقط
create policy p_write on public.worker_bank for all to authenticated using (is_owner()) with check (is_owner());

-- ---------- تخزين الصور والصوت ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 5242880,
        array['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/wav','audio/x-m4a'])
on conflict (id) do nothing;

drop policy if exists media_read   on storage.objects;
drop policy if exists media_insert on storage.objects;
drop policy if exists media_delete on storage.objects;

-- كل ملف يُحفظ داخل مجلد باسم رمز العامل: CODE/2026-12/....jpg
create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (public.is_staff() or (storage.foldername(name))[1] = public.my_code()));
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (public.is_staff() or (storage.foldername(name))[1] = public.my_code()));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_owner());

-- ---------- إنشاء 60 رمزاً جاهزاً (8 أرقام) ----------

do $$
declare n int := 0; c text;
begin
  if (select count(*) from public.codes) >= 60 then return; end if;
  while (select count(*) from public.codes) < 60 loop
    c := lpad((floor(random() * 90000000) + 10000000)::bigint::text, 8, '0');
    insert into public.codes(code) values (c) on conflict do nothing;
    n := n + 1;
    exit when n > 1000;
  end loop;
end $$;

-- تم ✅
select 'تم الإعداد بنجاح — عدد الرموز: ' || count(*) as result from public.codes;
