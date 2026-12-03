-- CitaFácil RD - Migración 0007 (Etapa 3): planes, límites, suscripciones, pagos de suscripción,
-- soporte, ajustes de la plataforma y registro de errores.
begin;

-- Principios: (1) precios y límites son datos que edita el superadministrador, no código; (2) el dinero de
-- las suscripciones vive en tablas SEPARADAS de los pagos de clientes a negocios; (3) NUNCA se borra nada por
-- impago: al vencer, solo se aplican los límites del plan Gratis a lo NUEVO; (4) todo cambio queda en auditoría.

-- ---------- Planes: los precios sin definir son NULL (no se inventan tarifas) ----------
alter table public.subscription_plans alter column price_dop drop not null;
update public.subscription_plans set price_dop = null where code in ('pro', 'premium') and price_dop = 0;
update public.subscription_plans set features = features || '{"page_customization": false}'::jsonb where code = 'free';
update public.subscription_plans set features = features || '{"page_customization": true}'::jsonb where code in ('pro', 'premium');

-- ---------- Ajustes de la plataforma (una sola fila; solo el servidor los lee) ----------
create table public.platform_settings (
  id                        boolean primary key default true check (id),
  bank_instructions         text,   -- dónde pagar la suscripción (cuenta de quien opera la plataforma)
  grace_days                int not null default 7 check (grace_days between 0 and 90),
  warn_days                 int not null default 7 check (warn_days between 1 and 60),
  require_business_approval boolean not null default true,
  support_contact           text,
  updated_at                timestamptz not null default now(),
  updated_by                uuid references public.users(id) on delete set null
);
insert into public.platform_settings (id) values (true) on conflict (id) do nothing;
alter table public.platform_settings enable row level security; -- sin políticas: solo servidor

-- ---------- Negocios: motivo de suspensión y personalización ----------
alter table public.businesses
  add column if not exists status_reason text,
  add column if not exists brand_color text check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists tagline text check (tagline is null or char_length(tagline) <= 140);
grant update (brand_color, tagline) on public.businesses to authenticated;

-- ---------- Pagos de suscripción (SEPARADOS de los pagos de citas) ----------
create table public.subscription_payments (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references public.businesses(id) on delete cascade,
  plan_id         uuid not null references public.subscription_plans(id),
  months          int not null check (months between 1 and 24),
  currency        text not null check (currency in ('DOP', 'USD')),
  amount          numeric(12,2) not null check (amount > 0),
  provider        text not null default 'manual' check (provider in ('manual', 'azul', 'cardnet', 'paypal')),
  method          text not null default 'bank_transfer',
  provider_ref    text,
  reference       text,
  status          text not null default 'pending' check (status in ('pending', 'verified', 'rejected', 'refunded')),
  reported_by     uuid references public.users(id) on delete set null,
  verified_by     uuid references public.users(id) on delete set null,
  verified_at     timestamptz,
  idempotency_key text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (business_id, idempotency_key),
  unique (provider, provider_ref),
  -- un pago manual solo es 'verified' si una persona lo verificó
  check (status <> 'verified' or provider <> 'manual' or (verified_by is not null and verified_at is not null))
);
create index on public.subscription_payments (business_id, created_at desc);
create index on public.subscription_payments (status, created_at);

-- Preparado para pasarelas (Etapa 4): notificaciones del proveedor, únicas por (proveedor, evento).
create table public.subscription_payment_events (
  id           uuid primary key default gen_random_uuid(),
  payment_id   uuid references public.subscription_payments(id) on delete set null,
  provider     text not null,
  event_id     text not null,
  payload      jsonb not null,
  signature_ok boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (provider, event_id)
);
alter table public.subscription_payment_events enable row level security;

-- ---------- Soporte ----------
create table public.support_requests (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id     uuid references public.users(id) on delete set null,
  subject     text not null check (char_length(subject) between 3 and 120),
  body        text not null check (char_length(body) between 5 and 2000),
  priority    boolean not null default false,
  status      text not null default 'open' check (status in ('open', 'answered', 'closed')),
  admin_reply text check (admin_reply is null or char_length(admin_reply) <= 2000),
  replied_at  timestamptz,
  replied_by  uuid references public.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.support_requests (status, priority desc, created_at);

-- ---------- Errores técnicos (sin datos personales: solo identificadores) ----------
create table public.app_errors (
  id         bigint generated always as identity primary key,
  source     text not null,
  message    text not null,
  context    jsonb,
  created_at timestamptz not null default now()
);
create index on public.app_errors (created_at desc);

alter table public.subscription_payments enable row level security;
alter table public.support_requests enable row level security;
alter table public.app_errors enable row level security;

create policy subpay_manager_read on public.subscription_payments for select
  using (is_manager(business_id) or is_superadmin());
create policy support_member_read on public.support_requests for select
  using (is_member(business_id) or is_superadmin());

do $$
declare t text;
begin
  foreach t in array array['subscription_payments', 'support_requests', 'platform_settings'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- =====================================================================
-- Plan efectivo de un negocio (se calcula al consultar; no depende de una tarea programada)
--   state: active | expiring (vence en <= warn_days) | grace (vencida, dentro de la gracia) | restricted
-- En 'restricted' se aplican los límites y funciones del plan Gratis a lo NUEVO. Nada se borra.
-- =====================================================================
create or replace function public.business_plan(p_business uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  s subscriptions; pl subscription_plans; fr subscription_plans; ps platform_settings; ef subscription_plans;
  v_state text := 'active'; v_end timestamptz; v_grace timestamptz; v_sub uuid;
begin
  select * into fr from subscription_plans where code = 'free';
  select * into ps from platform_settings where id;
  select * into s from subscriptions where business_id = p_business and status in ('active', 'past_due')
   order by created_at desc limit 1;
  if not found then
    pl := fr;
  else
    v_sub := s.id; v_end := s.current_period_end;
    select * into pl from subscription_plans where id = s.plan_id;
    if pl.code <> 'free' and v_end is not null then
      v_grace := v_end + make_interval(days => coalesce(ps.grace_days, 7));
      if now() <= v_end then
        if v_end - now() <= make_interval(days => coalesce(ps.warn_days, 7)) then v_state := 'expiring'; end if;
      elsif now() <= v_grace then v_state := 'grace';
      else v_state := 'restricted';
      end if;
    end if;
  end if;
  ef := case when v_state = 'restricted' then fr else pl end;
  return jsonb_build_object(
    'subscription_id', v_sub, 'plan_code', pl.code, 'plan_name', pl.name, 'state', v_state,
    'period_end', v_end, 'grace_until', v_grace, 'effective_code', ef.code,
    'max_employees', ef.max_employees, 'max_appointments_month', ef.max_appointments_month,
    'features', ef.features, 'price_dop', pl.price_dop, 'price_usd', pl.price_usd);
end $$;

-- ---------- Límite de empleados según el plan EFECTIVO ----------
-- El bloqueo de la fila del negocio serializa altas/activaciones concurrentes.
create or replace function public.enforce_employee_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_max int; v_count int;
begin
  if new.active is not true then return new; end if;
  -- Un empleado que ya estaba activo en este negocio no se vuelve a contar: tras un vencimiento o
  -- cambio de plan no se bloquean las ediciones de lo existente (el límite aplica a altas/activaciones NUEVAS).
  if tg_op = 'UPDATE' and old.active and old.business_id = new.business_id then return new; end if;
  perform 1 from businesses where id = new.business_id for update;
  v_max := nullif(business_plan(new.business_id)->>'max_employees', '')::int;
  if v_max is null then return new; end if;
  select count(*) into v_count from employees where business_id = new.business_id and active and id <> new.id;
  if v_count >= v_max then raise exception 'limite_empleados_plan'; end if;
  return new;
end $$;

-- ---------- Empleados: aplicar el límite automáticamente ----------
drop trigger if exists employees_plan_limit on public.employees;

create trigger employees_plan_limit
  before insert or update of active, business_id on public.employees
  for each row execute function public.enforce_employee_limit();

-- ---------- Citas: límite mensual y anticipos solo si el plan los incluye ----------
-- El bloqueo de la fila del negocio reduce el riesgo de exceder el límite en reservas concurrentes.
-- Sin la función de anticipos, la cita se confirma sin anticipo (no se cobra lo que el plan no permite).
create or replace function public.enforce_appointment_plan() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_plan jsonb; v_max int; v_count int; v_tz text;
begin
  perform 1 from businesses where id = new.business_id for update;
  v_plan := business_plan(new.business_id);
  v_max := nullif(v_plan->>'max_appointments_month', '')::int;
  if v_max is not null then
    select timezone into v_tz from businesses where id = new.business_id;
    select count(*) into v_count from appointments a
     where a.business_id = new.business_id
       and a.status in ('pending_payment', 'confirmed', 'completed', 'no_show')
       and date_trunc('month', a.starts_at at time zone v_tz) = date_trunc('month', new.starts_at at time zone v_tz);
    if v_count >= v_max then raise exception 'limite_citas_plan'; end if;
  end if;
  if not coalesce((v_plan->'features'->>'deposits')::boolean, false) then
    new.deposit_required := 0;
    if new.status = 'pending_payment' then new.status := 'confirmed'; new.hold_expires_at := null; end if;
  end if;
  return new;
end $$;

drop trigger if exists appointments_plan_limits on public.appointments;

create trigger appointments_plan_limits before insert on public.appointments
  for each row execute function public.enforce_appointment_plan();

-- ---------- Aprobación de negocios nuevos según los ajustes de la plataforma ----------
create or replace function public.apply_business_approval_default() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not coalesce((select require_business_approval from platform_settings where id), true) then
    new.status := 'active';
  end if;
  return new;
end $$;
drop trigger if exists businesses_approval on public.businesses;

create trigger businesses_approval before insert on public.businesses
  for each row execute function public.apply_business_approval_default();

-- ---------- Recordatorios solo si el plan los incluye ----------
create or replace function public._reschedule_reminders(p_appt uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a appointments; s business_settings; v_epoch bigint;
begin
  update notifications set status = 'skipped', error = 'cita_modificada'
   where appointment_id = p_appt and type in ('reminder_24h', 'reminder_2h') and status = 'queued';

  select * into a from appointments where id = p_appt;
  if not found or a.status <> 'confirmed' then return; end if;
  if not coalesce((business_plan(a.business_id)->'features'->>'reminders')::boolean, false) then return; end if;
  select * into s from business_settings where business_id = a.business_id;
  v_epoch := extract(epoch from a.starts_at)::bigint;

  if s.reminder_24h and a.starts_at - interval '24 hours' > now() then
    perform _enqueue_customer_email(a.id, 'reminder_24h', 'reminder_24h:' || a.id || ':' || v_epoch, a.starts_at - interval '24 hours');
  end if;
  if s.reminder_2h and a.starts_at - interval '2 hours' > now() then
    perform _enqueue_customer_email(a.id, 'reminder_2h', 'reminder_2h:' || a.id || ':' || v_epoch, a.starts_at - interval '2 hours');
  end if;
end $$;

-- =====================================================================
-- Operaciones del superadministrador y de los negocios (solo servidor)
-- =====================================================================
create or replace function public._assert_superadmin(p_actor uuid) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_actor is null or not exists (select 1 from users where id = p_actor and platform_role = 'superadmin') then
    raise exception 'sin_permiso';
  end if;
end $$;

create or replace function public.admin_set_business_status(p_actor uuid, p_business uuid, p_status business_status, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old business_status;
begin
  perform _assert_superadmin(p_actor);
  select status into v_old from businesses where id = p_business for update;
  if not found then raise exception 'negocio_no_existe'; end if;
  if p_status = 'suspended' and nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'motivo_requerido'; end if;
  update businesses set status = p_status, status_reason = case when p_status = 'active' then null else left(p_reason, 300) end
   where id = p_business;
  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (p_business, p_actor, 'business_status', 'business', p_business::text,
          jsonb_build_object('from', v_old, 'to', p_status, 'reason', left(p_reason, 300)));
  perform _enqueue_inapp(p_business, null, 'account_status',
    'inapp_status:' || p_business || ':' || p_status || ':' || extract(epoch from now())::bigint,
    jsonb_build_object('status', p_status, 'reason', left(p_reason, 300)));
end $$;

create or replace function public.admin_save_plan(
  p_actor uuid, p_plan uuid, p_name text, p_price_dop numeric, p_price_usd numeric,
  p_max_employees int, p_max_appointments int, p_features jsonb, p_active boolean
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare pl subscription_plans;
begin
  perform _assert_superadmin(p_actor);
  select * into pl from subscription_plans where id = p_plan for update;
  if not found then raise exception 'plan_no_existe'; end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'nombre_requerido'; end if;
  if p_active is null then raise exception 'valor_invalido'; end if;
  if p_price_dop < 0 or p_price_usd < 0 or p_max_employees <= 0 or p_max_appointments <= 0 then raise exception 'valor_invalido'; end if;
  if jsonb_typeof(coalesce(p_features, '{}'::jsonb)) <> 'object' then raise exception 'valor_invalido'; end if;
  if pl.code = 'free' and not p_active then raise exception 'plan_gratis_no_se_desactiva'; end if;
  update subscription_plans
     set name = btrim(p_name), price_dop = case when pl.code = 'free' then 0 else p_price_dop end,
         price_usd = case when pl.code = 'free' then null else p_price_usd end,
         max_employees = p_max_employees, max_appointments_month = p_max_appointments,
         features = coalesce(p_features, '{}'::jsonb), active = p_active
   where id = p_plan;
  insert into audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, 'plan_saved', 'plan', p_plan::text,
          jsonb_build_object('code', pl.code, 'price_dop', p_price_dop, 'price_usd', p_price_usd,
                             'max_employees', p_max_employees, 'max_appointments', p_max_appointments, 'active', p_active));
end $$;

create or replace function public.admin_assign_plan(p_actor uuid, p_business uuid, p_plan uuid, p_period_end timestamptz default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare pl subscription_plans;
begin
  perform _assert_superadmin(p_actor);
  select * into pl from subscription_plans where id = p_plan;
  if not found then raise exception 'plan_no_existe'; end if;
  if not exists (select 1 from businesses where id = p_business) then raise exception 'negocio_no_existe'; end if;
  if pl.code <> 'free' and (p_period_end is null or p_period_end <= now()) then raise exception 'fecha_invalida'; end if;
  update subscriptions set status = 'cancelled' where business_id = p_business and status in ('active', 'past_due');
  insert into subscriptions (business_id, plan_id, status, current_period_start, current_period_end)
  values (p_business, p_plan, 'active', now(), case when pl.code = 'free' then null else p_period_end end);
  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (p_business, p_actor, 'plan_assigned', 'subscription', p_business::text,
          jsonb_build_object('plan', pl.code, 'period_end', p_period_end));
end $$;

-- Extiende o cambia la suscripción al verificarse un pago.
create or replace function public._apply_subscription_payment(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare p subscription_payments; s subscriptions; v_new_end timestamptz; v_found boolean;
begin
  select * into p from subscription_payments where id = p_id for update;
  if not found or p.status <> 'verified' then return; end if;
  select * into s from subscriptions where business_id = p.business_id and status in ('active', 'past_due')
   order by created_at desc limit 1 for update;
  v_found := found;
  if v_found and s.plan_id = p.plan_id then
    v_new_end := greatest(now(), coalesce(s.current_period_end, now())) + make_interval(months => p.months);
    update subscriptions set current_period_end = v_new_end, status = 'active' where id = s.id;
  else
    if v_found then update subscriptions set status = 'cancelled' where id = s.id; end if;
    v_new_end := now() + make_interval(months => p.months);
    insert into subscriptions (business_id, plan_id, status, current_period_start, current_period_end)
    values (p.business_id, p.plan_id, 'active', now(), v_new_end);
  end if;
  perform _enqueue_inapp(p.business_id, null, 'subscription_updated', 'inapp_sub:' || p.id,
    jsonb_build_object('months', p.months, 'period_end', v_new_end));
end $$;

create or replace function public.report_subscription_payment(
  p_actor uuid, p_business uuid, p_plan uuid, p_months int, p_currency text, p_reference text, p_key text
) returns public.subscription_payments language plpgsql security definer set search_path = public, pg_temp as $$
declare pl subscription_plans; v_price numeric; v_p subscription_payments;
begin
  perform assert_member(p_business, p_actor, true);
  if nullif(btrim(coalesce(p_key, '')), '') is null then raise exception 'clave_idempotencia_requerida'; end if;
  if p_months not in (1, 3, 6, 12) then raise exception 'valor_invalido'; end if;
  if p_currency not in ('DOP', 'USD') then raise exception 'valor_invalido'; end if;
  select * into pl from subscription_plans where id = p_plan and active and code <> 'free';
  if not found then raise exception 'plan_no_existe'; end if;
  v_price := case p_currency when 'DOP' then pl.price_dop else pl.price_usd end;
  if v_price is null or v_price <= 0 then raise exception 'precio_no_definido'; end if;
  if (select count(*) from subscription_payments where business_id = p_business and status = 'pending') >= 3 then
    raise exception 'demasiados_pagos_pendientes';
  end if;
  begin
    insert into subscription_payments (business_id, plan_id, months, currency, amount, reference, reported_by, idempotency_key)
    values (p_business, p_plan, p_months, p_currency, round(v_price * p_months, 2), nullif(left(btrim(coalesce(p_reference, '')), 100), ''), p_actor, p_key)
    returning * into v_p;
  exception when unique_violation then
    select * into v_p from subscription_payments where business_id = p_business and idempotency_key = p_key;
    return v_p;
  end;
  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (p_business, p_actor, 'subscription_payment_reported', 'subscription_payment', v_p.id::text,
          jsonb_build_object('plan', pl.code, 'months', p_months, 'amount', v_p.amount, 'currency', p_currency));
  return v_p;
end $$;

create or replace function public.admin_register_subscription_payment(
  p_actor uuid, p_business uuid, p_plan uuid, p_months int, p_currency text, p_amount numeric,
  p_reference text, p_verified boolean, p_key text
) returns public.subscription_payments language plpgsql security definer set search_path = public, pg_temp as $$
declare v_p subscription_payments;
begin
  perform _assert_superadmin(p_actor);
  if nullif(btrim(coalesce(p_key, '')), '') is null then raise exception 'clave_idempotencia_requerida'; end if;
  if p_months < 1 or p_months > 24 or p_amount is null or p_amount <= 0 or p_currency not in ('DOP', 'USD') then raise exception 'valor_invalido'; end if;
  if not exists (select 1 from subscription_plans where id = p_plan and code <> 'free') then raise exception 'plan_no_existe'; end if;
  if not exists (select 1 from businesses where id = p_business) then raise exception 'negocio_no_existe'; end if;
  begin
    insert into subscription_payments (business_id, plan_id, months, currency, amount, reference, reported_by, idempotency_key,
                                       status, verified_by, verified_at)
    values (p_business, p_plan, p_months, p_currency, p_amount, nullif(left(btrim(coalesce(p_reference, '')), 100), ''), p_actor, p_key,
            case when p_verified then 'verified' else 'pending' end,
            case when p_verified then p_actor end, case when p_verified then now() end)
    returning * into v_p;
  exception when unique_violation then
    select * into v_p from subscription_payments where business_id = p_business and idempotency_key = p_key;
    return v_p;
  end;
  if p_verified then perform _apply_subscription_payment(v_p.id); end if;
  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (p_business, p_actor, 'subscription_payment_registered', 'subscription_payment', v_p.id::text,
          jsonb_build_object('amount', p_amount, 'currency', p_currency, 'verified', p_verified));
  return v_p;
end $$;

create or replace function public.admin_verify_subscription_payment(p_actor uuid, p_payment uuid, p_approve boolean)
returns public.subscription_payments language plpgsql security definer set search_path = public, pg_temp as $$
declare v_p subscription_payments;
begin
  perform _assert_superadmin(p_actor);
  select * into v_p from subscription_payments where id = p_payment for update;
  if not found then raise exception 'pago_no_existe'; end if;
  if v_p.status <> 'pending' then raise exception 'pago_ya_procesado'; end if;
  update subscription_payments
     set status = case when p_approve then 'verified' else 'rejected' end, verified_by = p_actor, verified_at = now()
   where id = p_payment returning * into v_p;
  if p_approve then perform _apply_subscription_payment(v_p.id); end if;
  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (v_p.business_id, p_actor, case when p_approve then 'subscription_payment_verified' else 'subscription_payment_rejected' end,
          'subscription_payment', v_p.id::text, jsonb_build_object('amount', v_p.amount, 'currency', v_p.currency));
  return v_p;
end $$;

create or replace function public.switch_to_free_plan(p_actor uuid, p_business uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_free uuid;
begin
  perform assert_member(p_business, p_actor, true);
  select id into v_free from subscription_plans where code = 'free';
  update subscriptions set status = 'cancelled' where business_id = p_business and status in ('active', 'past_due');
  insert into subscriptions (business_id, plan_id, status, current_period_start) values (p_business, v_free, 'active', now());
  insert into audit_logs (business_id, actor_id, action, entity, entity_id)
  values (p_business, p_actor, 'switch_to_free', 'subscription', p_business::text);
end $$;

create or replace function public.create_support_request(p_actor uuid, p_business uuid, p_subject text, p_body text)
returns public.support_requests language plpgsql security definer set search_path = public, pg_temp as $$
declare v_r support_requests; v_prio boolean;
begin
  perform assert_member(p_business, p_actor, false);
  if (select count(*) from support_requests where business_id = p_business and status <> 'closed') >= 5 then
    raise exception 'demasiadas_solicitudes';
  end if;
  v_prio := coalesce((business_plan(p_business)->'features'->>'priority_support')::boolean, false);
  insert into support_requests (business_id, user_id, subject, body, priority)
  values (p_business, p_actor, btrim(p_subject), btrim(p_body), v_prio) returning * into v_r;
  return v_r;
end $$;

create or replace function public.admin_reply_support(p_actor uuid, p_request uuid, p_reply text, p_status text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r support_requests;
begin
  perform _assert_superadmin(p_actor);
  if p_status not in ('open', 'answered', 'closed') then raise exception 'valor_invalido'; end if;
  select * into r from support_requests where id = p_request for update;
  if not found then raise exception 'solicitud_no_existe'; end if;
  update support_requests
     set admin_reply = coalesce(nullif(btrim(coalesce(p_reply, '')), ''), admin_reply), status = p_status,
         replied_at = case when nullif(btrim(coalesce(p_reply, '')), '') is not null then now() else replied_at end,
         replied_by = p_actor
   where id = p_request;
  if nullif(btrim(coalesce(p_reply, '')), '') is not null then
    perform _enqueue_inapp(r.business_id, null, 'support_reply', 'inapp_support:' || r.id || ':' || extract(epoch from now())::bigint,
                           jsonb_build_object('subject', r.subject));
  end if;
  insert into audit_logs (business_id, actor_id, action, entity, entity_id, details)
  values (r.business_id, p_actor, 'support_reply', 'support_request', r.id::text, jsonb_build_object('status', p_status));
end $$;

create or replace function public.save_platform_settings(
  p_actor uuid, p_bank text, p_grace int, p_warn int, p_require_approval boolean, p_support_contact text
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform _assert_superadmin(p_actor);
  if p_grace not between 0 and 90 or p_warn not between 1 and 60 then raise exception 'valor_invalido'; end if;
  update platform_settings
     set bank_instructions = nullif(left(btrim(coalesce(p_bank, '')), 800), ''), grace_days = p_grace, warn_days = p_warn,
         require_business_approval = p_require_approval, support_contact = nullif(left(btrim(coalesce(p_support_contact, '')), 200), ''),
         updated_by = p_actor
   where id;
  insert into audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, 'platform_settings', 'platform', 'settings',
          jsonb_build_object('grace_days', p_grace, 'warn_days', p_warn, 'require_approval', p_require_approval));
end $$;

-- ---------- Avisos de vencimiento al propietario (se llama desde el procesador de correos) ----------
create or replace function public.enqueue_subscription_notices() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; o record; v_plan jsonb; v_type text; v_n int := 0; v_id uuid;
begin
  for r in
    select s.id as sub_id, s.business_id, s.current_period_end
      from subscriptions s join subscription_plans p on p.id = s.plan_id
     where s.status in ('active', 'past_due') and p.code <> 'free' and s.current_period_end is not null
  loop
    v_plan := business_plan(r.business_id);
    v_type := case v_plan->>'state' when 'expiring' then 'subscription_expiring' when 'grace' then 'subscription_grace'
                                    when 'restricted' then 'subscription_restricted' else null end;
    continue when v_type is null;
    for o in
      select u.id, u.email, u.full_name, b.name as bname
        from business_members m join users u on u.id = m.user_id join businesses b on b.id = m.business_id
       where m.business_id = r.business_id and m.role = 'owner' and u.email is not null
    loop
      v_id := null;
      insert into notifications (business_id, channel, type, status, dedupe_key, recipient, payload)
      values (r.business_id, 'email', v_type, 'queued',
              v_type || ':' || r.sub_id || ':' || extract(epoch from r.current_period_end)::bigint || ':' || o.id,
              o.email,
              jsonb_build_object('customer_name', o.full_name, 'business_name', o.bname, 'plan_name', v_plan->>'plan_name',
                                 'period_end', v_plan->>'period_end', 'grace_until', v_plan->>'grace_until',
                                 'timezone', 'America/Santo_Domingo', 'hour12', true))
      on conflict (dedupe_key) do nothing returning id into v_id;
      if v_id is not null then v_n := v_n + 1; end if;
    end loop;
  end loop;
  return v_n;
end $$;

-- ---------- Permisos: todo es SOLO del servidor ----------
revoke all on function
  public.business_plan(uuid), public.enforce_appointment_plan(), public.apply_business_approval_default(),
  public.enforce_employee_limit(),
  public._assert_superadmin(uuid), public._apply_subscription_payment(uuid), public.enqueue_subscription_notices(),
  public.admin_set_business_status(uuid, uuid, business_status, text),
  public.admin_save_plan(uuid, uuid, text, numeric, numeric, int, int, jsonb, boolean),
  public.admin_assign_plan(uuid, uuid, uuid, timestamptz),
  public.report_subscription_payment(uuid, uuid, uuid, int, text, text, text),
  public.admin_register_subscription_payment(uuid, uuid, uuid, int, text, numeric, text, boolean, text),
  public.admin_verify_subscription_payment(uuid, uuid, boolean),
  public.switch_to_free_plan(uuid, uuid),
  public.create_support_request(uuid, uuid, text, text),
  public.admin_reply_support(uuid, uuid, text, text),
  public.save_platform_settings(uuid, text, int, int, boolean, text)
from public, anon, authenticated;

grant execute on function
  public.business_plan(uuid), public.enqueue_subscription_notices(),
  public.admin_set_business_status(uuid, uuid, business_status, text),
  public.admin_save_plan(uuid, uuid, text, numeric, numeric, int, int, jsonb, boolean),
  public.admin_assign_plan(uuid, uuid, uuid, timestamptz),
  public.report_subscription_payment(uuid, uuid, uuid, int, text, text, text),
  public.admin_register_subscription_payment(uuid, uuid, uuid, int, text, numeric, text, boolean, text),
  public.admin_verify_subscription_payment(uuid, uuid, boolean),
  public.switch_to_free_plan(uuid, uuid),
  public.create_support_request(uuid, uuid, text, text),
  public.admin_reply_support(uuid, uuid, text, text),
  public.save_platform_settings(uuid, text, int, int, boolean, text)
to service_role;

commit;
