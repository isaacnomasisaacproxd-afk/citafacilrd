-- CitaFácil RD - Migración 0005: autoservicio del cliente por enlace seguro (cancelar, reprogramar,
-- informar una transferencia con comprobante opcional) y solicitudes de eliminación de datos.
-- Depende de 0001-0004. Todas las funciones son SOLO para el servidor (service_role).
begin;

-- ---------- Cancelar (cliente) ----------
-- Pendiente de pago sin dinero verificado: puede cancelar cuando quiera.
-- Confirmada o con dinero verificado: aplica el plazo de cancelación del negocio.
-- No se devuelve dinero automáticamente: el negocio registra cualquier reembolso a mano.
create or replace function public.customer_cancel_appointment(p_token text, p_reason text default null)
returns public.appointments language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s business_settings;
begin
  if nullif(btrim(p_token), '') is null then
    raise exception 'token_requerido';
  end if;
  if p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'reserva_no_existe';
  end if;

  select * into a from appointments where access_token = p_token for update;
  if not found then raise exception 'reserva_no_existe'; end if;
  if a.status not in ('pending_payment', 'confirmed') then raise exception 'estado_no_permite_cambio'; end if;
  if a.starts_at <= now() then raise exception 'cita_pasada'; end if;
  select * into s from business_settings where business_id = a.business_id;
  if not found then raise exception 'configuracion_negocio_no_existe'; end if;

  if (a.status = 'confirmed' or verified_paid(a.id) > 0)
     and a.starts_at - make_interval(hours => s.cancellation_hours) < now() then
    raise exception 'fuera_de_plazo_cancelacion';
  end if;

  update appointments set status = 'cancelled', hold_expires_at = null where id = a.id returning * into a;
  update appointment_status_history set reason = nullif(left(p_reason, 200), '')
   where id = (select h.id from appointment_status_history h
                where h.appointment_id = a.id and h.to_status = 'cancelled'
                order by h.created_at desc limit 1);
  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (a.business_id, null, 'customer_cancel', 'appointment', a.id::text,
          jsonb_build_object('reason', left(p_reason, 200)));
  return a;
end $$;

-- ---------- Reprogramar (cliente) ----------
create or replace function public.customer_reschedule_appointment(
  p_token text, p_new_start timestamptz, p_new_employee uuid default null
) returns public.appointments language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s business_settings; v_emp uuid; v_old_start timestamptz; v_old_emp uuid;
begin
  if nullif(btrim(p_token), '') is null then
    raise exception 'token_requerido';
  end if;
  if p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'reserva_no_existe';
  end if;
  if p_new_start is null then
    raise exception 'nuevo_horario_requerido';
  end if;

  select * into a from appointments where access_token = p_token for update;
  if not found then raise exception 'reserva_no_existe'; end if;
  if a.status not in ('pending_payment', 'confirmed') then raise exception 'estado_no_permite_cambio'; end if;
  if a.starts_at <= now() then raise exception 'cita_pasada'; end if;
  select * into s from business_settings where business_id = a.business_id;
  if not found then raise exception 'configuracion_negocio_no_existe'; end if;

  if a.starts_at - make_interval(hours => s.cancellation_hours) < now() then
    raise exception 'fuera_de_plazo_cancelacion';
  end if;
  if a.status = 'pending_payment' and a.hold_expires_at is not null and a.hold_expires_at < now() then
    raise exception 'reserva_expirada';
  end if;
  if p_new_start < now() + make_interval(mins => s.min_notice_minutes) then raise exception 'horario_pasado'; end if;
  if p_new_start > now() + make_interval(days => s.max_days_ahead) then raise exception 'horario_muy_lejano'; end if;

  v_emp := coalesce(p_new_employee, a.employee_id);
  if not exists (select 1 from employees e where e.id = v_emp and e.business_id = a.business_id and e.active)
     or (a.service_id is not null and not exists (
          select 1 from employee_services es where es.employee_id = v_emp and es.service_id = a.service_id))
  then raise exception 'empleado_no_disponible'; end if;

  update appointments set status = 'expired'
   where employee_id = v_emp and status = 'pending_payment' and hold_expires_at < now() and id <> a.id;

  perform assert_slot_bookable(
    a.business_id, v_emp, p_new_start,
    a.duration_minutes + a.prep_minutes + coalesce(s.buffer_minutes, 0)
  );

  v_old_start := a.starts_at; v_old_emp := a.employee_id;
  begin
    update appointments
       set starts_at = p_new_start,
           ends_at = p_new_start + make_interval(mins => a.duration_minutes + a.prep_minutes + s.buffer_minutes),
           employee_id = v_emp
     where id = a.id returning * into a;
  exception when exclusion_violation then
    raise exception 'horario_no_disponible';
  end;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (a.business_id, null, 'reschedule', 'appointment', a.id::text,
          jsonb_build_object('from', v_old_start, 'to', p_new_start, 'by', 'customer',
                             'from_employee', v_old_emp, 'to_employee', v_emp));
  return a;
end $$;

-- ---------- Informar una transferencia (cliente) ----------
-- Crea un pago PENDIENTE. Nunca cuenta como dinero recibido hasta que un administrador lo verifique;
-- un comprobante (imagen o PDF) no prueba nada por sí solo.
create or replace function public.submit_transfer_reference(
  p_token text, p_amount numeric, p_reference text, p_proof_path text, p_idempotency_key text
) returns public.payments language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s business_settings; v_pending int; v_p payments;
begin
  if nullif(btrim(p_token), '') is null then
    raise exception 'token_requerido';
  end if;
  if p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'reserva_no_existe';
  end if;
  if nullif(btrim(p_idempotency_key), '') is null then
    raise exception 'idempotency_key_requerida';
  end if;
  if length(p_idempotency_key) > 120 then
    raise exception 'idempotency_key_demasiado_larga';
  end if;

  select * into a from appointments where access_token = p_token for update;
  if not found then raise exception 'reserva_no_existe'; end if;
  if a.status not in ('pending_payment', 'confirmed') then raise exception 'estado_no_permite_cambio'; end if;
  select * into s from business_settings where business_id = a.business_id;
  if not found then raise exception 'configuracion_negocio_no_existe'; end if;
  if not s.accepts_transfer then raise exception 'transferencia_no_disponible'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'monto_invalido'; end if;
  if nullif(btrim(coalesce(p_reference, '')), '') is null and
     nullif(btrim(coalesce(p_proof_path, '')), '') is null then
    raise exception 'referencia_requerida';
  end if;
  if length(coalesce(p_reference, '')) > 100 then
    raise exception 'referencia_demasiado_larga';
  end if;
  if length(coalesce(p_proof_path, '')) > 500 then
    raise exception 'ruta_comprobante_demasiado_larga';
  end if;
  -- La ruta la envía el cliente: sin rutas absolutas, sin '..' y sin caracteres de control.
  if p_proof_path is not null and p_proof_path ~ '(^/|\.\.|[[:cntrl:]])' then
    raise exception 'ruta_comprobante_invalida';
  end if;
  if verified_paid(a.id) + p_amount > a.service_price then raise exception 'pago_excede_precio'; end if;

  select count(*) into v_pending from payments where appointment_id = a.id and status = 'pending';
  if v_pending >= 5 then raise exception 'demasiados_pagos_pendientes'; end if;

  begin
    insert into payments (business_id, appointment_id, kind, method, amount, status, reference, proof_path, idempotency_key)
    values (a.business_id, a.id,
            (case when a.status = 'pending_payment' then 'deposit' else 'balance' end)::payment_kind,
            'bank_transfer', p_amount, 'pending',
            nullif(left(btrim(coalesce(p_reference, '')), 100), ''), p_proof_path, p_idempotency_key)
    returning * into v_p;
  exception when unique_violation then
    select * into v_p from payments
     where business_id = a.business_id and idempotency_key = p_idempotency_key;
    if not found or v_p.appointment_id <> a.id then
      raise exception 'conflicto_unico_al_registrar_pago';
    end if;
    return v_p;
  end;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (a.business_id, null, 'transfer_reported', 'payment', v_p.id::text,
          jsonb_build_object('appointment', a.id, 'amount', p_amount, 'has_proof', p_proof_path is not null));
  return v_p;
end $$;

-- ---------- Solicitudes de eliminación de cuenta o de datos ----------
create table if not exists public.deletion_requests (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.users(id) on delete set null,
  email      text not null,
  kind       text not null check (kind in ('account', 'data')),
  note       text,
  status     text not null default 'pending' check (status in ('pending', 'done', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.deletion_requests enable row level security; -- sin políticas: solo el servidor

-- ---------- Almacenamiento privado de comprobantes ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 3145728, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
-- Sin políticas sobre storage.objects: nadie con la llave pública puede leerlos; el servidor entrega enlaces temporales.

-- ---------- Permisos ----------
revoke all on function
  public.customer_cancel_appointment(text, text),
  public.customer_reschedule_appointment(text, timestamptz, uuid),
  public.submit_transfer_reference(text, numeric, text, text, text)
from public, anon, authenticated;
grant execute on function
  public.customer_cancel_appointment(text, text),
  public.customer_reschedule_appointment(text, timestamptz, uuid),
  public.submit_transfer_reference(text, numeric, text, text, text)
to service_role;

commit;
