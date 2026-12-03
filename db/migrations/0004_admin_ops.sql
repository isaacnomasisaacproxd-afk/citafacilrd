-- CitaFácil RD - Migración 0004: operaciones administrativas (estados, reprogramar, pagos manuales).
-- Todas son SOLO para el servidor (service_role). Cada una verifica en SQL que quien actúa
-- (p_actor) pertenece al negocio de la cita, aunque el servidor ya lo haya comprobado.
begin;

create or replace function public.assert_member(p_business uuid, p_actor uuid, p_manager boolean default false)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_actor is null or not exists (
    select 1 from business_members
     where business_id = p_business and user_id = p_actor
       and (not p_manager or role in ('owner', 'admin'))
  ) then raise exception 'sin_permiso'; end if;
end $$;

-- Dinero VERIFICADO de una cita (los reembolsos verificados restan).
create or replace function public.verified_paid(p_appointment uuid)
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(case when kind = 'refund' then -amount else amount end), 0)
    from payments where appointment_id = p_appointment and status = 'verified'
$$;

-- Reglas de horario laboral y bloqueos (mismas que create_appointment).
create or replace function public.assert_slot_bookable(
  p_business uuid, p_employee uuid, p_starts timestamptz, p_duration int
) returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tz text; v_end timestamptz; v_ls timestamp; v_le timestamp;
begin
  select timezone into v_tz from businesses where id = p_business;
  if v_tz is null then raise exception 'negocio_no_existe'; end if;
  v_end := p_starts + make_interval(mins => p_duration);
  v_ls := p_starts at time zone v_tz;
  v_le := v_end at time zone v_tz;
  if v_ls::date <> v_le::date or not exists (
    select 1 from working_hours w
     where w.employee_id = p_employee and w.weekday = extract(dow from v_ls)::int
       and w.start_time <= v_ls::time and w.end_time >= v_le::time
  ) then raise exception 'fuera_de_horario'; end if;
  if exists (
    select 1 from time_off t
     where t.business_id = p_business and (t.employee_id is null or t.employee_id = p_employee)
       and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(p_starts, v_end, '[)')
  ) then raise exception 'horario_bloqueado'; end if;
end $$;

-- Confirma la cita si el dinero verificado ya cubre el anticipo.
create or replace function public.confirm_if_deposit_paid(p_appointment uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update appointments set status = 'confirmed', hold_expires_at = null
   where id = p_appointment and status = 'pending_payment'
     and verified_paid(id) >= deposit_required
$$;

-- ---------- Cambio de estado con transiciones permitidas ----------
create or replace function public.change_appointment_status(
  p_appointment uuid, p_actor uuid, p_to appointment_status, p_reason text default null
) returns public.appointments language plpgsql security definer set search_path = public, pg_temp as $$
declare v_a appointments;
begin
  select * into v_a from appointments where id = p_appointment for update;
  if not found then raise exception 'cita_no_existe'; end if;
  perform assert_member(v_a.business_id, p_actor, false);
  perform set_config('app.actor', p_actor::text, true);

  if not (
    (v_a.status = 'pending_payment' and p_to in ('confirmed', 'cancelled', 'expired'))
    or (v_a.status = 'confirmed' and p_to in ('cancelled', 'completed', 'no_show'))
  ) then raise exception 'transicion_no_permitida'; end if;

  if p_to = 'confirmed' and verified_paid(v_a.id) < v_a.deposit_required then
    raise exception 'anticipo_no_verificado';
  end if;
  if p_to in ('completed', 'no_show') and v_a.starts_at > now() then
    raise exception 'cita_futura';
  end if;

  update appointments set status = p_to,
         hold_expires_at = case when p_to = 'confirmed' then null else hold_expires_at end
   where id = v_a.id returning * into v_a;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (v_a.business_id, p_actor, 'status', 'appointment', v_a.id::text,
          jsonb_build_object('to', p_to, 'reason', p_reason));
  return v_a;
end $$;

-- ---------- Reprogramación (misma duración; el historial de precio no cambia) ----------
create or replace function public.reschedule_appointment(
  p_appointment uuid, p_actor uuid, p_new_start timestamptz,
  p_new_employee uuid default null, p_reason text default null
) returns public.appointments language plpgsql security definer set search_path = public, pg_temp as $$
declare v_a appointments; v_emp uuid; v_buffer int; v_old_start timestamptz; v_old_emp uuid;
begin
  if p_new_start is null then raise exception 'nuevo_horario_requerido'; end if;
  select * into v_a from appointments where id = p_appointment for update;
  if not found then raise exception 'cita_no_existe'; end if;
  perform assert_member(v_a.business_id, p_actor, false);
  perform set_config('app.actor', p_actor::text, true);

  if v_a.status not in ('pending_payment', 'confirmed') then
    raise exception 'estado_no_permite_cambio';
  end if;

  v_emp := coalesce(p_new_employee, v_a.employee_id);
  if not exists (select 1 from employees e where e.id = v_emp and e.business_id = v_a.business_id and e.active)
     or (v_a.service_id is not null and not exists (
          select 1 from employee_services es where es.employee_id = v_emp and es.service_id = v_a.service_id))
  then raise exception 'empleado_no_disponible'; end if;

  update appointments set status = 'expired'
   where employee_id = v_emp and status = 'pending_payment' and hold_expires_at < now() and id <> v_a.id;

  select buffer_minutes into v_buffer from business_settings where business_id = v_a.business_id;
  perform assert_slot_bookable(
    v_a.business_id, v_emp, p_new_start,
    v_a.duration_minutes + v_a.prep_minutes + coalesce(v_buffer, 0)
  );

  v_old_start := v_a.starts_at; v_old_emp := v_a.employee_id;
  begin
    update appointments
       set starts_at = p_new_start,
           ends_at = p_new_start + make_interval(mins => v_a.duration_minutes + v_a.prep_minutes + coalesce(v_buffer, 0)),
           employee_id = v_emp
     where id = v_a.id returning * into v_a;
  exception when exclusion_violation then
    raise exception 'horario_no_disponible';
  end;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (v_a.business_id, p_actor, 'reschedule', 'appointment', v_a.id::text,
          jsonb_build_object('from', v_old_start, 'to', p_new_start,
                             'from_employee', v_old_emp, 'to_employee', v_emp, 'reason', p_reason));
  return v_a;
end $$;

-- ---------- Pagos manuales (solo dinero que el administrador confirma) ----------
create or replace function public.record_payment(
  p_actor uuid, p_appointment uuid, p_kind payment_kind, p_method payment_method,
  p_amount numeric, p_reference text, p_notes text, p_verified boolean, p_idempotency_key text
) returns public.payments language plpgsql security definer set search_path = public, pg_temp as $$
declare v_a appointments; v_p payments; v_paid numeric;
begin
  select * into v_a from appointments where id = p_appointment for update;
  if not found then raise exception 'cita_no_existe'; end if;
  perform assert_member(v_a.business_id, p_actor, true);
  perform set_config('app.actor', p_actor::text, true);

  if p_amount is null or p_amount <= 0 then raise exception 'monto_invalido'; end if;
  -- Los pagos por pasarela solo pueden llegar desde notificaciones firmadas del proveedor.
  if p_method in ('azul', 'cardnet', 'paypal') then raise exception 'metodo_no_manual'; end if;

  v_paid := verified_paid(v_a.id);
  if p_kind = 'refund' then
    if p_verified and p_amount > v_paid then raise exception 'reembolso_excede_pagado'; end if;
  elsif p_verified and v_paid + p_amount > v_a.service_price then
    raise exception 'pago_excede_precio';
  end if;

  begin
    insert into payments (business_id, appointment_id, kind, method, amount, status,
                          reference, notes, verified_by, verified_at, idempotency_key)
    values (v_a.business_id, v_a.id, p_kind, p_method, p_amount,
            (case when p_verified then 'verified' else 'pending' end)::payment_status,
            nullif(p_reference, ''), nullif(p_notes, ''),
            case when p_verified then p_actor end, case when p_verified then now() end,
            p_idempotency_key)
    returning * into v_p;
  exception when unique_violation then
    select * into v_p from payments
     where business_id = v_a.business_id and idempotency_key = p_idempotency_key;
    if found and v_p.appointment_id = v_a.id then
      return v_p;
    elsif found then
      raise exception 'clave_idempotencia_en_uso';
    else
      raise;
    end if;
  end;

  if p_verified and p_kind <> 'refund' then perform confirm_if_deposit_paid(v_a.id); end if;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (v_a.business_id, p_actor, 'payment_recorded', 'payment', v_p.id::text,
          jsonb_build_object('appointment', v_a.id, 'kind', p_kind, 'method', p_method,
                             'amount', p_amount, 'verified', p_verified));
  return v_p;
end $$;

create or replace function public.verify_payment(p_actor uuid, p_payment uuid, p_approve boolean)
returns public.payments language plpgsql security definer set search_path = public, pg_temp as $$
declare v_p payments; v_a appointments; v_paid numeric;
begin
  select * into v_p from payments where id = p_payment for update;
  if not found then raise exception 'pago_no_existe'; end if;
  select * into v_a from appointments where id = v_p.appointment_id for update;
  perform assert_member(v_p.business_id, p_actor, true);
  perform set_config('app.actor', p_actor::text, true);
  if v_p.status <> 'pending' then raise exception 'pago_ya_procesado'; end if;

  if p_approve then
    v_paid := verified_paid(v_a.id);
    if v_p.kind = 'refund' then
      if v_p.amount > v_paid then raise exception 'reembolso_excede_pagado'; end if;
    elsif v_paid + v_p.amount > v_a.service_price then
      raise exception 'pago_excede_precio';
    end if;
    update payments set status = 'verified', verified_by = p_actor, verified_at = now()
     where id = v_p.id returning * into v_p;
    if v_p.kind <> 'refund' then perform confirm_if_deposit_paid(v_a.id); end if;
  else
    update payments set status = 'rejected' where id = v_p.id returning * into v_p;
  end if;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (v_p.business_id, p_actor, case when p_approve then 'payment_verified' else 'payment_rejected' end,
          'payment', v_p.id::text, jsonb_build_object('appointment', v_a.id, 'amount', v_p.amount));
  return v_p;
end $$;

-- ---------- Reemplazos atómicos: horarios y relaciones empleado-servicio ----------
create or replace function public.replace_working_hours(p_actor uuid, p_employee uuid, p_segments jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_biz uuid;
begin
  select business_id into v_biz from employees where id = p_employee;
  if not found then raise exception 'empleado_no_existe'; end if;
  perform assert_member(v_biz, p_actor, true);
  if p_segments is null or jsonb_typeof(p_segments) <> 'array' then
    raise exception 'horarios_invalidos';
  end if;
  if exists (select 1 from jsonb_array_elements(p_segments) s where jsonb_typeof(s) <> 'object') then
    raise exception 'horarios_invalidos';
  end if;
  delete from working_hours where employee_id = p_employee;
  insert into working_hours (employee_id, weekday, start_time, end_time)
  select p_employee, (s->>'weekday')::smallint, (s->>'start_time')::time, (s->>'end_time')::time
    from jsonb_array_elements(p_segments) s;
  -- Tramos que se pisan en el mismo día dejarían el horario ambiguo: se rechazan (revierte todo).
  if exists (
    select 1 from working_hours a
      join working_hours b on b.employee_id = a.employee_id and b.weekday = a.weekday and a.id < b.id
       and a.start_time < b.end_time and b.start_time < a.end_time
     where a.employee_id = p_employee
  ) then raise exception 'horarios_solapados'; end if;
  insert into audit_logs (business_id, actor_id, action, entity, entity_id)
  values (v_biz, p_actor, 'hours_updated', 'employee', p_employee::text);
end $$;

create or replace function public.set_employee_services(p_actor uuid, p_employee uuid, p_services uuid[])
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_biz uuid;
begin
  select business_id into v_biz from employees where id = p_employee;
  if not found then raise exception 'empleado_no_existe'; end if;
  perform assert_member(v_biz, p_actor, true);
  if p_services is null then raise exception 'servicios_invalidos'; end if;
  delete from employee_services where employee_id = p_employee and service_id <> all(p_services);
  insert into employee_services (employee_id, service_id, business_id)
  select p_employee, s.id, v_biz from services s
   where s.business_id = v_biz and s.id = any(p_services)
  on conflict do nothing;
end $$;

create or replace function public.set_service_employees(p_actor uuid, p_service uuid, p_employees uuid[])
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_biz uuid;
begin
  select business_id into v_biz from services where id = p_service;
  if not found then raise exception 'servicio_no_existe'; end if;
  perform assert_member(v_biz, p_actor, true);
  if p_employees is null then raise exception 'empleados_invalidos'; end if;
  delete from employee_services where service_id = p_service and employee_id <> all(p_employees);
  insert into employee_services (employee_id, service_id, business_id)
  select e.id, p_service, v_biz from employees e
   where e.business_id = v_biz and e.id = any(p_employees)
  on conflict do nothing;
end $$;

-- ---------- Límite de empleados según el plan ----------
create or replace function public.enforce_employee_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_max int; v_count int;
begin
  if not new.active then return new; end if;
  if tg_op = 'UPDATE' and old.active then return new; end if;
  select p.max_employees into v_max
    from subscriptions s join subscription_plans p on p.id = s.plan_id
   where s.business_id = new.business_id and s.status in ('active', 'past_due') limit 1;
  if v_max is null then return new; end if;  -- sin límite configurado
  select count(*) into v_count from employees
   where business_id = new.business_id and active and id <> new.id;
  if v_count >= v_max then raise exception 'limite_empleados_plan'; end if;
  return new;
end $$;

drop trigger if exists employees_plan_limit on public.employees;

create trigger employees_plan_limit
  before insert or update of active on public.employees
  for each row execute function public.enforce_employee_limit();

-- ---------- Permisos: solo service_role ----------
revoke all on function
  public.assert_member(uuid, uuid, boolean),
  public.verified_paid(uuid),
  public.assert_slot_bookable(uuid, uuid, timestamptz, int),
  public.confirm_if_deposit_paid(uuid),
  public.change_appointment_status(uuid, uuid, appointment_status, text),
  public.reschedule_appointment(uuid, uuid, timestamptz, uuid, text),
  public.record_payment(uuid, uuid, payment_kind, payment_method, numeric, text, text, boolean, text),
  public.verify_payment(uuid, uuid, boolean),
  public.replace_working_hours(uuid, uuid, jsonb),
  public.set_employee_services(uuid, uuid, uuid[]),
  public.set_service_employees(uuid, uuid, uuid[])
from public, anon, authenticated;

grant execute on function
  public.assert_member(uuid, uuid, boolean),
  public.verified_paid(uuid),
  public.assert_slot_bookable(uuid, uuid, timestamptz, int),
  public.confirm_if_deposit_paid(uuid),
  public.change_appointment_status(uuid, uuid, appointment_status, text),
  public.reschedule_appointment(uuid, uuid, timestamptz, uuid, text),
  public.record_payment(uuid, uuid, payment_kind, payment_method, numeric, text, text, boolean, text),
  public.verify_payment(uuid, uuid, boolean),
  public.replace_working_hours(uuid, uuid, jsonb),
  public.set_employee_services(uuid, uuid, uuid[]),
  public.set_service_employees(uuid, uuid, uuid[])
to service_role;

commit;
