-- =====================================================================
--  تحضير — التحديث الثاني (v2)
--  الصقه كاملاً في Supabase → SQL Editor → New query ثم Run مرة واحدة
--  آمن للتشغيل أكثر من مرة، ولا يحذف أي بيانات
-- =====================================================================

-- ---------- الإعدادات ----------
alter table public.settings add column if not exists std_hours    numeric not null default 10;
alter table public.settings add column if not exists friday_pay   numeric not null default 76.67;
alter table public.settings add column if not exists last_in_day  time    not null default '09:00';
alter table public.settings add column if not exists last_in_night time   not null default '22:00';
alter table public.settings add column if not exists break_from   time    not null default '12:00';
alter table public.settings add column if not exists break_to     time    not null default '13:00';
alter table public.settings add column if not exists late_grace   int     not null default 30;
update public.settings set daily_rate = 76.67 where daily_rate = 76.66;

-- ---------- صلاحيات الإدارة: رئيس، مدير تنفيذي، مشرف ميدان، محاسب ----------
alter table public.staff drop constraint if exists staff_role_check;
update public.staff set role = 'exec' where role = 'admin';
alter table public.staff add constraint staff_role_check check (role in ('owner','exec','supervisor','accountant'));
alter table public.staff add column if not exists projects bigint[];
alter table public.staff add column if not exists active boolean not null default true;

alter table public.staff_invites drop constraint if exists staff_invites_role_check;
update public.staff_invites set role = 'exec' where role = 'admin';
alter table public.staff_invites alter column role set default 'exec';
alter table public.staff_invites add constraint staff_invites_role_check check (role in ('exec','supervisor','accountant'));
alter table public.staff_invites add column if not exists projects bigint[];

create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as
$$ select role from staff where id = auth.uid() and active $$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active) $$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role = 'owner') $$;
create or replace function public.is_mgr() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role in ('owner','exec')) $$;
create or replace function public.can_money() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role in ('owner','exec','accountant')) $$;

-- ---------- الشفتات لكل مشروع ----------
create table if not exists public.shifts (
  id         bigint generated always as identity primary key,
  project_id bigint references public.projects(id) on delete cascade,
  name       text not null,
  kind       text not null default 'day' check (kind in ('day','night')),
  start_t    time not null default '05:00',
  end_t      time not null default '18:30',
  last_in    time not null default '09:00',     -- آخر وقت لتسجيل البداية
  break_from time,
  break_to   time,
  active     boolean not null default true
);

-- ---------- الأوفر تايم المعتمد لكل مشروع ----------
create table if not exists public.ot_windows (
  id         bigint generated always as identity primary key,
  project_id bigint references public.projects(id) on delete cascade,
  from_day   date not null,
  to_day     date not null,
  until_t    time,
  note       text,
  created_at timestamptz not null default now()
);

-- ---------- المعدات ----------
alter table public.equipment add column if not exists plate  text;
alter table public.equipment add column if not exists status text not null default 'ok';
alter table public.equipment add column if not exists broken_note text;
alter table public.equipment drop constraint if exists equipment_status_check;
alter table public.equipment add constraint equipment_status_check check (status in ('ok','broken'));

-- ---------- العمال والأكواد ----------
alter table public.codes add column if not exists login       text;
alter table public.codes add column if not exists shift_id    bigint references public.shifts(id) on delete set null;
alter table public.codes add column if not exists profession  text;
alter table public.codes add column if not exists terms_at    timestamptz;
alter table public.codes add column if not exists profile_done boolean not null default false;
alter table public.codes add column if not exists start_date  date;      -- أول يوم عمل فعلي
alter table public.codes add column if not exists stop_date   date;      -- آخر يوم عمل (إيقاف)
alter table public.codes add column if not exists stop_reason text;
alter table public.codes add column if not exists temp_equipment text;   -- تحويل لمعدة أخرى ليوم واحد
alter table public.codes add column if not exists temp_day    date;
alter table public.codes add column if not exists late_ok_day date;      -- سماح بالتسجيل المتأخر ليوم واحد
update public.codes set login = code where login is null;
create unique index if not exists codes_login_uq on public.codes(login);
alter table public.codes drop constraint if exists codes_status_check;
alter table public.codes add constraint codes_status_check check (status in ('free','active','locked','cancelled'));
-- كل معدة: سائق واحد للنهار وسائق واحد لليل فقط
-- لو فيه أكثر من عامل على نفس المعدة ونفس الفترة: يبقى الأول ويُفك ربط الباقين (تعيدهم من لوحة الإدارة)
create table if not exists public._unassigned (code text, equipment_id text, shift text, at timestamptz default now());
insert into public._unassigned(code, equipment_id, shift)
  select c.code, c.equipment_id, c.shift from public.codes c
  where c.status = 'active' and c.equipment_id is not null
    and exists (select 1 from public.codes d where d.status = 'active' and d.equipment_id = c.equipment_id and d.shift is not distinct from c.shift and d.code < c.code);
update public.codes c set equipment_id = null
  where c.status = 'active' and c.equipment_id is not null
    and exists (select 1 from public.codes d where d.status = 'active' and d.equipment_id = c.equipment_id and d.shift is not distinct from c.shift and d.code < c.code);
alter table public._unassigned enable row level security;
create unique index if not exists codes_eq_shift_uq on public.codes(equipment_id, shift)
  where status = 'active' and equipment_id is not null;

-- ---------- الحضور ----------
alter table public.attendance add column if not exists meter_in   numeric;
alter table public.attendance add column if not exists meter_out  numeric;
alter table public.attendance add column if not exists ot_claim   boolean not null default false;
alter table public.attendance add column if not exists ot_status  text check (ot_status in ('approved','rejected'));
alter table public.attendance add column if not exists out_reason text;
alter table public.attendance add column if not exists shift_id   bigint;

-- ---------- التوقفات: صورة أو فيديو ----------
alter table public.stops add column if not exists media_path text;

-- ---------- الأعذار (يوم ناقص / غياب / مرض) ----------
create table if not exists public.excuses (
  id          bigint generated always as identity primary key,
  code        text not null references public.codes(code) on delete cascade,
  day         date not null,
  kind        text not null check (kind in ('short','absent','sick')),
  text        text,
  voice_path  text,
  report_path text,                       -- التقرير الطبي
  decision    text not null default 'pending' check (decision in ('pending','full','p75','half','custom','reject')),
  amount      numeric,
  note        text,
  proof_path  text,
  decided_by  uuid,
  decided_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (code, day)
);

-- ---------- الإجازات ----------
create table if not exists public.leaves (
  id         bigint generated always as identity primary key,
  code       text not null references public.codes(code) on delete cascade,
  kind       text not null default 'annual' check (kind in ('annual','paid','unpaid')),
  from_day   date not null,
  to_day     date,
  status     text not null default 'approved' check (status in ('requested','approved','rejected','ended')),
  prev_equipment text,
  note       text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- التماشيط ----------
create table if not exists public.payslips (
  code         text not null references public.codes(code) on delete cascade,
  month        text not null check (month ~ '^\d{4}-\d{2}$'),
  status       text not null default 'draft' check (status in ('draft','approved')),
  final_amount numeric,
  final_reason text,
  rating       text,
  approved_by  uuid,
  approved_at  timestamptz,
  primary key (code, month)
);
create table if not exists public.payslip_items (
  id         bigint generated always as identity primary key,
  code       text not null references public.codes(code) on delete cascade,
  month      text not null,
  kind       text not null check (kind in ('bonus','deduction','advance')),
  amount     numeric not null check (amount > 0),
  reason     text not null,
  proof_path text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- أرشيف الوثائق (لا يُحذف القديم) ----------
create table if not exists public.documents (
  id          bigint generated always as identity primary key,
  code        text not null references public.codes(code) on delete cascade,
  kind        text not null check (kind in ('iqama','license','medical','other')),
  path        text,
  expiry      date,
  uploaded_by uuid default auth.uid(),
  created_at  timestamptz not null default now()
);

-- ---------- سجل التعديلات (لا يُحذف) ----------
create table if not exists public.audit (
  id      bigint generated always as identity primary key,
  tbl     text not null,
  row_key text,
  action  text not null,
  data    jsonb,
  by_uid  uuid,
  by_name text,
  at      timestamptz not null default now()
);

create index if not exists exc_day_idx on public.excuses(day);
create index if not exists leaves_code_idx on public.leaves(code);
create index if not exists audit_at_idx on public.audit(at desc);

-- =====================================================================
--  الدوال
-- =====================================================================

-- شفت العامل (من شفت المشروع، أو الافتراضي من الإعدادات)
create or replace function public.shift_of(p_code text)
returns table(kind text, start_t time, end_t time, last_in time, break_from time, break_to time)
language sql stable security definer set search_path = public as $$
  select coalesce(sh.kind, c.shift),
         coalesce(sh.start_t, case when c.shift = 'night' then st.night_start else st.day_start end),
         coalesce(sh.end_t,   case when c.shift = 'night' then st.night_end   else st.day_end   end),
         coalesce(sh.last_in, case when c.shift = 'night' then st.last_in_night else st.last_in_day end),
         case when sh.id is not null then sh.break_from when c.shift = 'night' then null else st.break_from end,
         case when sh.id is not null then sh.break_to   when c.shift = 'night' then null else st.break_to   end
  from codes c cross join settings st left join shifts sh on sh.id = c.shift_id
  where c.code = p_code and st.id = 1
$$;

-- تسجيل العامل: يربط الحساب بكود الدخول (login)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  dom text; c text; r text; pj bigint[];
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
      r := 'owner';
    else
      delete from staff_invites where email = lower(new.email) returning role, projects into r, pj;
      if r is null then raise exception 'هذا البريد غير مدعو للوحة الإدارة'; end if;
    end if;
    insert into staff(id, email, name, role, projects)
    values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), r, pj);
  end if;
  return new;
end $$;

-- كود دخول جديد: القديم يتوقف فوراً والجهاز القديم يُفك ربطه
create or replace function public.new_login(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare x text;
begin
  if not is_mgr() then raise exception 'للرئيس والمدير التنفيذي فقط'; end if;
  if (select status from codes where code = p_code) = 'cancelled' then raise exception 'الكود ملغى نهائياً'; end if;
  loop
    x := (floor(random() * 90000000) + 10000000)::bigint::text;
    exit when not exists (select 1 from codes where code = x or login = x);
  end loop;
  update codes set login = x, user_id = null where code = p_code;
  insert into code_log(code, action, detail, by_uid) values (p_code, 'new_login', null, auth.uid());
  return x;
end $$;

-- إنشاء أكواد إضافية
create or replace function public.add_codes(n int) returns int
language plpgsql security definer set search_path = public as $$
declare x text; k int := 0;
begin
  if not is_mgr() then raise exception 'للرئيس والمدير التنفيذي فقط'; end if;
  while k < least(n, 100) loop
    x := (floor(random() * 90000000) + 10000000)::bigint::text;
    if not exists (select 1 from codes where code = x or login = x) then
      insert into codes(code, login) values (x, x); k := k + 1;
    end if;
  end loop;
  return k;
end $$;

-- العامل يكمل بياناته بنفسه (مع التحقق)
create or replace function public.worker_profile(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare c text := my_code(); idn text := p->>'iqama_no'; ph text := p->>'phone';
begin
  if c is null then raise exception 'غير مصرح'; end if;
  if idn is not null and idn !~ '^[12][0-9]{9}$' then raise exception 'رقم الهوية/الإقامة غير صحيح'; end if;
  if ph is not null and ph !~ '^05[0-9]{8}$' then raise exception 'رقم الجوال غير صحيح'; end if;
  update codes set
    name        = coalesce(nullif(trim(p->>'name'),''), name),
    iqama_no    = coalesce(idn, iqama_no),
    phone       = coalesce(ph, phone),
    nationality = coalesce(nullif(p->>'nationality',''), nationality),
    profession  = coalesce(nullif(p->>'profession',''), profession),
    iqama_exp   = coalesce(nullif(p->>'iqama_exp','')::date, iqama_exp),
    license_exp = coalesce(nullif(p->>'license_exp','')::date, license_exp),
    lang        = coalesce(nullif(p->>'lang',''), lang),
    terms_at    = case when (p->>'terms')::boolean then coalesce(terms_at, now()) else terms_at end,
    profile_done = case when (p->>'done')::boolean then true else profile_done end
  where code = c;
end $$;

-- =====================================================================
--  الحماية (Triggers)
-- =====================================================================

create or replace function public.att_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record; c record; s record; lt time; op time;
begin
  if is_staff() then
    new.edited_by := auth.uid();
    if tg_op = 'INSERT' and new.status is null then new.status := 'manual'; end if;
    if tg_op = 'UPDATE' and new.ot_status is distinct from old.ot_status and not is_mgr() then
      raise exception 'اعتماد الأوفر تايم للرئيس والمدير التنفيذي فقط';
    end if;
  else
    select * into c from codes where code = my_code();
    if c.code is null then raise exception 'غير مصرح'; end if;
    new.code := c.code;
    if tg_op = 'INSERT' then
      new.status := 'present';
      new.in_at := clamp_time(new.in_at);
      new.day := (new.in_at at time zone 'Asia/Riyadh')::date;
      if c.shift = 'night' and extract(hour from new.in_at at time zone 'Asia/Riyadh') < 12 then
        new.day := new.day - 1;
      end if;
      -- نافذة التسجيل: من قبل الدوام بساعتين إلى آخر وقت للتسجيل
      select * into s from shift_of(c.code);
      lt := (new.in_at at time zone 'Asia/Riyadh')::time;
      op := s.start_t - interval '2 hours';
      if c.late_ok_day is distinct from new.day then
        if (op <= s.last_in and not (lt between op and s.last_in))
           or (op > s.last_in and not (lt >= op or lt <= s.last_in)) then
          raise exception 'التسجيل مغلق الآن. وقت التسجيل من % إلى %', to_char(op,'HH24:MI'), to_char(s.last_in,'HH24:MI');
        end if;
      end if;
      new.shift := s.kind;
      new.shift_id := c.shift_id;
      new.project_id := coalesce(new.project_id, c.project_id);
      new.equipment_id := case when c.temp_day = new.day and c.temp_equipment is not null then c.temp_equipment else c.equipment_id end;
      if exists (select 1 from equipment where id = new.equipment_id and status = 'broken')
         and not (c.temp_day = new.day) then
        new.equipment_id := null;
      end if;
      new.out_at := null; new.out_photo := null; new.photo_ok := null; new.note := null;
      new.ot_status := null; new.meter_out := null; new.out_reason := null;
      if new.in_photo is null then raise exception 'السيلفي إلزامي'; end if;
      update codes set start_date = new.day where code = c.code and start_date is null;
    else
      new.code := old.code; new.day := old.day; new.shift := old.shift; new.status := old.status;
      new.in_at := old.in_at; new.in_photo := old.in_photo; new.in_lat := old.in_lat;
      new.in_lng := old.in_lng; new.project_id := old.project_id; new.photo_ok := old.photo_ok;
      new.note := old.note; new.edited_by := old.edited_by; new.equipment_id := old.equipment_id;
      new.meter_in := old.meter_in; new.ot_status := old.ot_status; new.shift_id := old.shift_id;
      if old.out_at is not null then
        new.out_at := old.out_at; new.out_photo := old.out_photo; new.meter_out := old.meter_out;
        new.out_lat := old.out_lat; new.out_lng := old.out_lng; new.out_reason := old.out_reason;
      elsif new.out_at is not null then
        new.out_at := greatest(clamp_time(new.out_at), old.in_at);
        if new.out_photo is null and coalesce(new.out_reason,'') <> 'sick' then raise exception 'السيلفي إلزامي'; end if;
        if new.meter_out is not null and old.meter_in is not null and new.meter_out < old.meter_in then
          raise exception 'قراءة العداد في النهاية أقل من البداية';
        end if;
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

create or replace function public.stop_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    new.code := my_code();
    if new.code is null then raise exception 'غير مصرح'; end if;
    new.started_at := clamp_time(new.started_at);
    new.day := coalesce((select day from attendance where code = new.code and out_at is null order by day desc limit 1),
                        (new.started_at at time zone 'Asia/Riyadh')::date);
    new.ended_at := null;
    new.decision := 'pending'; new.decision_note := null; new.decided_by := null; new.decided_at := null;
    if new.reason in ('brk','flat') and new.media_path is null then raise exception 'صوّر العطل (صورة أو فيديو)'; end if;
    if new.voice_path is null and coalesce(trim(new.note),'') = '' and new.media_path is null then
      raise exception 'اكتب السبب أو سجّله بصوتك';
    end if;
  else
    new.code := old.code; new.day := old.day; new.reason := old.reason;
    new.started_at := old.started_at; new.voice_path := old.voice_path; new.note := old.note;
    new.media_path := old.media_path;
    new.decision := old.decision; new.decision_note := old.decision_note;
    new.decided_by := old.decided_by; new.decided_at := old.decided_at;
    if old.ended_at is not null then new.ended_at := old.ended_at;
    elsif new.ended_at is not null then new.ended_at := greatest(clamp_time(new.ended_at), old.started_at);
    end if;
  end if;
  return new;
end $$;

create or replace function public.exc_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if is_staff() then
    if tg_op = 'UPDATE' and (new.decision, new.amount) is distinct from (old.decision, old.amount) then
      if not is_mgr() then raise exception 'قرار العذر للرئيس والمدير التنفيذي فقط'; end if;
      if new.decision = 'custom' and new.amount is null then raise exception 'اكتب المبلغ'; end if;
      new.decided_by := case when new.decision = 'pending' then null else auth.uid() end;
      new.decided_at := case when new.decision = 'pending' then null else now() end;
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.code := my_code();
    if new.code is null then raise exception 'غير مصرح'; end if;
    if new.day > (now() at time zone 'Asia/Riyadh')::date or new.day < (now() at time zone 'Asia/Riyadh')::date - 7 then
      raise exception 'تاريخ غير صحيح';
    end if;
    new.decision := 'pending'; new.amount := null; new.note := null; new.proof_path := null;
    new.decided_by := null; new.decided_at := null;
    if new.voice_path is null and coalesce(trim(new.text),'') = '' then raise exception 'اكتب العذر أو سجّله بصوتك'; end if;
  else
    new.code := old.code; new.day := old.day; new.kind := old.kind;
    new.decision := old.decision; new.amount := old.amount; new.note := old.note; new.proof_path := old.proof_path;
    new.decided_by := old.decided_by; new.decided_at := old.decided_at;
    if old.decision <> 'pending' then new.text := old.text; new.voice_path := old.voice_path; end if;
  end if;
  return new;
end $$;
drop trigger if exists exc_guard on public.excuses;
create trigger exc_guard before insert or update on public.excuses
  for each row execute function public.exc_guard();

create or replace function public.leave_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if not is_staff() then
    if tg_op <> 'INSERT' then raise exception 'غير مصرح'; end if;
    select * into c from codes where code = my_code();
    if c.code is null then raise exception 'غير مصرح'; end if;
    if not c.sponsored then raise exception 'الإجازة السنوية لعمالة الكفالة فقط'; end if;
    new.code := c.code; new.kind := 'annual'; new.status := 'requested'; new.prev_equipment := null;
    new.from_day := (now() at time zone 'Asia/Riyadh')::date + 1; new.to_day := null;
    return new;
  end if;
  -- عند اعتماد الإجازة السنوية: القلاب يصير شاغر
  if new.kind = 'annual' and new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
    select equipment_id into new.prev_equipment from codes where code = new.code;
    update codes set equipment_id = null where code = new.code;
  end if;
  return new;
end $$;
drop trigger if exists leave_guard on public.leaves;
create trigger leave_guard before insert or update on public.leaves
  for each row execute function public.leave_guard();

create or replace function public.code_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if tg_op = 'INSERT' then
    new.login := coalesce(new.login, new.code);
    return new;
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' then raise exception 'الكود ملغى نهائياً ولا يُستخدم'; end if;
  if is_staff() and not is_mgr() and ((new.status, new.login, new.salary) is distinct from (old.status, old.login, old.salary)) then
    raise exception 'هذا الإجراء للرئيس والمدير التنفيذي فقط';
  end if;
  if new.shift_id is distinct from old.shift_id and new.shift_id is not null then
    select kind into k from shifts where id = new.shift_id;
    new.shift := coalesce(k, new.shift);
  end if;
  if new.status is distinct from old.status then
    if new.status = 'active' and old.status = 'free' then new.assigned_at := now(); end if;
    if new.status = 'cancelled' then new.user_id := null; new.equipment_id := null; end if;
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
create trigger code_audit before insert or update on public.codes
  for each row execute function public.code_audit();

-- سجل التعديلات العام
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
  if tg_table_name in ('payslips','payslip_items','excuses','leaves','attendance','advances','documents') then
    k := coalesce(n->>'code', o->>'code') || ':' || coalesce(n->>'id', o->>'id', n->>'month', o->>'month', '');
  end if;
  insert into audit(tbl, row_key, action, data, by_uid, by_name)
  values (tg_table_name, k, lower(tg_op), d, auth.uid(), (select coalesce(name, email) from staff where id = auth.uid()));
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['codes','equipment','excuses','leaves','payslips','payslip_items','advances',
    'attendance','shifts','ot_windows','staff','staff_invites','settings','projects','stops','worker_bank','documents'] loop
    execute format('drop trigger if exists audit_trg on public.%I', t);
    execute format('create trigger audit_trg after insert or update or delete on public.%I for each row execute function public.audit_fn()', t);
  end loop;
end $$;

-- =====================================================================
--  سياسات الصلاحيات (RLS)
-- =====================================================================
alter table public.shifts        enable row level security;
alter table public.ot_windows    enable row level security;
alter table public.excuses       enable row level security;
alter table public.leaves        enable row level security;
alter table public.payslips      enable row level security;
alter table public.payslip_items enable row level security;
alter table public.documents     enable row level security;
alter table public.audit         enable row level security;

do $$ declare t text; begin
  foreach t in array array['shifts','ot_windows','excuses','leaves','payslips','payslip_items','documents','audit',
    'codes','staff','staff_invites','advances','settings'] loop
    execute format('drop policy if exists p_read on public.%I', t);
    execute format('drop policy if exists p_write on public.%I', t);
    execute format('drop policy if exists p_ins on public.%I', t);
    execute format('drop policy if exists p_upd on public.%I', t);
    execute format('drop policy if exists p_del on public.%I', t);
  end loop;
end $$;

create policy p_read  on public.settings for select to authenticated using (true);
create policy p_upd   on public.settings for update to authenticated using (is_mgr()) with check (is_mgr());

create policy p_read  on public.shifts     for select to authenticated using (true);
create policy p_write on public.shifts     for all    to authenticated using (is_mgr()) with check (is_mgr());
create policy p_read  on public.ot_windows for select to authenticated using (true);
create policy p_write on public.ot_windows for all    to authenticated using (is_mgr()) with check (is_mgr());

create policy p_read on public.codes for select to authenticated using (is_staff() or code = my_code());
create policy p_upd  on public.codes for update to authenticated using (is_staff()) with check (is_staff());
create policy p_ins  on public.codes for insert to authenticated with check (is_mgr());

create policy p_read  on public.staff         for select to authenticated using (is_staff());
create policy p_upd   on public.staff         for update to authenticated using (is_mgr() and role <> 'owner') with check (is_mgr() and role <> 'owner');
create policy p_del   on public.staff         for delete to authenticated using (is_owner() and role <> 'owner');
create policy p_read  on public.staff_invites for select to authenticated using (is_staff());
create policy p_write on public.staff_invites for all    to authenticated using (is_mgr()) with check (is_mgr());

create policy p_read on public.excuses for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.excuses for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.excuses for update to authenticated using (is_staff() or code = my_code());

create policy p_read on public.leaves for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.leaves for insert to authenticated with check (is_staff() or my_code() is not null);
create policy p_upd  on public.leaves for update to authenticated using (is_staff());
create policy p_del  on public.leaves for delete to authenticated using (is_mgr());

create policy p_read  on public.payslips      for select to authenticated using (can_money());
create policy p_write on public.payslips      for all    to authenticated using (can_money()) with check (can_money());
create policy p_read  on public.payslip_items for select to authenticated using (can_money());
create policy p_write on public.payslip_items for all    to authenticated using (can_money()) with check (can_money());

create policy p_read on public.advances for select to authenticated using (can_money() or code = my_code());
create policy p_ins  on public.advances for insert to authenticated with check (can_money() or my_code() is not null);
create policy p_upd  on public.advances for update to authenticated using (can_money());
create policy p_del  on public.advances for delete to authenticated using (is_mgr());

create policy p_read on public.documents for select to authenticated using (is_staff() or code = my_code());
create policy p_ins  on public.documents for insert to authenticated with check (is_staff() or code = my_code());

create policy p_read on public.audit for select to authenticated using (is_mgr());

-- ---------- التخزين: صور + فيديو + PDF حتى 25MB ----------
update storage.buckets set file_size_limit = 26214400,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/wav','audio/x-m4a',
                             'video/webm','video/mp4','video/quicktime','video/3gpp','application/pdf']
where id = 'media';

-- ---------- صلاحيات الجداول ----------
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;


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


-- ===== التحديث الرابع: مواعيد الصيانة =====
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

select 'تم التحديث الرابع بنجاح ✅' as result,
  coalesce((select 'انفك ربط هؤلاء من المعدة لأن معهم عامل ثاني بنفس الفترة: ' || string_agg(code || ' ← ' || equipment_id, '، ') from public._unassigned), '') as note;
