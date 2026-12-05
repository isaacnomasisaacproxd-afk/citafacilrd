-- Enforce the free plan's employee and monthly appointment quotas at the database boundary.
-- Paid plan limits are read from business_plan(); no subscription or payment flow is changed.

begin;

create or replace function public.enforce_employee_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_plan jsonb;
  v_max integer;
  v_count integer;
begin
  if not new.active then
    return new;
  end if;

  -- Serialize employee activation/creation per business to prevent concurrent inserts
  -- from both observing the same remaining slot.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('plan-employees:' || new.business_id::text, 0)
  );

  v_plan := public.business_plan(new.business_id);
  v_max := nullif(v_plan ->> 'max_employees', '')::integer;

  if v_max is null then
    return new;
  end if;

  select count(*)::integer
    into v_count
    from public.employees e
   where e.business_id = new.business_id
     and e.active
     and e.id is distinct from new.id;

  if v_count >= v_max then
    raise exception using
      errcode = 'P0001',
      message = 'limite_empleados_plan';
  end if;

  return new;
end;
$function$;

drop trigger if exists enforce_employee_plan_limit on public.employees;
create trigger enforce_employee_plan_limit
before insert or update of business_id, active
on public.employees
for each row
execute function public.enforce_employee_plan_limit();

create or replace function public.enforce_monthly_appointment_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_plan jsonb;
  v_max integer;
  v_timezone text;
  v_month_start timestamp without time zone;
  v_month_end timestamp without time zone;
  v_count integer;
begin
  if new.status in (
    'cancelled'::public.appointment_status,
    'expired'::public.appointment_status
  ) then
    return new;
  end if;

  select b.timezone
    into v_timezone
    from public.businesses b
   where b.id = new.business_id;

  if v_timezone is null then
    raise exception using errcode = 'P0001', message = 'negocio_no_disponible';
  end if;

  v_month_start := pg_catalog.date_trunc(
    'month',
    new.starts_at at time zone v_timezone
  );
  v_month_end := v_month_start + interval '1 month';

  -- Serialize bookings for the same business and local calendar month.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'free-plan-appointments:' || new.business_id::text || ':' ||
      pg_catalog.to_char(v_month_start, 'YYYY-MM'),
      0
    )
  );

  v_plan := public.business_plan(new.business_id);
  v_max := nullif(v_plan ->> 'max_appointments_month', '')::integer;

  if v_max is null then
    return new;
  end if;

  select count(*)::integer
    into v_count
    from public.appointments a
   where a.business_id = new.business_id
     and a.starts_at >= (v_month_start at time zone v_timezone)
     and a.starts_at < (v_month_end at time zone v_timezone)
     and a.status not in (
       'cancelled'::public.appointment_status,
       'expired'::public.appointment_status
     )
     and (tg_op <> 'UPDATE' or a.id <> new.id);

  if v_count >= v_max then
    raise exception using
      errcode = 'P0001',
      message = 'limite_citas_plan';
  end if;

  return new;
end;
$function$;

drop trigger if exists enforce_monthly_appointment_plan_limit on public.appointments;
create trigger enforce_monthly_appointment_plan_limit
before insert or update of business_id, starts_at, status
on public.appointments
for each row
execute function public.enforce_monthly_appointment_plan_limit();

revoke all on function public.enforce_employee_plan_limit() from public, anon, authenticated, service_role;
revoke all on function public.enforce_monthly_appointment_plan_limit() from public, anon, authenticated, service_role;

commit;
