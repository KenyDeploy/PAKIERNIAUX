begin;

-- Existing ownership policies continue to control access to the parent rows.
do $$
declare
  item record;
  command text;
  name text;
begin
  for item in select * from (values
    ('plan_exercises', 'catalogue reference', 'exists (select 1 from public.exercises e where e.id = exercise_id and (e.user_id is null or e.user_id = (select auth.uid())))'),
    ('workout_sets', 'catalogue reference', 'exists (select 1 from public.exercises e where e.id = exercise_id and (e.user_id is null or e.user_id = (select auth.uid())))'),
    ('workouts', 'plan reference', 'plan_id is null or exists (select 1 from public.workout_plans p where p.id = plan_id and p.user_id = (select auth.uid()))'),
    ('training_days', 'workout reference', 'workout_id is null or exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))')
  ) as rules(table_name, label, check_sql) loop
    foreach command in array array['insert', 'update'] loop
      name := 'Pakiernia ' || item.label || ' ' || command;
      execute pg_catalog.format('drop policy if exists %I on public.%I', name, item.table_name);
      execute pg_catalog.format('create policy %I on public.%I as restrictive for %s to authenticated with check (%s)',
        name, item.table_name, command, item.check_sql);
    end loop;
  end loop;
end;
$$;
commit;
