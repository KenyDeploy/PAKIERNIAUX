begin;

alter table public.user_data add column if not exists revision bigint not null default 0;
revoke all on public.user_data from public, anon, authenticated;
grant select on public.user_data to authenticated;

create or replace function public.pakiernia_save(expected_revision bigint, changed jsonb, removed text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  current_revision bigint;
  current_data jsonb;
begin
  if account_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if expected_revision is null or expected_revision < 0 or changed is null
      or pg_catalog.jsonb_typeof(changed) <> 'object' or removed is null then
    raise exception 'invalid synchronization patch' using errcode = '22023';
  end if;

  insert into public.user_data (user_id) values (account_id)
    on conflict (user_id) do nothing;
  select data, revision into strict current_data, current_revision
    from public.user_data where user_id = account_id for update;
  if expected_revision <> current_revision then
    return pg_catalog.jsonb_build_object('ok', false, 'revision', current_revision, 'data', current_data);
  end if;
  if changed = '{}'::jsonb and pg_catalog.cardinality(removed) = 0 then
    return pg_catalog.jsonb_build_object('ok', true, 'revision', current_revision);
  end if;

  update public.user_data
    set data = (current_data - removed) || changed, revision = current_revision + 1, updated_at = pg_catalog.now()
    where user_id = account_id;
  return pg_catalog.jsonb_build_object('ok', true, 'revision', current_revision + 1);
end;
$$;

revoke all on function public.pakiernia_save(bigint, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.pakiernia_save(bigint, jsonb, text[]) to authenticated;
commit;
