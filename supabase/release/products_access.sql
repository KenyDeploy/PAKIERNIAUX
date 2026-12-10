-- Run only after verifying ownership and legitimate clients of the legacy products feed.
-- Choose the visibility explicitly in the same SQL session.
-- SET pakiernia.products_visibility = 'private'; -- management/service clients only
-- SET pakiernia.products_visibility = 'public_read'; -- confirmed public catalogue
begin;
do $$
begin
  if coalesce(current_setting('pakiernia.products_visibility', true), '') not in ('private', 'public_read') then
    raise exception 'Confirm the products consumers and visibility before applying this change';
  end if;
  if to_regclass('public.products') is null then
    raise exception 'The expected legacy products table is missing';
  end if;
  alter table public.products enable row level security;
  revoke all on public.products from public, anon, authenticated;
  drop policy if exists "confirmed public catalogue read" on public.products;
  if current_setting('pakiernia.products_visibility', true) = 'public_read' then
    grant select on public.products to anon, authenticated;
    create policy "confirmed public catalogue read" on public.products for select to anon, authenticated using (true);
  end if;
end;
$$;
commit;
