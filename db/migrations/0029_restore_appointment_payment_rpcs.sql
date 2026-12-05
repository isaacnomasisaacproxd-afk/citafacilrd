-- Restore the appointment-payment RPCs missing from the sandbox schema.
-- These functions are service-role-only and are called by authenticated server actions
-- after the application has verified the current business manager.
begin;

create or replace function public.assert_member(
  p_business uuid,
  p_actor uuid,
  p_manager boolean default false
) returns void
language plpgsql
stable
security definer
set search_path = pg_catalog
as $function$
begin
  if p_actor is null or not exists (
    select 1 from public.business_members
    where business_id = p_business
      and user_id = p_actor
      and (not p_manager or role in ('owner', 'admin'))
  ) then
    raise exception 'sin_permiso';
  end if;
end
$function$;

create or replace function public.verified_paid(p_appointment uuid)
returns numeric
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select coalesce(sum(case when kind = 'refund' then -amount else amount end), 0)
  from public.payments
  where appointment_id = p_appointment and status = 'verified'
$function$;

create or replace function public.confirm_if_deposit_paid(p_appointment uuid)
returns void
language sql
security definer
set search_path = pg_catalog
as $function$
  update public.appointments
     set status = 'confirmed', hold_expires_at = null
   where id = p_appointment
     and status = 'pending_payment'
     and public.verified_paid(id) >= deposit_required
$function$;

create or replace function public.record_payment(
  p_actor uuid,
  p_appointment uuid,
  p_kind public.payment_kind,
  p_method public.payment_method,
  p_amount numeric,
  p_reference text,
  p_notes text,
  p_verified boolean,
  p_idempotency_key text
) returns public.payments
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_a public.appointments;
  v_p public.payments;
  v_paid numeric;
begin
  select * into v_a
  from public.appointments
  where id = p_appointment
  for update;

  if not found then raise exception 'cita_no_existe'; end if;

  perform public.assert_member(v_a.business_id, p_actor, true);
  perform pg_catalog.set_config('app.actor', p_actor::text, true);

  if p_amount is null or p_amount <= 0 then raise exception 'monto_invalido'; end if;

  -- Gateway payments are accepted only from signed provider notifications.
  if p_method in ('azul', 'cardnet', 'paypal') then
    raise exception 'metodo_no_manual';
  end if;

  v_paid := public.verified_paid(v_a.id);
  if p_kind = 'refund' then
    if p_verified and p_amount > v_paid then raise exception 'reembolso_excede_pagado'; end if;
  elsif p_verified and v_paid + p_amount > v_a.service_price then
    raise exception 'pago_excede_precio';
  end if;

  begin
    insert into public.payments (
      business_id, appointment_id, kind, method, amount, status,
      reference, notes, verified_by, verified_at, idempotency_key
    )
    values (
      v_a.business_id, v_a.id, p_kind, p_method, p_amount,
      (case when p_verified then 'verified' else 'pending' end)::public.payment_status,
      nullif(p_reference, ''), nullif(p_notes, ''),
      case when p_verified then p_actor end,
      case when p_verified then now() end,
      p_idempotency_key
    )
    returning * into v_p;
  exception when unique_violation then
    select * into v_p from public.payments
    where business_id = v_a.business_id and idempotency_key = p_idempotency_key;
    if found and v_p.appointment_id = v_a.id then
      return v_p;
    elsif found then
      raise exception 'clave_idempotencia_en_uso';
    else
      raise;
    end if;
  end;

  if p_verified and p_kind <> 'refund' then
    perform public.confirm_if_deposit_paid(v_a.id);
  end if;

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (
    v_a.business_id, p_actor, 'payment_recorded', 'payment', v_p.id::text,
    pg_catalog.jsonb_build_object(
      'appointment', v_a.id, 'kind', p_kind, 'method', p_method,
      'amount', p_amount, 'verified', p_verified
    )
  );
  return v_p;
end
$function$;

create or replace function public.verify_payment(
  p_actor uuid,
  p_payment uuid,
  p_approve boolean
) returns public.payments
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_p public.payments;
  v_a public.appointments;
  v_paid numeric;
begin
  select * into v_p from public.payments where id = p_payment for update;
  if not found then raise exception 'pago_no_existe'; end if;

  select * into v_a from public.appointments where id = v_p.appointment_id for update;
  perform public.assert_member(v_p.business_id, p_actor, true);
  perform pg_catalog.set_config('app.actor', p_actor::text, true);

  if v_p.status <> 'pending' then raise exception 'pago_ya_procesado'; end if;

  if p_approve then
    v_paid := public.verified_paid(v_a.id);
    if v_p.kind = 'refund' then
      if v_p.amount > v_paid then raise exception 'reembolso_excede_pagado'; end if;
    elsif v_paid + v_p.amount > v_a.service_price then
      raise exception 'pago_excede_precio';
    end if;

    update public.payments
       set status = 'verified', verified_by = p_actor, verified_at = now()
     where id = v_p.id
     returning * into v_p;

    if v_p.kind <> 'refund' then
      perform public.confirm_if_deposit_paid(v_a.id);
    end if;
  else
    update public.payments set status = 'rejected'
    where id = v_p.id returning * into v_p;
  end if;

  insert into public.audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (
    v_p.business_id, p_actor,
    case when p_approve then 'payment_verified' else 'payment_rejected' end,
    'payment', v_p.id::text,
    pg_catalog.jsonb_build_object('appointment', v_a.id, 'amount', v_p.amount)
  );
  return v_p;
end
$function$;

revoke all on function public.assert_member(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.verified_paid(uuid) from public, anon, authenticated;
revoke all on function public.confirm_if_deposit_paid(uuid) from public, anon, authenticated;
revoke all on function public.record_payment(uuid, uuid, public.payment_kind, public.payment_method, numeric, text, text, boolean, text) from public, anon, authenticated;
revoke all on function public.verify_payment(uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function public.assert_member(uuid, uuid, boolean) to service_role;
grant execute on function public.verified_paid(uuid) to service_role;
grant execute on function public.confirm_if_deposit_paid(uuid) to service_role;
grant execute on function public.record_payment(uuid, uuid, public.payment_kind, public.payment_method, numeric, text, text, boolean, text) to service_role;
grant execute on function public.verify_payment(uuid, uuid, boolean) to service_role;

commit;