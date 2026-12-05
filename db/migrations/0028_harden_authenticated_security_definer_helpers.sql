-- Harden SECURITY DEFINER helpers that are intentionally callable by authenticated users.
-- Qualify every relation and pin search_path to pg_catalog to prevent object shadowing.
begin;

create or replace function public.create_business(
  p_slug text,
  p_name text,
  p_category text,
  p_timezone text default 'America/Santo_Domingo'
) returns public.businesses
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_business public.businesses;
begin
  if v_user is null then
    raise exception 'autenticacion_requerida';
  end if;

  insert into public.businesses (slug, name, category, timezone)
  values (lower(trim(p_slug)), trim(p_name), trim(p_category), p_timezone)
  returning * into v_business;

  insert into public.business_members (business_id, user_id, role)
  values (v_business.id, v_user, 'owner');

  insert into public.business_settings (business_id)
  values (v_business.id);

  return v_business;
end
$function$;

create or replace function public.is_manager(bid uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1 from public.business_members
    where business_id = bid
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  )
$function$;

create or replace function public.is_member(bid uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1 from public.business_members
    where business_id = bid and user_id = auth.uid()
  )
$function$;

create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1 from public.users
    where id = auth.uid() and platform_role = 'superadmin'
  )
$function$;

revoke all on function public.create_business(text, text, text, text) from public, anon;
revoke all on function public.is_manager(uuid) from public, anon;
revoke all on function public.is_member(uuid) from public, anon;
revoke all on function public.is_superadmin() from public, anon;

grant execute on function public.create_business(text, text, text, text) to authenticated, service_role;
grant execute on function public.is_manager(uuid) to authenticated, service_role;
grant execute on function public.is_member(uuid) to authenticated, service_role;
grant execute on function public.is_superadmin() to authenticated, service_role;

commit;