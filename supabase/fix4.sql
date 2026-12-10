-- تحضير — التحديث الرابع: مواعيد صيانة القلابات
-- يُشغّل بعد التحديث الثالث. آمن لو انشغل أكثر من مرة.

alter table public.equipment add column if not exists inspection_exp date;   -- الفحص الدوري
alter table public.equipment add column if not exists opcard_exp date;       -- كرت التشغيل

-- خطط الصيانة: لكل قلاب، أو لكل القلابات (equipment_id فاضي)
create table if not exists public.maint_plans (
  id           bigint generated always as identity primary key,
  equipment_id text references public.equipment(id) on delete cascade,
  kind         text not null check (kind in ('oil','filter','grease','tyre','brake','service','other')),
  title        text,
  every_meter  numeric,
  every_days   int,
  active       boolean not null default true,
  note         text,
  created_at   timestamptz not null default now(),
  check (every_meter is not null or every_days is not null)
);

-- سجل الصيانة اليدوي (ورشة، وكالة…) — شغل البنشري ينحسب تلقائياً من طلباته
create table if not exists public.maint_log (
  id           bigint generated always as identity primary key,
  equipment_id text not null references public.equipment(id) on delete cascade,
  kind         text not null check (kind in ('oil','filter','grease','tyre','brake','service','other')),
  day          date not null default (now() at time zone 'Asia/Riyadh')::date,
  meter        numeric,
  cost         numeric,
  workshop     text,
  note         text,
  photo_path   text,
  created_at   timestamptz not null default now()
);
create index if not exists maint_log_eq_idx on public.maint_log(equipment_id, kind, day);

-- آخر قراءة عداد للمعدة (من الحضور)
create or replace function public.eq_meter(p_eq text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(a.meter_out, a.meter_in) from attendance a
   where a.equipment_id = p_eq and coalesce(a.meter_out, a.meter_in) is not null
   order by a.in_at desc nulls last limit 1
$$;

-- البنشري إذا ما كتب العداد: نأخذ آخر قراءة سجلها السائق
create or replace function public.job_done(p_id bigint, p_photo text, p_lat double precision, p_lng double precision, p_note text, p_meter numeric, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_photo is null then raise exception 'صورة الانتهاء مطلوبة'; end if;
  update jobs set status = 'done', done_at = greatest(clamp_time(p_at), arrive_at), done_photo = p_photo, done_lat = p_lat, done_lng = p_lng, work_note = p_note,
         meter = coalesce(p_meter, eq_meter(equipment_id))
   where id = p_id and status = 'arrived' and tech_code = my_code() and coalesce(array_length(media,1),0) > 0;
  if not found then raise exception 'صوّر الحالة (صورة أو فيديو) قبل الإنهاء'; end if;
end $$;

-- حالة الصيانة لكل قلاب: ok | soon | overdue | unknown
drop function if exists public.maint_status();
create or replace function public.maint_status() returns table(
  equipment_id text, plan_id bigint, kind text, title text, every_meter numeric, every_days int,
  last_day date, last_meter numeric, cur_meter numeric, due_meter numeric, due_day date, state text)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Asia/Riyadh')::date d),
  eq as (
    select e.id from equipment e
     where is_staff() or is_tech()
        or e.id = (select coalesce(case when c.temp_day = (select d from today) then c.temp_equipment end, c.equipment_id) from codes c where c.code = my_code())
  ),
  pl as (   -- خطة القلاب نفسه تتقدّم على الخطة العامة
    select distinct on (e.id, p.kind) e.id eid, p.*
      from eq e join maint_plans p on p.active and (p.equipment_id = e.id or p.equipment_id is null)
     order by e.id, p.kind, (p.equipment_id is null)
  ),
  done as (
    select j.equipment_id eid, j.kind, (j.done_at at time zone 'Asia/Riyadh')::date d, j.meter m from jobs j where j.status = 'done' and j.equipment_id is not null
    union all
    select l.equipment_id, l.kind, l.day, l.meter from maint_log l
  ),
  last as (select distinct on (eid, kind) eid, kind, d, m from done order by eid, kind, d desc, m desc nulls last),
  x as (
    select pl.eid, pl.id, pl.kind, pl.title, pl.every_meter, pl.every_days, last.d ld, last.m lm, eq_meter(pl.eid) cm,
           last.m + pl.every_meter dm, last.d + pl.every_days dd
      from pl left join last on last.eid = pl.eid and last.kind = pl.kind
  )
  select eid, id, kind, title, every_meter, every_days, ld, lm, cm, dm, dd,
    case
      when ld is null then 'unknown'
      when (dm is not null and cm is not null and cm >= dm) or (dd is not null and (select d from today) >= dd) then 'overdue'
      when (dm is not null and cm is not null and cm >= lm + every_meter * 0.9) or (dd is not null and (select d from today) >= dd - 7) then 'soon'
      when dd is null and (dm is null or cm is null) then 'unknown'
      else 'ok'
    end
  from x
$$;

-- الصلاحيات والسجل
do $$ declare t text; begin
  foreach t in array array['maint_plans','maint_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop trigger if exists audit_trg on public.%I', t);
    execute format('create trigger audit_trg after insert or update or delete on public.%I for each row execute function public.audit_fn()', t);
    execute format('drop policy if exists p_read on public.%I', t);
    execute format('drop policy if exists p_ins on public.%I', t);
    execute format('drop policy if exists p_upd on public.%I', t);
    execute format('drop policy if exists p_del on public.%I', t);
  end loop;
end $$;
create policy p_read on public.maint_plans for select to authenticated using (true);
create policy p_ins  on public.maint_plans for insert to authenticated with check (is_staff());
create policy p_upd  on public.maint_plans for update to authenticated using (is_staff());
create policy p_del  on public.maint_plans for delete to authenticated using (is_staff());
create policy p_read on public.maint_log for select to authenticated using (is_staff() or is_tech());
create policy p_ins  on public.maint_log for insert to authenticated with check (is_staff());
create policy p_upd  on public.maint_log for update to authenticated using (is_staff());
create policy p_del  on public.maint_log for delete to authenticated using (is_mgr());

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

select 'تم التحديث الرابع بنجاح ✅' as result;
