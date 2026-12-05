-- CitaFácil RD 0021: PayPal gateway subscription payments.
-- Apply only to the isolated Sandbox Supabase project. Additive and idempotent.
begin;

create table if not exists public.subscription_payments (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete cascade,
 plan_id uuid not null references public.subscription_plans(id),
 months integer not null check (months in (1,3,6,12)),
 currency text not null check (currency in ('DOP','USD')),
 amount numeric(12,2) not null check (amount>0),
 provider text not null check (provider in ('manual','azul','cardnet','paypal')),
 method text not null default 'bank_transfer',
 provider_ref text, reference text,
 status text not null default 'pending' check(status in ('pending','verified','rejected','refunded')),
 reported_by uuid references public.users(id) on delete set null,
 verified_by uuid references public.users(id) on delete set null,
 verified_at timestamptz, idempotency_key text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(provider,provider_ref), unique(business_id,idempotency_key),
 check(status<>'verified' or provider<>'manual' or (verified_by is not null and verified_at is not null))
);
create index if not exists subscription_payments_business_created_idx on public.subscription_payments(business_id,created_at desc);
create index if not exists subscription_payments_status_created_idx on public.subscription_payments(status,created_at);
alter table public.subscription_payments enable row level security;
revoke all on public.subscription_payments from public,anon,authenticated;
grant select on public.subscription_payments to authenticated;
drop policy if exists subpay_manager_read on public.subscription_payments;
create policy subpay_manager_read on public.subscription_payments for select to authenticated
 using(public.is_manager(business_id) or public.is_superadmin());

create table if not exists public.subscription_payment_events(
 id uuid primary key default gen_random_uuid(),
 payment_id uuid references public.subscription_payments(id) on delete set null,
 provider text not null,event_id text not null,payload jsonb not null default '{}'::jsonb,
 signature_ok boolean not null default false,created_at timestamptz not null default now(),
 unique(provider,event_id)
);
alter table public.subscription_payment_events enable row level security;
revoke all on public.subscription_payment_events from public,anon,authenticated;

create table if not exists public.platform_settings(
 id boolean primary key default true check(id),bank_instructions text,
 grace_days integer not null default 0 check(grace_days between 0 and 90),
 warn_days integer not null default 2 check(warn_days between 1 and 60),
 require_business_approval boolean not null default true,support_contact text,
 updated_at timestamptz not null default now(),
 updated_by uuid references public.users(id) on delete set null
);
insert into public.platform_settings(id) values(true) on conflict(id) do nothing;
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from public,anon,authenticated;
alter table public.businesses add column if not exists status_reason text;
alter table public.businesses add column if not exists brand_color text;
alter table public.businesses add column if not exists tagline text;

create or replace function public._days_in_month(p_day date) returns integer
language sql immutable as $$
 select extract(day from (date_trunc('month',p_day)+interval '1 month'-interval '1 day'))::integer
$$;

create or replace function public.billing_period_end(p_base timestamptz,p_months integer) returns timestamptz
language plpgsql stable set search_path=public,pg_temp as $$
declare
 v_tz constant text:='America/Santo_Domingo';
 v_local timestamp:=p_base at time zone 'America/Santo_Domingo';
 v_first date:=date_trunc('month',p_base at time zone 'America/Santo_Domingo')::date;
 v_cut date;
begin
 if p_months not in (1,3,6,12) then raise exception 'valor_invalido'; end if;
 v_cut:=v_first+(least(29,public._days_in_month(v_first))-1);
 if v_local>=v_cut::timestamp then
  v_first:=(v_first+interval '1 month')::date;
  v_cut:=v_first+(least(29,public._days_in_month(v_first))-1);
 end if;
 if (v_cut::timestamp-v_local)<interval '20 days' then v_first:=(v_first+interval '1 month')::date; end if;
 v_first:=(v_first+make_interval(months=>p_months-1))::date;
 v_cut:=v_first+(least(29,public._days_in_month(v_first))-1);
 return (v_cut::timestamp) at time zone v_tz;
end $$;

create or replace function public._enqueue_inapp(p_business uuid,p_appointment uuid,p_type text,p_dedupe text,p_payload jsonb)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 insert into public.notifications(business_id,appointment_id,channel,type,status,dedupe_key,scheduled_for,payload)
 values(p_business,p_appointment,'in_app',p_type,'queued',p_dedupe,now(),coalesce(p_payload,'{}'::jsonb))
 on conflict(dedupe_key) do nothing;
end $$;
revoke all on function public._enqueue_inapp(uuid,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public._enqueue_inapp(uuid,uuid,text,text,jsonb) to service_role;

create or replace function public._apply_subscription_payment(p_id uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.subscription_payments;s public.subscriptions;v_end timestamptz;v_found boolean;
begin
 select * into p from public.subscription_payments where id=p_id for update;
 if not found or p.status<>'verified' then return; end if;
 select * into s from public.subscriptions where business_id=p.business_id and status in('active','past_due')
 order by created_at desc limit 1 for update;
 v_found:=found;
 if v_found and s.plan_id=p.plan_id then
  v_end:=public.billing_period_end(greatest(now(),coalesce(s.current_period_end,now())),p.months);
  update public.subscriptions set current_period_end=v_end,status='active' where id=s.id;
 else
  if v_found then update public.subscriptions set status='cancelled' where id=s.id; end if;
  v_end:=public.billing_period_end(now(),p.months);
  insert into public.subscriptions(business_id,plan_id,status,current_period_start,current_period_end)
  values(p.business_id,p.plan_id,'active',now(),v_end);
 end if;
 perform public._enqueue_inapp(p.business_id,null,'subscription_updated','inapp_sub:'||p.id,
  jsonb_build_object('months',p.months,'period_end',v_end));
end $$;
revoke all on function public._apply_subscription_payment(uuid) from public,anon,authenticated;
grant execute on function public._apply_subscription_payment(uuid) to service_role;

create or replace function public.register_gateway_subscription_payment(
 p_business uuid,p_plan uuid,p_months integer,p_currency text,p_amount numeric,
 p_provider text,p_provider_ref text,p_event_id text,p_payload jsonb
) returns public.subscription_payments
language plpgsql security definer set search_path=public,pg_temp as $$
declare pl public.subscription_plans;v_price numeric;v_payment public.subscription_payments;v_new boolean:=true;
begin
 if p_provider not in('paypal','azul','cardnet') then raise exception 'valor_invalido'; end if;
 if nullif(btrim(coalesce(p_provider_ref,'')),'') is null then raise exception 'referencia_requerida'; end if;
 if p_months not in(1,3,6,12) or p_currency not in('DOP','USD') then raise exception 'valor_invalido'; end if;
 select * into pl from public.subscription_plans where id=p_plan and active and code<>'free';
 if not found then raise exception 'plan_no_existe'; end if;
 if not exists(select 1 from public.businesses where id=p_business) then raise exception 'negocio_no_existe'; end if;
 v_price:=case p_currency when 'USD' then pl.price_usd else pl.price_dop end;
 if v_price is null or v_price<=0 then raise exception 'precio_no_definido'; end if;
 if p_amount is distinct from round(v_price*p_months,2) then raise exception 'monto_no_coincide'; end if;
 begin
  insert into public.subscription_payments(business_id,plan_id,months,currency,amount,provider,method,provider_ref,reference,status,verified_at,idempotency_key)
  values(p_business,p_plan,p_months,p_currency,p_amount,p_provider,p_provider,p_provider_ref,p_provider_ref,'verified',now(),p_provider||':'||p_provider_ref)
  returning * into v_payment;
 exception when unique_violation then
  v_new:=false;
  select * into v_payment from public.subscription_payments where provider=p_provider and provider_ref=p_provider_ref;
  if not found then raise; end if;
  if v_payment.business_id<>p_business or v_payment.plan_id<>p_plan or v_payment.amount<>p_amount or v_payment.currency<>p_currency then
   raise exception 'referencia_pago_conflictiva';
  end if;
 end;
 if v_new then
  perform public._apply_subscription_payment(v_payment.id);
  insert into public.audit_logs(business_id,actor_id,action,entity,entity_id,details)
  values(p_business,null,'subscription_payment_gateway','subscription_payment',v_payment.id::text,
   jsonb_build_object('provider',p_provider,'amount',p_amount,'currency',p_currency,'months',p_months,'plan',pl.code));
 end if;
 if nullif(btrim(coalesce(p_event_id,'')),'') is not null then
  insert into public.subscription_payment_events(payment_id,provider,event_id,payload,signature_ok)
  values(v_payment.id,p_provider,p_event_id,coalesce(p_payload,'{}'::jsonb),true)
  on conflict(provider,event_id) do nothing;
 end if;
 return v_payment;
end $$;
revoke all on function public.register_gateway_subscription_payment(uuid,uuid,integer,text,numeric,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.register_gateway_subscription_payment(uuid,uuid,integer,text,numeric,text,text,text,jsonb) to service_role;

commit;
