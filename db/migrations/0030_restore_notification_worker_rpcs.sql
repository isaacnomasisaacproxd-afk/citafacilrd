-- Restore RPCs required by the Supabase cron notification worker in Sandbox.
-- Keep both functions service-role-only and pin all object resolution.
begin;

create or replace function public.business_plan(p_business uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog
as $function$
declare
  s public.subscriptions;
  pl public.subscription_plans;
  fr public.subscription_plans;
  ps public.platform_settings;
  ef public.subscription_plans;
  v_state text := 'active';
  v_end timestamptz;
  v_grace timestamptz;
  v_sub uuid;
begin
  select * into fr from public.subscription_plans where code = 'free';
  select * into ps from public.platform_settings where id;
  select * into s
  from public.subscriptions
  where business_id = p_business and status in ('active', 'past_due')
  order by created_at desc limit 1;

  if not found then
    pl := fr;
  else
    v_sub := s.id;
    v_end := s.current_period_end;
    select * into pl from public.subscription_plans where id = s.plan_id;
    if pl.code <> 'free' and v_end is not null then
      v_grace := v_end + pg_catalog.make_interval(days => coalesce(ps.grace_days, 7));
      if now() <= v_end then
        if v_end - now() <= pg_catalog.make_interval(days => coalesce(ps.warn_days, 7)) then
          v_state := 'expiring';
        end if;
      elsif now() <= v_grace then
        v_state := 'grace';
      else
        v_state := 'restricted';
      end if;
    end if;
  end if;

  ef := case when v_state = 'restricted' then fr else pl end;
  return pg_catalog.jsonb_build_object(
    'subscription_id', v_sub, 'plan_code', pl.code, 'plan_name', pl.name, 'state', v_state,
    'period_end', v_end, 'grace_until', v_grace, 'effective_code', ef.code,
    'max_employees', ef.max_employees, 'max_appointments_month', ef.max_appointments_month,
    'features', ef.features, 'price_dop', pl.price_dop, 'price_usd', pl.price_usd
  );
end
$function$;

create or replace function public.claim_notifications(p_limit integer default 25)
returns setof public.notifications
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  update public.notifications
     set status = 'failed', error = coalesce(error, 'max_intentos_agotados')
   where status = 'queued' and channel = 'email' and attempts >= 5
     and (locked_until is null or locked_until < now());

  return query
  with claimed as (
    update public.notifications n
       set attempts = n.attempts + 1,
           locked_until = now() + interval '10 minutes'
     where n.id in (
       select id
       from public.notifications
       where status = 'queued' and channel = 'email' and scheduled_for <= now()
         and (locked_until is null or locked_until < now()) and attempts < 5
       order by scheduled_for
       limit greatest(1, least(coalesce(p_limit, 25), 100))
       for update skip locked
     )
     returning n.*
  )
  select * from claimed;
end
$function$;

revoke all on function public.business_plan(uuid) from public, anon, authenticated;
revoke all on function public.claim_notifications(integer) from public, anon, authenticated;
grant execute on function public.business_plan(uuid) to service_role;
grant execute on function public.claim_notifications(integer) to service_role;

commit;