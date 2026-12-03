-- CitaFácil RD - 0016: ciclo de membresía con corte el día 29 (hora de Santo Domingo).
-- Aplicada en Supabase como migración "billing_cutoff_day_29". En febrero el corte es el último día del mes.
create or replace function public._days_in_month(p_day date) returns integer
language sql immutable
as $$ select extract(day from (date_trunc('month', p_day) + interval '1 month' - interval '1 day'))::integer $$;

create or replace function public.billing_period_end(p_base timestamptz, p_months integer) returns timestamptz
language plpgsql stable
set search_path = public, pg_temp
as $$
declare
  v_tz constant text := 'America/Santo_Domingo';
  v_local timestamp := (p_base at time zone 'America/Santo_Domingo');
  v_first date := date_trunc('month', (p_base at time zone 'America/Santo_Domingo'))::date;
  v_cut date;
begin
  v_cut := v_first + (least(29, public._days_in_month(v_first)) - 1);
  if v_local >= v_cut::timestamp then
    v_first := (v_first + interval '1 month')::date;
    v_cut := v_first + (least(29, public._days_in_month(v_first)) - 1);
  end if;
  -- cada mes pagado debe dar al menos 20 días de servicio: si falta menos, se usa el corte siguiente
  if (v_cut::timestamp - v_local) < interval '20 days' then
    v_first := (v_first + interval '1 month')::date;
  end if;
  v_first := (v_first + make_interval(months => greatest(p_months, 1) - 1))::date;
  v_cut := v_first + (least(29, public._days_in_month(v_first)) - 1);
  return (v_cut::timestamp) at time zone v_tz;
end $$;

create or replace function public._apply_subscription_payment(p_id uuid) returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare p subscription_payments; s subscriptions; v_new_end timestamptz; v_found boolean;
begin
  select * into p from subscription_payments where id = p_id for update;
  if not found or p.status <> 'verified' then return; end if;
  select * into s from subscriptions where business_id = p.business_id and status in ('active', 'past_due')
   order by created_at desc limit 1 for update;
  v_found := found;
  if v_found and s.plan_id = p.plan_id then
    v_new_end := billing_period_end(greatest(now(), coalesce(s.current_period_end, now())), p.months);
    update subscriptions set current_period_end = v_new_end, status = 'active' where id = s.id;
  else
    if v_found then update subscriptions set status = 'cancelled' where id = s.id; end if;
    v_new_end := billing_period_end(now(), p.months);
    insert into subscriptions (business_id, plan_id, status, current_period_start, current_period_end)
    values (p.business_id, p.plan_id, 'active', now(), v_new_end);
  end if;
  perform _enqueue_inapp(p.business_id, null, 'subscription_updated', 'inapp_sub:' || p.id,
    jsonb_build_object('months', p.months, 'period_end', v_new_end));
end $function$;

create or replace function public.business_needs_plan_choice(p_business uuid) returns boolean
language sql stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (select 1 from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
                      where s.business_id = p_business and p.code <> 'free')
     and not exists (select 1 from public.audit_logs a where a.business_id = p_business and a.action in ('switch_to_free', 'plan_chosen'))
$$;
revoke all on function public.business_needs_plan_choice(uuid) from public, anon, authenticated;
grant execute on function public.business_needs_plan_choice(uuid) to service_role;

-- Sin periodo de gracia; aviso desde el día 27 (2 días antes del corte del 29).
update public.platform_settings set grace_days = 0, warn_days = 2, updated_at = now() where id;
