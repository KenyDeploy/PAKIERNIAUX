begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pakiernia-progress', 'pakiernia-progress', false, 256000, array['image/jpeg'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.pakiernia_progress_upload_allowed(object_name text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or (storage.foldername(object_name))[1] is distinct from account_id::text then
    return false;
  end if;
  if pg_catalog.array_length(storage.foldername(object_name), 1) is distinct from 2 or
    (storage.foldername(object_name))[2] !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or
    storage.filename(object_name) !~ '^[0-9a-f-]{36}\.jpg$' then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account_id::text, 942341));
  return (select count(*) from storage.objects where bucket_id = 'pakiernia-progress'
    and (storage.foldername(name))[1] = account_id::text) < 240;
end;
$$;
revoke all on function public.pakiernia_progress_upload_allowed(text) from public, anon, authenticated;
grant execute on function public.pakiernia_progress_upload_allowed(text) to authenticated;

drop policy if exists "Pakiernia private progress photo read" on storage.objects;
create policy "Pakiernia private progress photo read" on storage.objects for select to authenticated
  using (bucket_id = 'pakiernia-progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Pakiernia private progress photo insert" on storage.objects;
create policy "Pakiernia private progress photo insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'pakiernia-progress' and public.pakiernia_progress_upload_allowed(name));
drop policy if exists "Pakiernia private progress photo delete" on storage.objects;
create policy "Pakiernia private progress photo delete" on storage.objects for delete to authenticated
  using (bucket_id = 'pakiernia-progress' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
