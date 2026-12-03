-- CitaFácil RD - 0015: registro de cobros de membresía hechos por pasarela (PayPal).
-- Solo ejecutable por service_role (el servidor). Idempotente por (provider, provider_ref).
create or replace function public.register_gateway_subscription_payment(
  p_business uuid,
  p_plan uuid,
  p_months integer,
  p_currency text,
  p_amount numeric,
  p_provider text,
  p_provider_ref text,
  p_event_id text,
  p_payload jsonb
) returns public.subscription_payments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  pl public.subscription_plans;
  v_price numeric;
  v_p public.subscription_payments;
  v_new boolean := true;
begin
  if p_provider not in ('paypal', 'azul', 'cardnet') then raise exception 'valor_invalido'; end if;
  if nullif(btrim(coalesce(p_provider_ref, '')), '') is null then raise exception 'referencia_requerida'; end if;
  if p_months not in (1, 3, 6, 12) or p_currency not in ('DOP', 'USD') then raise exception 'valor_invalido'; end if;

  select * into pl from public.subscription_plans where id = p_plan and active and code <> 'free';
  if not found then raise exception 'plan_no_existe'; end if;
  if not exists (select 1 from public.businesses where id = p_business) then raise exception 'negocio_no_existe'; end if;

  v_price := case p_currency when 'USD' then pl.price_usd else pl.price_dop end;
  if v_price is null or v_price <= 0 then raise exception 'precio_no_definido'; end if;
  if p_amount is distinct from round(v_price * p_months, 2) then raise exception 'monto_no_coincide'; end if;

  begin
    insert into public.subscription_payments
      (business_id, plan_id, months, currency, amount, provider, method, provider_ref, reference,
       status, verified_at, idempotency_key)
    values
      (p_business, p_plan, p_months, p_currency, p_amount, p_provider, p_provider, p_provider_ref, p_provider_ref,
       'verified', now(), p_provider || ':' || p_provider_ref)
    returning * into v_p;
  exception when unique_violation then
    v_new := false;
    select * into v_p from public.subscription_payments
     where provider = p_provider and provider_ref = p_provider_ref;
  end;

  if v_new then
    perform public._apply_subscription_payment(v_p.id);
    insert into public.audit_logs (business_id, actor_id, action, entity, entity_id, details)
    values (p_business, null, 'subscription_payment_gateway', 'subscription_payment', v_p.id::text,
            jsonb_build_object('provider', p_provider, 'amount', p_amount, 'currency', p_currency,
                               'months', p_months, 'plan', pl.code));
  end if;

  if nullif(btrim(coalesce(p_event_id, '')), '') is not null then
    insert into public.subscription_payment_events (payment_id, provider, event_id, payload, signature_ok)
    values (v_p.id, p_provider, p_event_id, coalesce(p_payload, '{}'::jsonb), true)
    on conflict (provider, event_id) do nothing;
  end if;

  return v_p;
end $$;

revoke all on function public.register_gateway_subscription_payment(uuid, uuid, integer, text, numeric, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.register_gateway_subscription_payment(uuid, uuid, integer, text, numeric, text, text, text, jsonb) to service_role;
