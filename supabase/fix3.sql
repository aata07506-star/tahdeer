-- تحضير — التحديث الثالث: البنشري وطلباته، العهد، الديزل، الإنذارات، المخالفات المرورية، الحوادث
-- يُشغّل بعد fix2.sql. آمن لو انشغل أكثر من مرة.

-- ---------- البنشري ----------
alter table public.codes add column if not exists is_tech boolean not null default false;
alter table public.settings add column if not exists oil_every numeric not null default 0;   -- 0 = بدون تنبيه

create or replace function public.is_tech() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from codes where user_id = auth.uid() and status = 'active' and is_tech) $$;

create table if not exists public.jobs (
  id           bigint generated always as identity primary key,
  code         text references public.codes(code) on delete set null,   -- اللي طلب
  req_name     text,
  req_phone    text,
  equipment_id text,
  project_id   bigint,
  kind         text not null check (kind in ('flat','tyre','oil','filter','grease','other')),
  note         text,
  voice_path   text,
  photo_path   text,
  lat double precision, lng double precision,
  status       text not null default 'open' check (status in ('open','taken','arrived','done','cancelled')),
  tech_code    text references public.codes(code) on delete set null,
  tech_name    text,
  tech_phone   text,
  taken_at     timestamptz,
  arrive_at    timestamptz,
  arrive_photo text,
  arrive_lat double precision, arrive_lng double precision,
  done_at      timestamptz,
  done_photo   text,
  done_lat double precision, done_lng double precision,
  media        text[] not null default '{}',
  work_note    text,
  meter        numeric,
  cancel_note  text,
  day          date not null default (now() at time zone 'Asia/Riyadh')::date,
  created_by   uuid,
  created_at   timestamptz not null default now()
);
create index if not exists jobs_day_idx on public.jobs(day);
create index if not exists jobs_status_idx on public.jobs(status);

create or replace function public.job_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; t record; me text := my_code();
begin
  new.created_at := now(); new.day := (now() at time zone 'Asia/Riyadh')::date; new.created_by := auth.uid();
  if not is_staff() then
    if me is null then raise exception 'غير مصرح'; end if;
    new.code := me; new.media := '{}';
    new.arrive_at := null; new.arrive_photo := null; new.done_at := null; new.done_photo := null;
    -- البنشري يقدر يسجل شغل بدأه بنفسه (مثلاً تغيير زيت مجدول)
    if is_tech() and new.tech_code = me then new.status := 'taken';
    else new.status := 'open'; new.tech_code := null; end if;
  end if;
  if new.code is not null then
    select * into c from codes where code = new.code;
    new.req_name := c.name; new.req_phone := c.phone;
    new.project_id := coalesce(new.project_id, c.project_id);
    if new.equipment_id is null then new.equipment_id := case when c.temp_day = new.day then c.temp_equipment else c.equipment_id end; end if;
  end if;
  if new.tech_code is not null then
    select * into t from codes where code = new.tech_code and is_tech;
    if t.code is null then raise exception 'هذا العامل ليس بنشري'; end if;
    new.tech_name := t.name; new.tech_phone := t.phone; new.status := 'taken'; new.taken_at := now();
  end if;
  return new;
end $$;
drop trigger if exists job_guard on public.jobs;
create trigger job_guard before insert on public.jobs for each row execute function public.job_guard();

-- خطوات البنشري (الوقت من السيرفر)
create or replace function public.job_take(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare t record; begin
  select * into t from codes where user_id = auth.uid() and status = 'active' and is_tech;
  if t.code is null then raise exception 'للبنشري فقط'; end if;
  update jobs set status = 'taken', tech_code = t.code, tech_name = t.name, tech_phone = t.phone, taken_at = now()
   where id = p_id and status = 'open';
  if not found then raise exception 'الطلب أخذه بنشري ثاني أو انلغى'; end if;
end $$;

create or replace function public.job_release(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update jobs set status = 'open', tech_code = null, tech_name = null, tech_phone = null, taken_at = null
   where id = p_id and status = 'taken' and tech_code = my_code();
  if not found then raise exception 'غير مصرح'; end if;
end $$;

drop function if exists public.job_arrive(bigint, text, double precision, double precision);
create or replace function public.job_arrive(p_id bigint, p_photo text, p_lat double precision, p_lng double precision, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_photo is null then raise exception 'صورة الوصول مطلوبة'; end if;
  update jobs set status = 'arrived', arrive_at = greatest(clamp_time(p_at), taken_at), arrive_photo = p_photo, arrive_lat = p_lat, arrive_lng = p_lng
   where id = p_id and status = 'taken' and tech_code = my_code();
  if not found then raise exception 'غير مصرح'; end if;
end $$;

create or replace function public.job_media(p_id bigint, p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update jobs set media = array_append(media, p_path)
   where id = p_id and status in ('arrived','done') and tech_code = my_code() and not (p_path = any(media));
end $$;

drop function if exists public.job_done(bigint, text, double precision, double precision, text, numeric);
create or replace function public.job_done(p_id bigint, p_photo text, p_lat double precision, p_lng double precision, p_note text, p_meter numeric, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_photo is null then raise exception 'صورة الانتهاء مطلوبة'; end if;
  update jobs set status = 'done', done_at = greatest(clamp_time(p_at), arrive_at), done_photo = p_photo, done_lat = p_lat, done_lng = p_lng, work_note = p_note, meter = p_meter
   where id = p_id and status = 'arrived' and tech_code = my_code() and coalesce(array_length(media,1),0) > 0;
  if not found then raise exception 'صوّر الحالة (صورة أو فيديو) قبل الإنهاء'; end if;
end $$;

create or replace function public.job_cancel(p_id bigint, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update jobs set status = 'cancelled', cancel_note = p_note
   where id = p_id and status in ('open','taken') and (code = my_code() or is_staff());
  if not found then raise exception 'ما يمكن الإلغاء'; end if;
end $$;

-- ---------- العهد ----------
create table if not exists public.custody (
  id           bigint generated always as identity primary key,
  code         text not null references public.codes(code) on delete cascade,
  item         text not null,
  qty          int not null default 1,
  serial       text,
  photo_path   text,
  given_day    date not null default (now() at time zone 'Asia/Riyadh')::date,
  status       text not null default 'held' check (status in ('held','returned','lost','damaged')),
  returned_day date,
  return_note  text,
  return_photo text,
  note         text,
  created_at   timestamptz not null default now()
);

-- ---------- الديزل ----------
create table if not exists public.fuel (
  id           bigint generated always as identity primary key,
  code         text references public.codes(code) on delete set null,
  equipment_id text,
  day          date not null default (now() at time zone 'Asia/Riyadh')::date,
  liters       numeric,
  amount       numeric,
  station      text,
  meter        numeric,
  receipt_path text,
  note         text,
  created_at   timestamptz not null default now()
);
create or replace function public.fuel_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; begin
  if not is_staff() then
    select * into c from codes where code = my_code();
    if c.code is null then raise exception 'غير مصرح'; end if;
    if new.receipt_path is null then raise exception 'صورة الفاتورة مطلوبة'; end if;
    new.code := c.code; new.day := (now() at time zone 'Asia/Riyadh')::date; new.created_at := now();
    new.equipment_id := coalesce(new.equipment_id, case when c.temp_day = new.day then c.temp_equipment else c.equipment_id end);
  end if;
  return new;
end $$;
drop trigger if exists fuel_guard on public.fuel;
create trigger fuel_guard before insert on public.fuel for each row execute function public.fuel_guard();

-- ---------- الإنذارات والجزاءات ----------
create table if not exists public.warnings (
  id         bigint generated always as identity primary key,
  code       text not null references public.codes(code) on delete cascade,
  day        date not null default (now() at time zone 'Asia/Riyadh')::date,
  level      text not null check (level in ('verbal','first','second','final')),
  reason     text not null,
  amount     numeric,
  proof_path text,
  ack_at     timestamptz,
  created_at timestamptz not null default now()
);
create or replace function public.warn_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not can_money() then new.amount := case when tg_op = 'UPDATE' then old.amount else null end; end if;
  return new;
end $$;
drop trigger if exists warn_guard on public.warnings;
create trigger warn_guard before insert or update on public.warnings for each row execute function public.warn_guard();
create or replace function public.warn_ack(p_id bigint) returns void
language sql security definer set search_path = public as
$$ update warnings set ack_at = now() where id = p_id and code = my_code() and ack_at is null $$;

-- ---------- المخالفات المرورية ----------
create table if not exists public.violations (
  id           bigint generated always as identity primary key,
  equipment_id text,
  at           timestamptz not null,
  ref_no       text,
  kind         text,
  amount       numeric,
  place        text,
  code         text references public.codes(code) on delete set null,   -- السائق وقت المخالفة
  status       text not null default 'open' check (status in ('open','charged','company','paid')),
  photo_path   text,
  note         text,
  created_at   timestamptz not null default now()
);

-- ---------- الحوادث ----------
create table if not exists public.accidents (
  id           bigint generated always as identity primary key,
  code         text references public.codes(code) on delete set null,
  equipment_id text,
  at           timestamptz not null default now(),
  place        text,
  lat double precision, lng double precision,
  description  text,
  voice_path   text,
  media        text[] not null default '{}',
  injuries     boolean not null default false,
  najm_no      text,
  status       text not null default 'open' check (status in ('open','closed')),
  admin_note   text,
  created_at   timestamptz not null default now()
);
create or replace function public.acc_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; begin
  if not is_staff() then
    select * into c from codes where code = my_code();
    if c.code is null then raise exception 'غير مصرح'; end if;
    if coalesce(array_length(new.media,1),0) = 0 then raise exception 'صور الحادث مطلوبة'; end if;
    new.code := c.code; new.at := now(); new.created_at := now(); new.status := 'open'; new.admin_note := null;
    new.equipment_id := coalesce(new.equipment_id, c.equipment_id);
  end if;
  return new;
end $$;
drop trigger if exists acc_guard on public.accidents;
create trigger acc_guard before insert on public.accidents for each row execute function public.acc_guard();

-- البحث عن السائق وقت المخالفة (حسب المعدة والوقت)
create or replace function public.driver_at(p_eq text, p_at timestamptz) returns table(code text, name text, day date, in_at timestamptz, out_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.code, c.name, a.day, a.in_at, a.out_at from attendance a join codes c on c.code = a.code
   where is_staff() and a.equipment_id = p_eq and a.in_at <= p_at + interval '30 minutes'
     and coalesce(a.out_at, a.in_at + interval '16 hours') >= p_at - interval '30 minutes'
   order by a.in_at desc
$$;

-- ---------- السجل + الصلاحيات ----------
create or replace function public.audit_fn() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; d jsonb; k text;
begin
  if not is_staff() then return null; end if;
  o := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, value) into d from jsonb_each(n) where o->key is distinct from value;
    if d is null then return null; end if;
  else d := coalesce(n, o); end if;
  k := coalesce(n->>'id', o->>'id', n->>'code', o->>'code', n->>'email', o->>'email');
  if tg_table_name in ('payslips','payslip_items','excuses','leaves','attendance','advances','documents','custody','fuel','warnings','accidents','jobs','violations') then
    k := coalesce(n->>'code', o->>'code', '') || ':' || coalesce(n->>'id', o->>'id', n->>'month', o->>'month', '');
  end if;
  insert into audit(tbl, row_key, action, data, by_uid, by_name)
  values (tg_table_name, k, lower(tg_op), d, auth.uid(), (select coalesce(name, email) from staff where id = auth.uid()));
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['jobs','custody','fuel','warnings','violations','accidents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists audit_trg on public.%I', t);
    execute format('create trigger audit_trg after insert or update or delete on public.%I for each row execute function public.audit_fn()', t);
    execute format('drop policy if exists p_read on public.%I', t);
    execute format('drop policy if exists p_ins on public.%I', t);
    execute format('drop policy if exists p_upd on public.%I', t);
    execute format('drop policy if exists p_del on public.%I', t);
  end loop;
end $$;

create policy p_read on public.jobs for select to authenticated
  using (is_staff() or code = my_code() or tech_code = my_code() or (status = 'open' and is_tech()));
create policy p_ins  on public.jobs for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.jobs for update to authenticated using (is_staff());
create policy p_del  on public.jobs for delete to authenticated using (is_mgr());

create policy p_read on public.custody for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.custody for insert to authenticated with check (is_staff());
create policy p_upd  on public.custody for update to authenticated using (is_staff());
create policy p_del  on public.custody for delete to authenticated using (is_mgr());

create policy p_read on public.fuel for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.fuel for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.fuel for update to authenticated using (is_staff());
create policy p_del  on public.fuel for delete to authenticated using (is_mgr());

create policy p_read on public.warnings for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.warnings for insert to authenticated with check (is_staff());
create policy p_upd  on public.warnings for update to authenticated using (is_staff());
create policy p_del  on public.warnings for delete to authenticated using (is_mgr());

create policy p_read on public.violations for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.violations for insert to authenticated with check (is_staff());
create policy p_upd  on public.violations for update to authenticated using (is_staff());
create policy p_del  on public.violations for delete to authenticated using (is_mgr());

create policy p_read on public.accidents for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.accidents for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.accidents for update to authenticated using (is_staff());
create policy p_del  on public.accidents for delete to authenticated using (is_mgr());

-- البنشري يشوف صور طلبات الأعطال (مجلد jobs فقط)
drop policy if exists media_read on storage.objects;
create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (public.is_staff() or (storage.foldername(name))[1] = public.my_code()
         or (public.is_tech() and (storage.foldername(name))[2] = 'jobs')));

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

select 'تم التحديث الثالث بنجاح ✅' as result;
