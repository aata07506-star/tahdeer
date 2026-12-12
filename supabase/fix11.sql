-- =====================================================================
-- التحديث الحادي عشر: لا يضيع تسجيل حضور العامل
-- قبل: إذا وصل تسجيل العامل خارج وقت التسجيل (مثلاً الجوال كان بدون نت، أو الشفت تغيّر)
--       كان يُرفض ويضيع. الحين يُقبل ويظهر للإدارة في التنبيهات «سجّل خارج وقت التسجيل».
-- آمن للتشغيل أكثر من مرة. لا يغيّر أي بيانات.
-- =====================================================================
create or replace function public.att_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record; c record; s record; lt time; op time; outwin boolean := false;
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
          -- كان يرفض التسجيل ويضيع الحضور. الحين يقبله ويعلّم عليه للإدارة
          outwin := true;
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
      if outwin then
        new.note := 'سجّل خارج وقت التسجيل (' || to_char(lt,'HH24:MI') || ') — وقت التسجيل من ' || to_char(op,'HH24:MI') || ' إلى ' || to_char(s.last_in,'HH24:MI');
      end if;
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

drop trigger if exists att_guard on public.attendance;
create trigger att_guard before insert or update on public.attendance
  for each row execute function public.att_guard();

select 'تم التحديث الحادي عشر بنجاح ✅ — تسجيل الحضور ما يضيع' as result;
