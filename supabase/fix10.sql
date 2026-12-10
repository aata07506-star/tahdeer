-- =====================================================================
-- التحديث العاشر: تطبيق الحسابات — المرحلة الأولى (الأساس)
-- القلابات وأنواعها، العقود والأقساط والسداد، أسعار المشاريع،
-- أنواع المصاريف، المصاريف بالصور، المخزون، إقفال الأشهر
-- لا حذف أبداً: الخطأ يتصحح بقيد عكسي، وكل شيء في سجل التعديلات
-- آمن للتشغيل أكثر من مرة
-- =====================================================================

-- ---------- الصلاحيات ----------
create or replace function public.is_acct() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role = 'accountant') $$;
-- يقرأ الحسابات: الرئيس والشريك والمحاسب والمدير التنفيذي
create or replace function public.acc_read() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role in ('owner','accountant','exec')) $$;
-- يدخل مصاريف وسداد: الرئيس والشريك والمحاسب
create or replace function public.acc_write() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from staff where id = auth.uid() and active and role in ('owner','accountant')) $$;

-- ---------- القلابات وأنواعها ----------
alter table public.equipment add column if not exists fleet text;          -- sany | xcmg | owner | temp | car | other
alter table public.equipment add column if not exists model text;          -- مثال: اكس سي ام جي 2025
alter table public.equipment add column if not exists owner_name text;     -- لقلابات الأشخاص
alter table public.equipment add column if not exists contract_id bigint;
alter table public.equipment add column if not exists inst_month numeric(12,2);  -- القسط الشهري على القلاب (شامل الضريبة)
alter table public.equipment add column if not exists in_general boolean not null default true; -- يتحمل نصيب من المصاريف العامة
alter table public.equipment add column if not exists acc_active boolean not null default true;
do $$ begin
  alter table public.equipment drop constraint if exists equipment_fleet_check;
  alter table public.equipment add constraint equipment_fleet_check check (fleet is null or fleet in ('sany','xcmg','owner','temp','car','other'));
end $$;

-- ---------- العقود والأقساط ----------
create table if not exists public.acc_contracts (
  id          bigint generated always as identity primary key,
  name        text not null,
  vendor      text,
  total       numeric(14,2) not null default 0,   -- قيمة العقد (شامل الضريبة)
  paid_before numeric(14,2) not null default 0,   -- المسدد قبل التطبيق
  alerts      boolean not null default true,      -- ينبّه ويحسب المتأخر
  note        text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
do $$ begin
  alter table public.equipment drop constraint if exists equipment_contract_fk;
  alter table public.equipment add constraint equipment_contract_fk foreign key (contract_id) references public.acc_contracts(id) on delete set null;
end $$;

create table if not exists public.acc_inst (            -- جدول الأقساط
  id          bigint generated always as identity primary key,
  contract_id bigint not null references public.acc_contracts(id),
  due         date not null,
  amount      numeric(14,2) not null check (amount > 0),
  note        text
);
create index if not exists acc_inst_c on public.acc_inst(contract_id, due);

create table if not exists public.acc_pay (             -- سداد الأقساط
  id          bigint generated always as identity primary key,
  contract_id bigint not null references public.acc_contracts(id),
  day         date not null,
  amount      numeric(14,2) not null,
  ref         text,
  photos      text[],
  note        text,
  rev_of      bigint unique references public.acc_pay(id),
  created_by  uuid default auth.uid(),
  by_name     text,
  created_at  timestamptz not null default now()
);
create index if not exists acc_pay_c on public.acc_pay(contract_id, day);

-- ---------- أسعار المشاريع (بالتاريخ) ----------
create table if not exists public.acc_prices (
  id          bigint generated always as identity primary key,
  project_id  bigint not null references public.projects(id),
  from_day    date not null,
  method      text not null default 'hour' check (method in ('hour','trip')),
  monthly     numeric(12,2),            -- بالساعة: السعر الشهري بدون ضريبة
  std_hours   numeric(6,2) not null default 10,
  std_days    int not null default 26,
  trip        numeric(12,2),            -- بالرد: سعر الرد
  daily       numeric(12,2),            -- بالرد: اليومية المضمونة (إذا فيه)
  vat         boolean not null default true,
  zakat       boolean not null default true,
  night_double boolean not null default true,
  friday_paid boolean not null default true,
  client      text,                     -- الشركة صاحبة المشروع
  on_client   text[],                   -- اللي على صاحب المشروع: housing, food, diesel, transport
  pay_days    int,                      -- مدة السداد بعد الفاتورة
  note        text,
  created_at  timestamptz not null default now(),
  unique (project_id, from_day)
);

-- ---------- أنواع المصاريف ----------
create table if not exists public.acc_cats (
  id      bigint generated always as identity primary key,
  name    text not null unique,
  grp     text not null,                -- يُحسب تحت (للتقارير)
  in_cost boolean not null default true,
  sort    int not null default 100,
  active  boolean not null default true
);
insert into public.acc_cats (name, grp, in_cost, sort) values
  ('ديزل','محروقات',true,10), ('بنزين','محروقات',true,11),
  ('زيت (شراء مباشر)','زيت',true,20), ('كفرات','كفرات',true,30),
  ('قطع غيار','صيانة وقطع',true,40), ('تلحيم وإصلاح','صيانة وقطع',true,41),
  ('غسيل','أخرى',true,50), ('مخالفات','أخرى',true,51), ('تأمين ورسوم مركبة','أخرى',true,52), ('أخرى','أخرى',true,59),
  ('مصاريف مكتب','مكتب',true,60), ('اتصالات وإنترنت','مكتب',true,61),
  ('رسوم عمالة وتأمين طبي','رسوم عمالة',true,70), ('سكن','سكن وإعاشة',true,75), ('إعاشة','سكن وإعاشة',true,76),
  ('رواتب','رواتب',false,80), ('سحبيات','سحبيات',false,81),
  ('أقساط','أقساط',false,85),
  ('شراء زيت للمخزون','مخزون',false,90), ('شراء كفرات','مخزون',false,91),
  ('تحويل داخلي','تحويل داخلي',false,99)
on conflict (name) do nothing;

-- ---------- المصاريف ----------
create table if not exists public.acc_exp (
  id         bigint generated always as identity primary key,
  day        date not null,
  inv_no     text,
  vendor     text,
  vat_no     text,
  descr      text not null,
  net        numeric(14,2) not null,        -- بدون ضريبة (هذا اللي يدخل في التكلفة)
  vat        numeric(14,2) not null default 0,
  total      numeric(14,2) not null,
  pay        text,                          -- طريقة الدفع
  cat_id     bigint not null references public.acc_cats(id),
  target     text not null check (target in ('eq','admin','maint','general','stock','owner','worker','internal')),
  person     text,                          -- اسم العامل (سحبية/راتب) أو صاحب القلاب (دين)
  worker_code text,
  item       text,                          -- للمخزون: كفر / زيت ...
  qty        numeric(12,2),
  photos     text[],
  note       text,
  src        text,                          -- مصدر الإدخال (مثال: استيراد نوفمبر صف 12)
  rev_of     bigint unique references public.acc_exp(id),
  created_by uuid default auth.uid(),
  by_name    text,
  created_at timestamptz not null default now()
);
create index if not exists acc_exp_day on public.acc_exp(day);
create table if not exists public.acc_exp_eq (          -- توزيع المصروف على القلابات / السيارات
  exp_id bigint not null references public.acc_exp(id),
  eq_id  text not null references public.equipment(id),
  amount numeric(14,2) not null,
  primary key (exp_id, eq_id)
);
create index if not exists acc_exp_eq_eq on public.acc_exp_eq(eq_id);

-- ---------- صرف المخزون ----------
create table if not exists public.acc_stock_out (
  id         bigint generated always as identity primary key,
  day        date not null,
  item       text not null,
  qty        numeric(12,2) not null,
  unit_price numeric(12,2) not null,        -- بدون ضريبة
  eq_id      text not null references public.equipment(id),
  detail     text,
  ref        text,
  rev_of     bigint unique references public.acc_stock_out(id),
  created_by uuid default auth.uid(),
  by_name    text,
  created_at timestamptz not null default now()
);

-- ---------- إقفال الأشهر ----------
create table if not exists public.acc_close (
  ym        text primary key,               -- 2026-11
  closed_by uuid default auth.uid(),
  by_name   text,
  at        timestamptz not null default now()
);
create or replace function public.acc_open(d date) returns boolean
language sql stable security definer set search_path = public as
$$ select not exists(select 1 from acc_close where ym = to_char(d, 'YYYY-MM')) $$;

-- ---------- اسم المدخل تلقائياً، ومنع الإدخال في شهر مقفل ----------
create or replace function public.acc_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
    new.by_name := (select coalesce(name, email) from staff where id = auth.uid());
  end if;
  if not acc_open(new.day) then raise exception 'شهر % مقفل. سجّل القيد في شهر مفتوح', to_char(new.day, 'YYYY-MM'); end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['acc_exp','acc_pay','acc_stock_out'] loop
    execute format('drop trigger if exists acc_stamp on public.%I', t);
    execute format('create trigger acc_stamp before insert on public.%I for each row execute function public.acc_stamp()', t);
  end loop;
end $$;
create or replace function public.acc_close_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.closed_by := auth.uid(); new.by_name := (select coalesce(name, email) from staff where id = auth.uid()); new.at := now();
  return new;
end $$;
drop trigger if exists acc_close_stamp on public.acc_close;
create trigger acc_close_stamp before insert on public.acc_close for each row execute function public.acc_close_stamp();

-- ---------- إدخال مصروف مع توزيعه (عملية واحدة) ----------
create or replace function public.acc_add_exp(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare nid bigint; s numeric := 0; x jsonb; n int := 0;
begin
  if not acc_write() then raise exception 'غير مسموح'; end if;
  if coalesce((p->>'total')::numeric, 0) <= 0 then raise exception 'المبلغ لازم يكون أكبر من صفر'; end if;
  if round((p->>'net')::numeric + coalesce((p->>'vat')::numeric, 0), 2) <> round((p->>'total')::numeric, 2) then
    raise exception 'المبلغ بدون ضريبة + الضريبة لازم يساوي الإجمالي';
  end if;
  insert into acc_exp (day, inv_no, vendor, vat_no, descr, net, vat, total, pay, cat_id, target, person, worker_code, item, qty, photos, note, src)
  values ((p->>'day')::date, nullif(p->>'inv_no',''), nullif(p->>'vendor',''), nullif(p->>'vat_no',''), p->>'descr',
          (p->>'net')::numeric, coalesce((p->>'vat')::numeric, 0), (p->>'total')::numeric, nullif(p->>'pay',''),
          (p->>'cat_id')::bigint, p->>'target', nullif(p->>'person',''), nullif(p->>'worker_code',''),
          nullif(p->>'item',''), nullif(p->>'qty','')::numeric,
          case when jsonb_typeof(p->'photos') = 'array' then array(select jsonb_array_elements_text(p->'photos')) end,
          nullif(p->>'note',''), nullif(p->>'src',''))
  returning id into nid;
  if p->>'target' = 'eq' then
    for x in select * from jsonb_array_elements(coalesce(p->'split', '[]'::jsonb)) loop
      insert into acc_exp_eq (exp_id, eq_id, amount) values (nid, x->>'eq', (x->>'amount')::numeric);
      s := s + (x->>'amount')::numeric; n := n + 1;
    end loop;
    if n = 0 then raise exception 'اختر القلاب أو السيارة'; end if;
    if abs(s - (p->>'net')::numeric) > 0.05 then raise exception 'مجموع التوزيع (%) لا يساوي المبلغ بدون ضريبة (%)', s, p->>'net'; end if;
  end if;
  return nid;
end $$;

-- ---------- القيد العكسي (بدل الحذف) ----------
create or replace function public.acc_reverse(p_tbl text, p_id bigint, p_why text) returns bigint
language plpgsql security definer set search_path = public as $$
declare nid bigint; o record; d date := (now() at time zone 'Asia/Riyadh')::date;
begin
  if not acc_write() then raise exception 'غير مسموح'; end if;
  if coalesce(trim(p_why), '') = '' then raise exception 'اكتب سبب الإلغاء'; end if;
  if p_tbl = 'exp' then
    select * into o from acc_exp where id = p_id;
    if o is null or o.rev_of is not null then raise exception 'القيد غير موجود'; end if;
    if exists(select 1 from acc_exp where rev_of = p_id) then raise exception 'هذا القيد ملغي من قبل'; end if;
    if not acc_open(o.day) and not is_mgr() then raise exception 'الشهر مقفل: الإلغاء للرئيس فقط'; end if;
    insert into acc_exp (day, inv_no, vendor, vat_no, descr, net, vat, total, pay, cat_id, target, person, worker_code, item, qty, note, rev_of)
    values (case when acc_open(o.day) then o.day else d end, o.inv_no, o.vendor, o.vat_no, 'إلغاء: ' || o.descr, -o.net, -o.vat, -o.total, o.pay,
            o.cat_id, o.target, o.person, o.worker_code, o.item, -o.qty, p_why, p_id)
    returning id into nid;
    insert into acc_exp_eq (exp_id, eq_id, amount) select nid, eq_id, -amount from acc_exp_eq where exp_id = p_id;
  elsif p_tbl = 'pay' then
    select * into o from acc_pay where id = p_id;
    if o is null or o.rev_of is not null then raise exception 'القيد غير موجود'; end if;
    if exists(select 1 from acc_pay where rev_of = p_id) then raise exception 'هذا القيد ملغي من قبل'; end if;
    if not acc_open(o.day) and not is_mgr() then raise exception 'الشهر مقفل: الإلغاء للرئيس فقط'; end if;
    insert into acc_pay (contract_id, day, amount, ref, note, rev_of)
    values (o.contract_id, case when acc_open(o.day) then o.day else d end, -o.amount, o.ref, p_why, p_id) returning id into nid;
  elsif p_tbl = 'stock' then
    select * into o from acc_stock_out where id = p_id;
    if o is null or o.rev_of is not null then raise exception 'القيد غير موجود'; end if;
    if exists(select 1 from acc_stock_out where rev_of = p_id) then raise exception 'هذا القيد ملغي من قبل'; end if;
    if not acc_open(o.day) and not is_mgr() then raise exception 'الشهر مقفل: الإلغاء للرئيس فقط'; end if;
    insert into acc_stock_out (day, item, qty, unit_price, eq_id, detail, ref, rev_of)
    values (case when acc_open(o.day) then o.day else d end, o.item, -o.qty, o.unit_price, o.eq_id, p_why, o.ref, p_id) returning id into nid;
  else raise exception 'نوع غير معروف';
  end if;
  return nid;
end $$;

-- ---------- الصلاحيات على الجداول ----------
do $$ declare t text; begin
  foreach t in array array['acc_contracts','acc_inst','acc_pay','acc_prices','acc_cats','acc_exp','acc_exp_eq','acc_stock_out','acc_close'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists p_read on public.%I', t);
    execute format('drop policy if exists p_ins on public.%I', t);
    execute format('drop policy if exists p_upd on public.%I', t);
    execute format('drop policy if exists p_del on public.%I', t);
    execute format('create policy p_read on public.%I for select to authenticated using (public.acc_read())', t);
    execute format('drop trigger if exists audit_trg on public.%I', t);
    execute format('create trigger audit_trg after insert or update or delete on public.%I for each row execute function public.audit_fn()', t);
  end loop;
end $$;
-- الإعدادات (العقود، جدول الأقساط، الأسعار، الأنواع): الرئيس والشريك فقط، بدون حذف
do $$ declare t text; begin
  foreach t in array array['acc_contracts','acc_inst','acc_prices','acc_cats'] loop
    execute format('create policy p_ins on public.%I for insert to authenticated with check (public.is_mgr())', t);
    execute format('create policy p_upd on public.%I for update to authenticated using (public.is_mgr()) with check (public.is_mgr())', t);
  end loop;
end $$;
-- السداد وصرف المخزون: الرئيس والشريك والمحاسب يضيفون فقط (لا تعديل ولا حذف)
create policy p_ins on public.acc_pay for insert to authenticated with check (public.acc_write() and rev_of is null);
create policy p_ins on public.acc_stock_out for insert to authenticated with check (public.acc_write() and rev_of is null);
-- المصاريف تنضاف من الدالة acc_add_exp فقط (عشان التوزيع يكون كامل)
-- إقفال الشهر: الرئيس والشريك فقط، وما ينفتح من التطبيق
create policy p_ins on public.acc_close for insert to authenticated with check (public.is_mgr());

-- المحاسب يقدر يقرأ القلابات والمشاريع والعمال (للاختيار)، والرئيس يعدّل بيانات القلاب
drop policy if exists p_acc_read on public.equipment;
create policy p_acc_read on public.equipment for select to authenticated using (public.acc_read());
drop policy if exists p_acc_read on public.projects;
create policy p_acc_read on public.projects for select to authenticated using (public.acc_read());

grant select, insert, update on public.acc_contracts, public.acc_inst, public.acc_pay, public.acc_prices, public.acc_cats,
  public.acc_exp, public.acc_exp_eq, public.acc_stock_out, public.acc_close to authenticated;
revoke delete on public.acc_contracts, public.acc_inst, public.acc_pay, public.acc_prices, public.acc_cats,
  public.acc_exp, public.acc_exp_eq, public.acc_stock_out, public.acc_close from authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.acc_add_exp(jsonb), public.acc_reverse(text, bigint, text) to authenticated;

-- صور الحسابات (مجلد acc) ما تنمسح مع تنظيف الصور القديمة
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
      and coalesce((storage.foldername(o.name))[1], '') <> 'acc'
    order by o.created_at
    limit 20000;
end $$;

select 'تم التحديث العاشر بنجاح ✅ — جداول تطبيق الحسابات جاهزة' as result;
