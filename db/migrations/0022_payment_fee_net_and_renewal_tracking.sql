-- CitaFácil RD 0022: payment fee, net proceeds and subscription coverage.
-- Additive migration for the isolated Sandbox database.
begin;

alter table public.subscription_payments
  add column if not exists provider_fee numeric(12,2),
  add column if not exists net_amount numeric(12,2),
  add column if not exists fee_source text not null default 'unknown'
    check (fee_source in ('provider_reported','estimated','unknown')),
  add column if not exists period_start timestamptz,
  add column if not exists period_end timestamptz;

alter table public.subscription_payments
  drop constraint if exists subscription_payments_provider_fee_check,
  add constraint subscription_payments_provider_fee_check
    check (provider_fee is null or provider_fee >= 0),
  drop constraint if exists subscription_payments_net_amount_check,
  add constraint subscription_payments_net_amount_check
    check (net_amount is null or net_amount >= 0);

create index if not exists subscription_payments_period_end_idx
  on public.subscription_payments(period_end desc);

create or replace function public._apply_subscription_payment(p_id uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  p public.subscription_payments;
  s public.subscriptions;
  v_start timestamptz;
  v_end timestamptz;
  v_found boolean;
begin
  select * into p from public.subscription_payments where id=p_id for update;
  if not found or p.status<>'verified' then return; end if;

  select * into s from public.subscriptions
   where business_id=p.business_id and status in('active','past_due')
   order by created_at desc limit 1 for update;
  v_found:=found;

  if v_found and s.plan_id=p.plan_id then
    v_start:=greatest(now(),coalesce(s.current_period_end,now()));
    v_end:=public.billing_period_end(v_start,p.months);
    update public.subscriptions
       set current_period_end=v_end,status='active'
     where id=s.id;
  else
    if v_found then
      update public.subscriptions set status='cancelled' where id=s.id;
    end if;
    v_start:=now();
    v_end:=public.billing_period_end(v_start,p.months);
    insert into public.subscriptions(business_id,plan_id,status,current_period_start,current_period_end)
    values(p.business_id,p.plan_id,'active',v_start,v_end);
  end if;

  update public.subscription_payments
     set period_start=v_start,period_end=v_end,updated_at=now()
   where id=p_id;

  perform public._enqueue_inapp(p.business_id,null,'subscription_updated','inapp_sub:'||p.id,
    jsonb_build_object('months',p.months,'period_start',v_start,'period_end',v_end));
end $$;
revoke all on function public._apply_subscription_payment(uuid) from public,anon,authenticated;
grant execute on function public._apply_subscription_payment(uuid) to service_role;

create or replace function public.register_gateway_subscription_payment(
 p_business uuid,p_plan uuid,p_months integer,p_currency text,p_amount numeric,
 p_provider text,p_provider_ref text,p_event_id text,p_payload jsonb
) returns public.subscription_payments
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  pl public.subscription_plans;
  v_price numeric;
  v_payment public.subscription_payments;
  v_new boolean:=true;
  v_fee numeric;
  v_net numeric;
  v_fee_source text:='unknown';
  v_fee_text text;
  v_net_text text;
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

  v_fee_text:=coalesce(
    nullif(p_payload #>> '{capture,seller_receivable_breakdown,paypal_fee,value}',''),
    nullif(p_payload #>> '{resource,seller_receivable_breakdown,paypal_fee,value}','')
  );
  v_net_text:=coalesce(
    nullif(p_payload #>> '{capture,seller_receivable_breakdown,net_amount,value}',''),
    nullif(p_payload #>> '{resource,seller_receivable_breakdown,net_amount,value}','')
  );

  if p_provider='paypal' and p_currency='USD' then
    if v_fee_text ~ '^[0-9]+(\\.[0-9]{1,2})?$' then
      v_fee:=round(v_fee_text::numeric,2);
      v_net:=case when v_net_text ~ '^[0-9]+(\\.[0-9]{1,2})?$'
                  then round(v_net_text::numeric,2)
                  else round(p_amount-v_fee,2) end;
      v_fee_source:='provider_reported';
    else
      -- Dominican Republic standard receiving fee: 5.4% + US$0.30.
      v_fee:=round((p_amount*0.054)+0.30,2);
      v_net:=round(p_amount-v_fee,2);
      v_fee_source:='estimated';
    end if;
  end if;

  begin
    insert into public.subscription_payments(
      business_id,plan_id,months,currency,amount,provider,method,provider_ref,reference,
      status,verified_at,idempotency_key,provider_fee,net_amount,fee_source
    )
    values(
      p_business,p_plan,p_months,p_currency,p_amount,p_provider,p_provider,p_provider_ref,p_provider_ref,
      'verified',now(),p_provider||':'||p_provider_ref,v_fee,v_net,v_fee_source
    )
    returning * into v_payment;
  exception when unique_violation then
    v_new:=false;
    select * into v_payment from public.subscription_payments
     where provider=p_provider and provider_ref=p_provider_ref;
    if not found then raise; end if;
    if v_payment.business_id<>p_business or v_payment.plan_id<>p_plan
       or v_payment.amount<>p_amount or v_payment.currency<>p_currency then
      raise exception 'referencia_pago_conflictiva';
    end if;
    if v_payment.fee_source='unknown' and v_fee_source<>'unknown' then
      update public.subscription_payments
         set provider_fee=v_fee,net_amount=v_net,fee_source=v_fee_source,updated_at=now()
       where id=v_payment.id returning * into v_payment;
    end if;
  end;

  if v_new then
    perform public._apply_subscription_payment(v_payment.id);
    select * into v_payment from public.subscription_payments where id=v_payment.id;
    insert into public.audit_logs(business_id,actor_id,action,entity,entity_id,details)
    values(p_business,null,'subscription_payment_gateway','subscription_payment',v_payment.id::text,
      jsonb_build_object(
        'provider',p_provider,'amount',p_amount,'currency',p_currency,'months',p_months,
        'plan',pl.code,'provider_fee',v_payment.provider_fee,'net_amount',v_payment.net_amount,
        'fee_source',v_payment.fee_source,'period_start',v_payment.period_start,'period_end',v_payment.period_end
      ));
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
