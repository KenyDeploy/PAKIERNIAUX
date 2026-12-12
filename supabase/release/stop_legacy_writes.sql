-- Apply immediately before promoting the revised client to the production domain.
begin;
revoke all on public.user_data from public, anon, authenticated;
grant select on public.user_data to authenticated;
commit;
