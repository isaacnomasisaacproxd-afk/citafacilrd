-- Keep chatbot plan usage within its monthly limit under concurrent requests.
-- Also bring Sandbox's chatbot entitlement flags in line with Production.
begin;

create table if not exists public.chatbot_usage (
  business_id uuid not null references public.businesses(id) on delete cascade,
  period date not null,
  channel text not null check (channel in ('web', 'whatsapp')),
  messages integer not null default 0 check (messages >= 0),
  updated_at timestamptz not null default pg_catalog.now(),
  primary key (business_id, period, channel)
);

alter table public.chatbot_usage enable row level security;
revoke all on table public.chatbot_usage from public, anon, authenticated, service_role;
grant select, insert, update on table public.chatbot_usage to service_role;

update public.subscription_plans
   set features = coalesce(features, '{}'::jsonb)
     || '{"chatbot": true, "chatbot_monthly_messages": 500}'::jsonb
 where code = 'pro';

update public.subscription_plans
   set features = coalesce(features, '{}'::jsonb)
     || '{"chatbot": true, "chatbot_monthly_messages": 3000}'::jsonb
 where code = 'premium';

create or replace function public.chatbot_available(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select coalesce(
    (
      select (p.features->>'chatbot')::boolean
      from public.subscription_plans p
      where p.code = coalesce(
        public.business_plan(p_business)->>'effective_code',
        'free'
      )
    ),
    false
  )
$function$;

create or replace function public.chatbot_consume(p_business uuid, p_channel text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_plan jsonb;
  v_features jsonb;
  v_limit integer;
  v_used integer;
  v_period date := pg_catalog.date_trunc(
    'month',
    pg_catalog.now() at time zone 'America/Santo_Domingo'
  )::date;
begin
  if p_business is null then
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'negocio_no_disponible'
    );
  end if;

  if p_channel is null or p_channel not in ('web', 'whatsapp') then
    raise exception 'valor_invalido';
  end if;

  -- Serialize usage checks per business so parallel requests cannot exceed the quota.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_business::text, 0)
  );

  if not exists (
    select 1
    from public.businesses
    where id = p_business and status = 'active'
  ) then
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'negocio_no_disponible'
    );
  end if;

  v_plan := public.business_plan(p_business);

  select p.features
    into v_features
    from public.subscription_plans p
   where p.code = coalesce(v_plan->>'effective_code', 'free');

  if coalesce((v_features->>'chatbot')::boolean, false) is not true then
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'plan_sin_asistente'
    );
  end if;

  v_limit := coalesce((v_features->>'chatbot_monthly_messages')::integer, 0);

  if v_limit <= 0 then
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'limite_no_configurado',
      'used', 0,
      'limit', v_limit
    );
  end if;

  select coalesce(sum(u.messages), 0)
    into v_used
    from public.chatbot_usage u
   where u.business_id = p_business
     and u.period = v_period;

  if v_used >= v_limit then
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'limite_mensual',
      'used', v_used,
      'limit', v_limit
    );
  end if;

  insert into public.chatbot_usage as u (
    business_id, period, channel, messages
  )
  values (p_business, v_period, p_channel, 1)
  on conflict (business_id, period, channel)
  do update
     set messages = u.messages + 1,
         updated_at = pg_catalog.now();

  return pg_catalog.jsonb_build_object(
    'allowed', true,
    'used', v_used + 1,
    'limit', v_limit
  );
end
$function$;

revoke all on function public.chatbot_available(uuid) from public, anon, authenticated;
revoke all on function public.chatbot_consume(uuid, text) from public, anon, authenticated;
grant execute on function public.chatbot_available(uuid) to service_role;
grant execute on function public.chatbot_consume(uuid, text) to service_role;

commit;
