-- CitaFácil RD - Migración 0001 (BASELINE FINAL)
-- Para una base VACÍA (o vaciada con 00_reset_opcional.sql). Requiere PostgreSQL 15+ (Supabase).
-- Si ya existen tablas de CitaFácil, el bloque de guarda de abajo aborta con un mensaje claro
-- (todo el archivo es una sola transacción: si algo falla, no queda nada a medias).
begin;

do $$
begin
  if to_regclass('public.users') is not null
     or to_regclass('public.businesses') is not null
     or to_regclass('public.appointments') is not null then
    raise exception 'Ya existen tablas de CitaFácil en public. Ejecuta primero 00_reset_opcional.sql (BORRA TODO) o revisa tu base antes de continuar.';
  end if;
end $$;

-- =====================================================================
-- CitaFácil RD - Migración 0001 (Etapa 1: MVP)
-- PostgreSQL / Supabase. Revisión estática; validar en un proyecto de prueba.
-- Dinero: numeric(12,2) en DOP. Fechas: timestamptz (UTC en la base).
-- =====================================================================

create extension if not exists btree_gist;

-- ---------- Tipos (idempotentes para los ENUM ya existentes) ----------
DO $$
BEGIN
  IF to_regtype('public.platform_role') IS NULL THEN
    CREATE TYPE public.platform_role AS ENUM ('superadmin', 'user');
  END IF;
  IF to_regtype('public.business_role') IS NULL THEN
    CREATE TYPE public.business_role AS ENUM ('owner', 'admin', 'staff');
  END IF;
  IF to_regtype('public.business_status') IS NULL THEN
    CREATE TYPE public.business_status AS ENUM ('pending', 'active', 'suspended');
  END IF;
  IF to_regtype('public.appointment_status') IS NULL THEN
    CREATE TYPE public.appointment_status AS ENUM
      ('pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired');
  END IF;
  IF to_regtype('public.deposit_mode') IS NULL THEN
    CREATE TYPE public.deposit_mode AS ENUM ('none', 'fixed', 'percent', 'full');
  END IF;
  IF to_regtype('public.payment_method') IS NULL THEN
    CREATE TYPE public.payment_method AS ENUM
      ('cash', 'card_pos', 'bank_transfer', 'payment_link', 'azul', 'cardnet', 'paypal');
  END IF;
  IF to_regtype('public.payment_kind') IS NULL THEN
    CREATE TYPE public.payment_kind AS ENUM ('deposit', 'balance', 'full', 'refund');
  END IF;
  IF to_regtype('public.payment_status') IS NULL THEN
    CREATE TYPE public.payment_status AS ENUM
      ('pending', 'verified', 'rejected', 'refunded');
  END IF;
  IF to_regtype('public.notification_channel') IS NULL THEN
    CREATE TYPE public.notification_channel AS ENUM ('email', 'whatsapp', 'in_app');
  END IF;
  IF to_regtype('public.notification_status') IS NULL THEN
    CREATE TYPE public.notification_status AS ENUM ('queued', 'sent', 'failed', 'skipped');
  END IF;
  IF to_regtype('public.time_off_kind') IS NULL THEN
    CREATE TYPE public.time_off_kind AS ENUM ('vacation', 'holiday', 'block');
  END IF;
END
$$;

-- ---------- Utilidad: updated_at ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- users (perfil ligado a auth.users) ----------
create table public.users (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  full_name     text,
  phone         text,
  platform_role platform_role not null default 'user',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.users (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Planes y suscripciones ----------
create table public.subscription_plans (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique,
  name                 text not null,
  price_dop            numeric(12,2) not null default 0 check (price_dop >= 0),
  price_usd            numeric(12,2) check (price_usd >= 0),
  max_employees        int check (max_employees > 0),           -- null = sin límite
  max_appointments_month int check (max_appointments_month > 0), -- null = sin límite
  features             jsonb not null default '{}'::jsonb,
  active               boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- VALORES PROVISIONALES: precios en 0 y límites de ejemplo.
-- El superadministrador debe definirlos desde el panel.
insert into public.subscription_plans (code, name, max_employees, max_appointments_month, features) values
  ('free',    'Gratis',  1,    50,   '{"reminders":false,"stats":false,"deposits":false}'),
  ('pro',     'Pro',     5,    500,  '{"reminders":true,"stats":true,"deposits":true}'),
  ('premium', 'Premium', null, null, '{"reminders":true,"stats":true,"deposits":true,"advanced_reports":true,"priority_support":true}');

-- ---------- Negocios ----------
create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique
              check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  name        text not null check (char_length(name) between 2 and 120),
  category    text not null,
  description text,
  address     text,
  maps_url    text,
  phone       text,
  whatsapp    text,
  logo_path   text,
  cover_path  text,
  timezone    text not null default 'America/Santo_Domingo',
  status      business_status not null default 'pending',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.business_members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id     uuid not null references public.users(id) on delete cascade,
  role        business_role not null default 'staff',
  created_at  timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index on public.business_members (user_id);

create table public.business_settings (
  business_id            uuid primary key references public.businesses(id) on delete cascade,
  currency               text not null default 'DOP',
  time_format_24h        boolean not null default false,
  buffer_minutes         int not null default 0 check (buffer_minutes between 0 and 240),
  slot_interval_minutes  int not null default 15 check (slot_interval_minutes between 5 and 120),
  booking_hold_minutes   int not null default 15 check (booking_hold_minutes between 5 and 120),
  min_notice_minutes     int not null default 60 check (min_notice_minutes >= 0),
  max_days_ahead         int not null default 60 check (max_days_ahead between 1 and 365),
  cancellation_hours     int not null default 24 check (cancellation_hours >= 0),
  cancellation_policy    text,
  default_deposit_mode   deposit_mode not null default 'none',
  default_deposit_value  numeric(12,2) not null default 0 check (default_deposit_value >= 0),
  check (default_deposit_mode <> 'percent' or default_deposit_value <= 100),
  accepts_cash           boolean not null default true,
  accepts_transfer       boolean not null default true,
  bank_instructions      text,   -- texto que el propietario decide publicar
  reminder_24h           boolean not null default true,
  reminder_2h            boolean not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create table public.subscriptions (
  id                   uuid primary key default gen_random_uuid(),
  business_id          uuid not null references public.businesses(id) on delete cascade,
  plan_id              uuid not null references public.subscription_plans(id),
  status               text not null default 'active'
                       check (status in ('active', 'past_due', 'cancelled')),
  current_period_start timestamptz not null default now(),
  current_period_end   timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index subscriptions_one_open_per_business
  on public.subscriptions (business_id) where status in ('active', 'past_due');

-- ---------- Servicios y empleados ----------
create table public.services (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references public.businesses(id) on delete cascade,
  name             text not null check (char_length(name) between 2 and 120),
  description      text,
  price            numeric(12,2) not null check (price >= 0),
  duration_minutes int not null check (duration_minutes between 5 and 720),
  prep_minutes     int not null default 0 check (prep_minutes between 0 and 240),
  deposit_mode     deposit_mode not null default 'none',
  deposit_value    numeric(12,2) not null default 0 check (deposit_value >= 0),
  check (deposit_mode <> 'percent' or deposit_value <= 100),
  cancellation_policy text,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, business_id)
);
create index on public.services (business_id) where active;

create table public.employees (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id     uuid references public.users(id) on delete set null,
  name        text not null check (char_length(name) between 2 and 120),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, business_id)
);
create index on public.employees (business_id) where active;

create table public.employee_services (
  employee_id uuid not null,
  service_id  uuid not null,
  business_id uuid not null,
  primary key (employee_id, service_id),
  foreign key (employee_id, business_id) references public.employees(id, business_id) on delete cascade,
  foreign key (service_id,  business_id) references public.services(id,  business_id) on delete cascade
);

-- Varios tramos por día permiten modelar descansos (hueco entre tramos).
create table public.working_hours (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6), -- 0 = domingo
  start_time  time not null,
  end_time    time not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (end_time > start_time)
);
create index on public.working_hours (employee_id, weekday);

-- employee_id nulo = aplica a todo el negocio (feriado, cierre).
create table public.time_off (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid,
  kind        time_off_kind not null default 'block',
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  reason      text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (employee_id, business_id) references public.employees(id, business_id) on delete cascade
);
create index on public.time_off (business_id, starts_at, ends_at);

-- ---------- Clientes (por negocio; notas internas nunca públicas) ----------
create table public.customers (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses(id) on delete cascade,
  user_id        uuid references public.users(id) on delete set null,
  name           text not null check (char_length(name) between 2 and 120),
  phone          text not null check (char_length(phone) between 7 and 20),
  email          text,
  internal_notes text,
  accepts_email  boolean not null default true,
  accepts_whatsapp boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (business_id, phone),
  unique (id, business_id)
);

-- ---------- Citas ----------
create table public.appointments (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references public.businesses(id) on delete cascade,
  customer_id      uuid not null,
  employee_id      uuid not null,
  service_id       uuid,
  -- copia del servicio al reservar (el historial no cambia si se edita el servicio)
  service_name     text not null,
  service_price    numeric(12,2) not null check (service_price >= 0),
  duration_minutes int not null check (duration_minutes > 0),
  prep_minutes     int not null default 0,
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,  -- fin del bloque ocupado (servicio + preparación + intervalo)
  status           appointment_status not null,
  deposit_required numeric(12,2) not null default 0 check (deposit_required >= 0),
  hold_expires_at  timestamptz,
  idempotency_key  text not null check (length(trim(idempotency_key)) > 0),
  created_by       uuid references public.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (ends_at > starts_at),
  check (deposit_required <= service_price),
  foreign key (customer_id, business_id) references public.customers(id, business_id),
  foreign key (employee_id, business_id) references public.employees(id, business_id),
  unique (business_id, idempotency_key),
  unique (id, business_id),
  foreign key (service_id, business_id) references public.services(id, business_id),
  -- GARANTÍA CENTRAL: un empleado no puede tener dos citas activas que se solapen.
  constraint no_overlap_per_employee exclude using gist (
    employee_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending_payment', 'confirmed'))
);
create index on public.appointments (business_id, starts_at);
create index on public.appointments (customer_id);
create index on public.appointments (hold_expires_at) where status = 'pending_payment';

create table public.appointment_status_history (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  from_status    appointment_status,
  to_status      appointment_status not null,
  changed_by     uuid references public.users(id) on delete set null,
  reason         text,
  created_at     timestamptz not null default now()
);
create index on public.appointment_status_history (appointment_id);

create or replace function public.log_appointment_status() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid;
begin
  v_actor := coalesce(auth.uid(), nullif(current_setting('app.actor', true), '')::uuid);
  if tg_op = 'INSERT' then
    insert into appointment_status_history (appointment_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, v_actor);
  elsif new.status is distinct from old.status then
    insert into appointment_status_history (appointment_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, v_actor);
  end if;
  return new;
end $$;

create trigger appointments_status_history
  after insert or update of status on public.appointments
  for each row execute function public.log_appointment_status();

-- ---------- Pagos ----------
create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references public.businesses(id) on delete cascade,
  appointment_id  uuid not null,
  kind            payment_kind not null,
  method          payment_method not null,
  amount          numeric(12,2) not null check (amount > 0),
  status          payment_status not null default 'pending',
  reference       text,          -- referencia de transferencia indicada por el cliente
  proof_path      text,          -- comprobante en almacenamiento privado (NO prueba el pago)
  verified_by     uuid references public.users(id) on delete set null,
  verified_at     timestamptz,
  idempotency_key text,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- un pago solo es 'verified' si alguien lo verificó
  check (status <> 'verified' or (verified_by is not null and verified_at is not null)
         or method in ('azul', 'cardnet', 'paypal')),
  unique (business_id, idempotency_key),
  foreign key (appointment_id, business_id)
    references public.appointments(id, business_id) on delete cascade
);
create index on public.payments (appointment_id);

create table public.payment_events (
  id          uuid primary key default gen_random_uuid(),
  payment_id  uuid references public.payments(id) on delete set null,
  provider    text not null,
  event_id    text not null,
  payload     jsonb not null,
  signature_ok boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (provider, event_id)  -- idempotencia de notificaciones del proveedor
);

-- ---------- Notificaciones y auditoría ----------
create table public.notifications (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses(id) on delete cascade,
  appointment_id      uuid references public.appointments(id) on delete cascade,
  channel             notification_channel not null,
  type                text not null,
  status              notification_status not null default 'queued',
  provider_message_id text,   -- solo se marca 'sent' si el proveedor lo confirma
  error               text,
  dedupe_key          text not null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (dedupe_key)         -- evita mensajes duplicados
);

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  business_id uuid references public.businesses(id) on delete set null,
  actor_id    uuid references public.users(id) on delete set null,
  action      text not null,
  entity      text not null,
  entity_id   text,
  details     jsonb,
  created_at  timestamptz not null default now()
);
create index on public.audit_logs (business_id, created_at desc);

-- ---------- Índices adicionales (claves foráneas usadas en cascadas y consultas) ----------
create index on public.appointments (service_id);
create index on public.employees (user_id);
create index on public.payments (business_id);
create index on public.notifications (appointment_id);
create index on public.subscriptions (plan_id);

-- ---------- Zona horaria válida (un valor inválido rompería create_appointment) ----------
create or replace function public.validate_business_timezone() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'zona_horaria_invalida';
  end if;
  return new;
end $$;

create trigger businesses_validate_timezone
  before insert or update of timezone on public.businesses
  for each row execute function public.validate_business_timezone();

-- ---------- Triggers updated_at ----------
do $$
declare t text;
begin
  foreach t in array array['users','subscription_plans','businesses','business_settings',
    'subscriptions','services','employees','working_hours','time_off','customers',
    'appointments','payments','notifications']
  loop
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- =====================================================================
-- Cálculo de anticipo (servidor): nunca confiar en el navegador
-- =====================================================================
create or replace function public.compute_deposit(p_price numeric, p_mode deposit_mode, p_value numeric)
returns numeric language sql immutable as $$
  select case p_mode
    when 'none'    then 0
    when 'fixed'   then least(p_value, p_price)
    when 'percent' then round(p_price * least(p_value, 100) / 100, 2)
    when 'full'    then p_price
  end
$$;

-- =====================================================================
-- Reserva segura. Solo la ejecuta el servidor (service_role).
-- =====================================================================
create or replace function public.create_appointment(
  p_business_id uuid, p_service_id uuid, p_employee_id uuid, p_starts_at timestamptz,
  p_customer_name text, p_customer_phone text, p_customer_email text,
  p_idempotency_key text, p_created_by uuid default null
) returns public.appointments
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_biz businesses; v_set business_settings; v_svc services;
  v_cust_id uuid; v_appt appointments;
  v_end_service timestamptz; v_end_block timestamptz;
  v_ls timestamp; v_le timestamp;
  v_deposit numeric(12,2); v_mode deposit_mode; v_val numeric(12,2);
  v_status appointment_status;
begin
  if p_business_id is null or p_service_id is null or p_employee_id is null or p_starts_at is null then
    raise exception 'datos_requeridos';
  end if;
  if nullif(btrim(coalesce(p_idempotency_key, '')), '') is null then
    raise exception 'idempotency_key_requerida';
  end if;
  if nullif(btrim(coalesce(p_customer_email, '')), '') is not null
     and (char_length(btrim(p_customer_email)) > 254
          or btrim(p_customer_email) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception 'correo_invalido';
  end if;

  if p_created_by is not null then
    perform set_config('app.actor', p_created_by::text, true);
  end if;

  -- Idempotencia: si el cliente pulsa varias veces, devolver la misma cita
  select * into v_appt from appointments
   where business_id = p_business_id and idempotency_key = p_idempotency_key;
  if found then return v_appt; end if;

  select * into v_biz from businesses where id = p_business_id and status = 'active';
  if not found then raise exception 'negocio_no_disponible'; end if;

  select * into v_set from business_settings where business_id = p_business_id;
  if not found then raise exception 'negocio_sin_configuracion'; end if;

  select * into v_svc from services
   where id = p_service_id and business_id = p_business_id and active;
  if not found then raise exception 'servicio_no_disponible'; end if;

  if not exists (
    select 1 from employees e
    join employee_services es on es.employee_id = e.id and es.service_id = p_service_id
    where e.id = p_employee_id and e.business_id = p_business_id and e.active
  ) then raise exception 'empleado_no_disponible'; end if;

  if p_starts_at < now() + make_interval(mins => v_set.min_notice_minutes)
     and p_created_by is null then
    raise exception 'horario_pasado';
  end if;
  if p_starts_at > now() + make_interval(days => v_set.max_days_ahead) then
    raise exception 'horario_muy_lejano';
  end if;

  -- Liberar reservas pendientes vencidas de este empleado
  update appointments set status = 'expired'
   where employee_id = p_employee_id and status = 'pending_payment'
     and hold_expires_at < now();

  v_end_service := p_starts_at + make_interval(mins => v_svc.duration_minutes);
  v_end_block   := v_end_service
                   + make_interval(mins => v_svc.prep_minutes + v_set.buffer_minutes);
  v_ls := p_starts_at   at time zone v_biz.timezone;
  v_le := v_end_block at time zone v_biz.timezone;

  -- Debe caber completo dentro de un tramo laboral del mismo día local
  if v_ls::date <> v_le::date
     or not exists (
       select 1 from working_hours w
        where w.employee_id = p_employee_id
          and w.weekday = extract(dow from v_ls)::int
          and w.start_time <= v_ls::time and w.end_time >= v_le::time
     ) then
    raise exception 'fuera_de_horario';
  end if;

  -- Vacaciones, feriados y bloqueos
  if exists (
    select 1 from time_off t
     where t.business_id = p_business_id
       and (t.employee_id is null or t.employee_id = p_employee_id)
       and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(p_starts_at, v_end_block, '[)')
  ) then raise exception 'horario_bloqueado'; end if;

  -- Anticipo calculado aquí (servicio manda; si no define, usa el del negocio)
  if v_svc.deposit_mode <> 'none' then
    v_mode := v_svc.deposit_mode; v_val := v_svc.deposit_value;
  else
    v_mode := v_set.default_deposit_mode; v_val := v_set.default_deposit_value;
  end if;
  v_deposit := compute_deposit(v_svc.price, v_mode, v_val);
  v_status  := (case when v_deposit > 0 then 'pending_payment' else 'confirmed' end)::appointment_status;

  -- Cliente (único por negocio + teléfono)
  insert into customers (business_id, name, phone, email)
  values (p_business_id, btrim(p_customer_name), btrim(p_customer_phone), nullif(btrim(p_customer_email), ''))
  on conflict (business_id, phone) do update
    set name = excluded.name,
        email = coalesce(excluded.email, customers.email)
  returning id into v_cust_id;

  begin
    insert into appointments (
      business_id, customer_id, employee_id, service_id, service_name, service_price,
      duration_minutes, prep_minutes, starts_at, ends_at, status, deposit_required,
      hold_expires_at, idempotency_key, created_by
    ) values (
      p_business_id, v_cust_id, p_employee_id, v_svc.id, v_svc.name, v_svc.price,
      v_svc.duration_minutes, v_svc.prep_minutes, p_starts_at, v_end_block, v_status, v_deposit,
      case when v_status = 'pending_payment'
           then now() + make_interval(mins => v_set.booking_hold_minutes) end,
      p_idempotency_key, p_created_by
    ) returning * into v_appt;
  exception
    when exclusion_violation then raise exception 'horario_no_disponible';
    when unique_violation then
      select * into v_appt from appointments
       where business_id = p_business_id and idempotency_key = p_idempotency_key;
      if not found then raise; end if;
  end;

  return v_appt;
end $$;

revoke all on function public.create_appointment(uuid,uuid,uuid,timestamptz,text,text,text,text,uuid)
  from public, anon, authenticated;
grant execute on function public.create_appointment(uuid,uuid,uuid,timestamptz,text,text,text,text,uuid)
  to service_role;

-- Libera reservas pendientes vencidas (llamar desde un cron cada minuto)
create or replace function public.expire_pending_appointments() returns int
language sql security definer set search_path = public, pg_temp as $$
  with x as (
    update appointments set status = 'expired'
     where status = 'pending_payment' and hold_expires_at < now()
    returning 1)
  select count(*)::int from x
$$;
revoke all on function public.expire_pending_appointments() from public, anon, authenticated;
grant execute on function public.expire_pending_appointments() to service_role;

-- =====================================================================
-- Seguridad a nivel de fila (RLS)
-- Lecturas/escrituras públicas de reserva pasan por el servidor (service_role).
-- =====================================================================
create or replace function public.is_superadmin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from users where id = auth.uid() and platform_role = 'superadmin')
$$;

create or replace function public.is_member(bid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from business_members where business_id = bid and user_id = auth.uid())
$$;

create or replace function public.is_manager(bid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from business_members
                  where business_id = bid and user_id = auth.uid() and role in ('owner', 'admin'))
$$;

do $$
declare t text;
begin
  foreach t in array array['users','subscription_plans','businesses','business_members',
    'business_settings','subscriptions','services','employees','employee_services',
    'working_hours','time_off','customers','appointments','appointment_status_history',
    'payments','payment_events','notifications','audit_logs']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- users: cada quien ve y edita lo suyo (sin poder cambiar su rol de plataforma)
create policy users_self_select on public.users for select
  using (id = auth.uid() or is_superadmin());
create policy users_self_update on public.users for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.users from authenticated;
grant update (full_name, phone) on public.users to authenticated;

-- planes: lectura pública; solo superadmin modifica
create policy plans_read on public.subscription_plans for select using (true);
create policy plans_admin on public.subscription_plans for all
  using (is_superadmin()) with check (is_superadmin());

-- negocios: público ve solo activos; miembros ven el suyo; managers editan
create policy biz_public_read on public.businesses for select
  using (status = 'active' or is_member(id) or is_superadmin());
create policy biz_manager_update on public.businesses for update
  using (is_manager(id)) with check (is_manager(id));
create policy biz_superadmin_all on public.businesses for all
  using (is_superadmin()) with check (is_superadmin());
-- Un managers NO puede activarse a sí mismo: el estado solo lo cambia el superadmin.
revoke update on public.businesses from authenticated;
grant update (name, category, description, address, maps_url, phone, whatsapp,
              logo_path, cover_path, timezone) on public.businesses to authenticated;

create policy members_read on public.business_members for select
  using (user_id = auth.uid() or is_manager(business_id) or is_superadmin());
create or replace function public.is_owner(bid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from business_members
                  where business_id = bid and user_id = auth.uid() and role = 'owner')
$$;

-- Solo un propietario puede tocar filas con rol 'owner' o promover a alguien a 'owner'.
create policy members_insert on public.business_members for insert
  with check (is_manager(business_id) and (role <> 'owner' or is_owner(business_id)));
create policy members_update on public.business_members for update
  using (is_manager(business_id) and (role <> 'owner' or is_owner(business_id)))
  with check (is_manager(business_id) and (role <> 'owner' or is_owner(business_id)));
create policy members_delete on public.business_members for delete
  using (is_manager(business_id) and (role <> 'owner' or is_owner(business_id)));

-- Alta segura: el usuario autenticado crea el negocio y queda como owner.
-- También crea business_settings; evita el problema del primer miembro.
create or replace function public.create_business(
  p_slug text, p_name text, p_category text,
  p_timezone text default 'America/Santo_Domingo'
) returns public.businesses
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_business public.businesses;
  v_tz text := coalesce(nullif(btrim(p_timezone), ''), 'America/Santo_Domingo');
begin
  if v_user is null then
    raise exception 'autenticacion_requerida';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    raise exception 'zona_horaria_invalida';
  end if;

  begin
    insert into public.businesses (slug, name, category, timezone)
    values (lower(btrim(p_slug)), btrim(p_name), btrim(p_category), v_tz)
    returning * into v_business;
  exception when unique_violation then
    raise exception 'slug_en_uso';
  end;

  insert into public.business_members (business_id, user_id, role)
  values (v_business.id, v_user, 'owner');

  insert into public.business_settings (business_id)
  values (v_business.id);

  -- Plan Gratis por defecto (igual que onboard_business)
  insert into public.subscriptions (business_id, plan_id)
  select v_business.id, p.id from public.subscription_plans p where p.code = 'free' and p.active;

  return v_business;
end $$;

revoke all on function public.create_business(text,text,text,text) from public, anon;
grant execute on function public.create_business(text,text,text,text) to authenticated;

create policy settings_member on public.business_settings for select
  using (is_member(business_id) or is_superadmin());
create policy settings_manager_insert on public.business_settings for insert
  with check (is_manager(business_id));
create policy settings_manager_update on public.business_settings for update
  using (is_manager(business_id)) with check (is_manager(business_id));

create policy subs_member on public.subscriptions for select
  using (is_manager(business_id) or is_superadmin());
create policy subs_superadmin on public.subscriptions for all
  using (is_superadmin()) with check (is_superadmin());

-- servicios y empleados: lectura pública si activos y negocio activo
create policy services_read on public.services for select using (
  (active and exists (select 1 from businesses b where b.id = business_id and b.status = 'active'))
  or is_member(business_id) or is_superadmin());
create policy services_manage on public.services for all
  using (is_manager(business_id)) with check (is_manager(business_id));

create policy employees_read on public.employees for select using (
  (active and exists (select 1 from businesses b where b.id = business_id and b.status = 'active'))
  or is_member(business_id) or is_superadmin());
create policy employees_manage on public.employees for all
  using (is_manager(business_id)) with check (is_manager(business_id));

create policy emp_services_read on public.employee_services for select using (
  exists (select 1 from businesses b where b.id = business_id and b.status = 'active')
  or is_member(business_id) or is_superadmin());
create policy emp_services_manage on public.employee_services for all
  using (is_manager(business_id)) with check (is_manager(business_id));

create policy hours_read on public.working_hours for select using (
  exists (select 1 from employees e where e.id = employee_id
          and (is_member(e.business_id) or is_superadmin())));
create policy hours_manage on public.working_hours for all
  using (exists (select 1 from employees e where e.id = employee_id and is_manager(e.business_id)))
  with check (exists (select 1 from employees e where e.id = employee_id and is_manager(e.business_id)));

create policy time_off_member on public.time_off for select
  using (is_member(business_id) or is_superadmin());
create policy time_off_manage on public.time_off for all
  using (is_manager(business_id)) with check (is_manager(business_id));

-- datos privados del negocio: solo miembros (el cliente ve lo suyo, sin notas internas, vía servidor)
create policy customers_member on public.customers for all
  using (is_member(business_id)) with check (is_member(business_id));

create policy appts_member on public.appointments for select
  using (is_member(business_id) or is_superadmin());
-- Las citas se crean con create_appointment() y se modifican con change_appointment_status(),
-- reschedule_appointment() y las funciones customer_*(): todas validan reglas de negocio.
-- Un UPDATE directo permitiría, por ejemplo, confirmar sin anticipo verificado.
revoke insert, update, delete on public.appointments from anon, authenticated;

create policy history_member on public.appointment_status_history for select
  using (exists (select 1 from appointments a
                  where a.id = appointment_id and (is_member(a.business_id) or is_superadmin())));

create policy payments_member on public.payments for select
  using (is_member(business_id) or is_superadmin());
-- Los pagos se registran con record_payment() / verify_payment() (servidor): validan montos,
-- impiden auto-verificación arbitraria y dejan auditoría. Sin escritura directa desde el cliente.
revoke insert, update, delete on public.payments from anon, authenticated;

-- payment_events: solo servidor / superadmin
create policy payment_events_superadmin on public.payment_events for select
  using (is_superadmin());

create policy notif_member on public.notifications for select
  using (is_member(business_id) or is_superadmin());

create policy audit_manager on public.audit_logs for select
  using ((business_id is not null and is_manager(business_id)) or is_superadmin());

-- Perfiles para usuarios de auth que ya existían antes de esta migración (el trigger solo cubre altas nuevas).
insert into public.users (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', '')
  from auth.users u
on conflict (id) do nothing;

-- Funciones de trigger: no deben poder llamarse desde la API pública.
revoke all on function public.handle_new_user()          from public, anon, authenticated;
revoke all on function public.log_appointment_status()   from public, anon, authenticated;
revoke all on function public.validate_business_timezone() from public, anon, authenticated;

commit;
