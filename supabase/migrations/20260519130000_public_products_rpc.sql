create or replace function public.list_public_products()
returns setof public.products
language sql
security definer
set search_path = public
as $$
  select *
  from public.products
  where coalesce(is_active, true) = true
    and coalesce(status, 'published') = 'published';
$$;

grant execute on function public.list_public_products() to anon, authenticated;
