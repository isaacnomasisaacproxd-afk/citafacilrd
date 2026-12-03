-- CitaFácil RD - Migración 0006 corregida: notificaciones, recordatorios y enlaces de pago.
-- Principios: un fallo al encolar un aviso NUNCA debe impedir una reserva; ningún mensaje se marca
-- como enviado hasta que el proveedor lo confirme (lo hace el servidor, no la base de datos).

begin;

-- ---------- Ampliar la tabla de notificaciones ----------
alter table public.notifications
  add column if not exists scheduled_for timestamptz not null default now(),
  add column if not exists recipient     text,
  add column if not exists payload       jsonb not null default '{}'::jsonb,
  add column if not exists attempts      int not null default 0,
  add column if not exists locked_until  timestamptz,
  add column if not exists sent_at       timestamptz,
  add column if not exists read_at       timestamptz;

create index if not exists notifications_due_idx on public.notifications (scheduled_for) where status = 'queued';
create index if not exists notifications_business_idx on public.notifications (business_id, created_at desc);

-- Los miembros solo pueden marcar como leídos los avisos internos.
drop policy if exists notif_member_mark_read on public.notifications;
create policy notif_member_mark_read on public.notifications for update
  using (is_member(business_id) and channel = 'in_app')
  with check (is_member(business_id) and channel = 'in_app');
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------- Enlaces de pago ----------
alter table public.payments add column if not exists payment_url text;
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.payments'::regclass and conname = 'payments_payment_url_https_check') then
    alter table public.payments add constraint payments_payment_url_https_check
      check (payment_url is null or (payment_url ~ '^https://[^[:space:]]+$' and char_length(payment_url) <= 500));
  end if;
end $$;

-- ---------- Datos que viajan con cada aviso (foto del momento) ----------
create or replace function public.appointment_payload(p_appointment uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'appointment_id', a.id, 'status', a.status,
    'starts_at', a.starts_at, 'duration_minutes', a.duration_minutes,
    'service_name', a.service_name, 'service_price', a.service_price,
    'deposit_required', a.deposit_required, 'hold_expires_at', a.hold_expires_at,
    'business_name', b.name, 'business_slug', b.slug, 'business_phone', b.phone,
    'business_address', b.address, 'timezone', b.timezone, 'hour12', not s.time_format_24h,
    'cancellation_hours', s.cancellation_hours, 'employee_name', e.name,
    'customer_name', c.name, 'customer_phone', c.phone)
  from appointments a
  join businesses b on b.id = a.business_id
  join business_settings s on s.business_id = a.business_id
  join employees e on e.id = a.employee_id
  join customers c on c.id = a.customer_id
  where a.id = p_appointment
$$;

-- ---------- Encolar un correo al cliente ----------
-- Devuelve: 'queued' | 'duplicado' | 'sin_correo' | 'sin_consentimiento'.
-- Sin correo o sin consentimiento se guarda como 'skipped' con su motivo, para poder
-- ofrecer la alternativa manual (por ejemplo, WhatsApp) en el panel.
create or replace function public._enqueue_customer_email(
  p_appt uuid, p_type text, p_dedupe text,
  p_scheduled timestamptz default now(), p_extra jsonb default '{}'::jsonb
) returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; c customers; v_to text; v_status notification_status; v_error text; v_id uuid;
begin
  select * into a from appointments where id = p_appt;
  if not found then return 'cita_no_existe'; end if;
  select * into c from customers where id = a.customer_id;
  v_to := nullif(btrim(coalesce(c.email, '')), '');
  if v_to is null then
    v_status := 'skipped'::notification_status; v_error := 'sin_correo';
  elsif not c.accepts_email then
    v_status := 'skipped'::notification_status; v_error := 'sin_consentimiento';
  else
    v_status := 'queued'::notification_status;
  end if;

  insert into notifications (business_id, appointment_id, channel, type, status, error,
                             dedupe_key, scheduled_for, recipient, payload)
  values (a.business_id, a.id, 'email', p_type, v_status, v_error, p_dedupe, p_scheduled, v_to,
          coalesce(appointment_payload(a.id), '{}'::jsonb) || coalesce(p_extra, '{}'::jsonb))
  on conflict (dedupe_key) do update
    set status = excluded.status, scheduled_for = excluded.scheduled_for,
        recipient = excluded.recipient, payload = excluded.payload,
        error = excluded.error, attempts = 0, locked_until = null, sent_at = null
    where notifications.status = 'skipped'
      and excluded.status = 'queued'
      and excluded.type in ('reminder_24h', 'reminder_2h')
  returning id into v_id;

  if v_id is null then return 'duplicado'; end if;
  return coalesce(v_error, 'queued');
end $$;

-- ---------- Aviso interno para el negocio ----------
create or replace function public._enqueue_inapp(
  p_business uuid, p_appt uuid, p_type text, p_dedupe text, p_payload jsonb
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into notifications (business_id, appointment_id, channel, type, status, dedupe_key, payload, sent_at)
  values (p_business, p_appt, 'in_app', p_type, 'sent', p_dedupe, coalesce(p_payload, '{}'::jsonb), now())
  on conflict (dedupe_key) do nothing;
end $$;

-- ---------- Recordatorios: cancelar los pendientes y crear los vigentes ----------
create or replace function public._reschedule_reminders(p_appt uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s business_settings; v_epoch bigint;
begin
  update notifications set status = 'skipped', error = 'cita_modificada'
   where appointment_id = p_appt and type in ('reminder_24h', 'reminder_2h') and status = 'queued';

  select * into a from appointments where id = p_appt;
  if not found or a.status <> 'confirmed' then return; end if;
  select * into s from business_settings where business_id = a.business_id;
  v_epoch := extract(epoch from a.starts_at)::bigint;

  if s.reminder_24h and a.starts_at - interval '24 hours' > now() then
    perform _enqueue_customer_email(a.id, 'reminder_24h', 'reminder_24h:' || a.id || ':' || v_epoch,
                                    a.starts_at - interval '24 hours');
  end if;
  if s.reminder_2h and a.starts_at - interval '2 hours' > now() then
    perform _enqueue_customer_email(a.id, 'reminder_2h', 'reminder_2h:' || a.id || ':' || v_epoch,
                                    a.starts_at - interval '2 hours');
  end if;
end $$;

-- ---------- Disparador en citas ----------
create or replace function public.trg_appointments_notify() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_epoch bigint;
begin
  begin
    if tg_op = 'INSERT' then
      if new.status = 'confirmed' then
        perform _enqueue_customer_email(new.id, 'booking_confirmed', 'booking_confirmed:' || new.id);
        perform _reschedule_reminders(new.id);
      elsif new.status = 'pending_payment' then
        perform _enqueue_customer_email(new.id, 'booking_pending', 'booking_pending:' || new.id);
      end if;
      perform _enqueue_inapp(new.business_id, new.id, 'new_booking', 'inapp_new:' || new.id,
                             appointment_payload(new.id));
      return new;
    end if;

    if new.status is distinct from old.status then
      if new.status = 'confirmed' and old.status = 'pending_payment' then
        perform _enqueue_customer_email(new.id, 'booking_confirmed', 'booking_confirmed:' || new.id);
        perform _reschedule_reminders(new.id);
      elsif new.status = 'cancelled' then
        perform _enqueue_customer_email(new.id, 'cancelled', 'cancelled:' || new.id);
        perform _reschedule_reminders(new.id);
        perform _enqueue_inapp(new.business_id, new.id, 'cancelled', 'inapp_cancel:' || new.id,
                               appointment_payload(new.id));
      elsif new.status in ('completed', 'no_show', 'expired') then
        perform _reschedule_reminders(new.id);
      end if;
    end if;

    if new.starts_at is distinct from old.starts_at and new.status in ('pending_payment', 'confirmed') then
      v_epoch := extract(epoch from new.starts_at)::bigint;
      perform _enqueue_customer_email(new.id, 'rescheduled', 'rescheduled:' || new.id || ':' || v_epoch,
                                      now(), jsonb_build_object('previous_starts_at', old.starts_at));
      perform _reschedule_reminders(new.id);
      perform _enqueue_inapp(new.business_id, new.id, 'rescheduled', 'inapp_resched:' || new.id || ':' || v_epoch,
                             appointment_payload(new.id) || jsonb_build_object('previous_starts_at', old.starts_at));
    end if;
  exception when others then
    raise warning 'trg_appointments_notify: %', sqlerrm; -- un aviso fallido no debe frenar la reserva
  end;
  return new;
end $$;

drop trigger if exists appointments_notify on public.appointments;
create trigger appointments_notify after insert or update on public.appointments
  for each row execute function public.trg_appointments_notify();

-- ---------- Disparador en pagos ----------
create or replace function public.trg_payments_notify() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  begin
    if new.status = 'verified' and new.kind <> 'refund'
       and (tg_op = 'INSERT' or old.status is distinct from 'verified') then
      perform _enqueue_customer_email(new.appointment_id, 'payment_confirmed', 'payment_confirmed:' || new.id,
        now(), jsonb_build_object('amount', new.amount, 'method', new.method, 'kind', new.kind));
    end if;
    if tg_op = 'INSERT' and new.status = 'pending' and new.method = 'bank_transfer' then
      perform _enqueue_inapp(new.business_id, new.appointment_id, 'transfer_reported', 'inapp_transfer:' || new.id,
        coalesce(appointment_payload(new.appointment_id), '{}'::jsonb)
        || jsonb_build_object('amount', new.amount, 'reference', new.reference));
    end if;
  exception when others then
    raise warning 'trg_payments_notify: %', sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists payments_notify on public.payments;
create trigger payments_notify after insert or update of status on public.payments
  for each row execute function public.trg_payments_notify();

-- ---------- Reservar mensajes para enviar (varias ejecuciones a la vez no se pisan) ----------
create or replace function public.claim_notifications(p_limit int default 25)
returns setof public.notifications language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Avisos que agotaron sus 5 intentos: se marcan 'failed' (antes quedaban 'queued' para siempre).
  update notifications
     set status = 'failed', error = coalesce(error, 'max_intentos_agotados')
   where status = 'queued' and channel = 'email' and attempts >= 5
     and (locked_until is null or locked_until < now());

  return query
  with c as (
    update notifications n
       set attempts = n.attempts + 1, locked_until = now() + interval '10 minutes'
     where n.id in (
       select id from notifications
        where status = 'queued' and channel = 'email' and scheduled_for <= now()
          and (locked_until is null or locked_until < now()) and attempts < 5
        order by scheduled_for
        limit greatest(1, least(coalesce(p_limit, 25), 100))
        for update skip locked)
    returning n.*
  )
  select * from c;
end $$;

-- ---------- Enlace de pago generado por el proveedor del negocio ----------
-- Se registra PENDIENTE; solo cuenta como dinero recibido cuando un administrador lo verifica.
create or replace function public.register_payment_link(
  p_actor uuid, p_appointment uuid, p_amount numeric, p_url text, p_idempotency_key text default null
) returns public.payments language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; v_p payments;
begin
  select * into a from appointments where id = p_appointment for update;
  if not found then raise exception 'cita_no_existe'; end if;
  perform assert_member(a.business_id, p_actor, true);
  if a.status not in ('pending_payment', 'confirmed') then raise exception 'estado_no_permite_cambio'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'monto_invalido'; end if;
  if p_url is null or p_url !~ '^https://[^[:space:]]+$' or char_length(p_url) > 500 then
    raise exception 'enlace_invalido';
  end if;
  if verified_paid(a.id) + p_amount > a.service_price then raise exception 'pago_excede_precio'; end if;

  begin
    insert into payments (business_id, appointment_id, kind, method, amount, status, payment_url, idempotency_key)
    values (a.business_id, a.id,
            (case when a.status = 'pending_payment' then 'deposit' else 'balance' end)::payment_kind,
            'payment_link', p_amount, 'pending', p_url, p_idempotency_key)
    returning * into v_p;
  exception when unique_violation then
    select * into v_p from payments where business_id = a.business_id and idempotency_key = p_idempotency_key;
    if not found then raise; end if;
    if v_p.appointment_id <> a.id then raise exception 'clave_idempotencia_en_uso'; end if;
    return v_p;
  end;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (a.business_id, p_actor, 'payment_link_registered', 'payment', v_p.id::text,
          jsonb_build_object('appointment_id', a.id, 'amount', p_amount));
  return v_p;
end $$;

-- ---------- Enviar por correo el enlace de pago ----------
create or replace function public.enqueue_payment_link_email(p_actor uuid, p_payment uuid, p_key text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare p payments;
begin
  select * into p from payments where id = p_payment;
  if not found then raise exception 'pago_no_existe'; end if;
  perform assert_member(p.business_id, p_actor, true);
  if p.method <> 'payment_link' or p.status <> 'pending' or p.payment_url is null then
    raise exception 'pago_ya_procesado';
  end if;
  return _enqueue_customer_email(p.appointment_id, 'payment_link', 'payment_link:' || p.id || ':' || p_key,
    now(), jsonb_build_object('amount', p.amount, 'payment_url', p.payment_url));
end $$;

-- ---------- Pedir al cliente que reprograme (no mueve la cita por su cuenta) ----------
create or replace function public.enqueue_reschedule_request(p_actor uuid, p_appointment uuid, p_key text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments;
begin
  select * into a from appointments where id = p_appointment;
  if not found then raise exception 'cita_no_existe'; end if;
  perform assert_member(a.business_id, p_actor, false);
  if a.status not in ('pending_payment', 'confirmed') or a.starts_at <= now() then
    raise exception 'estado_no_permite_cambio';
  end if;
  return _enqueue_customer_email(a.id, 'reschedule_request', 'reschedule_request:' || a.id || ':' || p_key);
end $$;

-- ---------- Preferencia de correo del cliente (por su enlace privado) ----------
create or replace function public.customer_set_email_pref(p_token text, p_accepts boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_accepts is null then raise exception 'valor_invalido'; end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'reserva_no_existe'; end if;
  update customers set accepts_email = p_accepts
   where id = (select customer_id from appointments where access_token = p_token);
  if not found then raise exception 'reserva_no_existe'; end if;
end $$;

-- ---------- Permisos ----------
revoke all on function
  public.appointment_payload(uuid),
  public._enqueue_customer_email(uuid, text, text, timestamptz, jsonb),
  public._enqueue_inapp(uuid, uuid, text, text, jsonb),
  public._reschedule_reminders(uuid),
  public.trg_appointments_notify(),
  public.trg_payments_notify(),
  public.claim_notifications(int),
  public.register_payment_link(uuid, uuid, numeric, text, text),
  public.enqueue_payment_link_email(uuid, uuid, text),
  public.enqueue_reschedule_request(uuid, uuid, text),
  public.customer_set_email_pref(text, boolean)
from public, anon, authenticated;

grant execute on function
  public.claim_notifications(int),
  public.register_payment_link(uuid, uuid, numeric, text, text),
  public.enqueue_payment_link_email(uuid, uuid, text),
  public.enqueue_reschedule_request(uuid, uuid, text),
  public.customer_set_email_pref(text, boolean)
to service_role;

commit;
