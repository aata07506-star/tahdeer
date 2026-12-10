-- التحديث التاسع: إضافة لغة البشتو (ps) لتطبيق العمال
do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.codes'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%lang%'
  loop
    execute format('alter table public.codes drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.codes add constraint codes_lang_check check (lang in ('ar','en','ur','ps'));

select 'تم التحديث التاسع بنجاح ✅ — أُضيفت لغة البشتو' as result;
