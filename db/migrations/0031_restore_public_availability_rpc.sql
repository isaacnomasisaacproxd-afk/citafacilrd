-- Restore the public availability RPC used by the booking page in Sandbox.
-- The function exposes only available start times and keeps an empty search_path.
begin;

create or replace function public.get_public_available_slots(
  p_business_slug text,
  p_service_id uuid,
  p_employee_id uuid,
  p_local_date date
) returns table(slot_start timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_business_id uuid;
  v_timezone text;
  v_duration integer;
  v_prep integer;
  v_buffer integer;
  v_interval integer;
  v_notice integer;
  v_max_days integer;
  v_block_minutes integer;
  v_weekday integer;
begin
  if p_business_slug is null or length(p_business_slug) > 80 or p_local_date is null then
    return;
  end if;

  select b.id, b.timezone, s.duration_minutes, s.prep_minutes,
         coalesce(bs.buffer_minutes, 0), greatest(coalesce(bs.slot_interval_minutes, 15), 5),
         coalesce(bs.min_notice_minutes, 60), coalesce(bs.max_days_ahead, 60)
    into v_business_id, v_timezone, v_duration, v_prep, v_buffer, v_interval, v_notice, v_max_days
    from public.businesses b
    join public.services s on s.business_id = b.id and s.id = p_service_id and s.active
    join public.employees e on e.business_id = b.id and e.id = p_employee_id and e.active
    join public.employee_services es on es.business_id = b.id and es.employee_id = e.id and es.service_id = s.id
    left join public.business_settings bs on bs.business_id = b.id
   where b.slug = p_business_slug and b.status = 'active';

  if v_business_id is null then return; end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone) then
    return;
  end if;

  if p_local_date < (now() at time zone v_timezone)::date
     or p_local_date > (now() at time zone v_timezone)::date + v_max_days then
    return;
  end if;

  v_weekday := extract(dow from p_local_date)::integer;
  v_block_minutes := v_duration + v_prep + v_buffer;

  return query
  select candidate.slot_start
    from public.working_hours wh
    cross join lateral pg_catalog.generate_series(
      (p_local_date + wh.start_time) at time zone v_timezone,
      ((p_local_date + wh.end_time) at time zone v_timezone)
        - pg_catalog.make_interval(mins => v_block_minutes),
      pg_catalog.make_interval(mins => v_interval)
    ) as candidate(slot_start)
   where wh.employee_id = p_employee_id
     and wh.weekday = v_weekday
     and wh.end_time > wh.start_time
     and candidate.slot_start >= now() + pg_catalog.make_interval(mins => v_notice)
     and not exists (
       select 1
         from public.time_off t
        where t.business_id = v_business_id
          and (t.employee_id is null or t.employee_id = p_employee_id)
          and tstzrange(t.starts_at, t.ends_at, '[)')
              && tstzrange(candidate.slot_start, candidate.slot_start + pg_catalog.make_interval(mins => v_block_minutes), '[)')
     )
     and not exists (
       select 1
         from public.appointments a
        where a.business_id = v_business_id
          and a.employee_id = p_employee_id
          and (a.status = 'confirmed'::public.appointment_status
            or (a.status = 'pending_payment'::public.appointment_status and a.hold_expires_at > now()))
          and tstzrange(a.starts_at, a.ends_at, '[)')
              && tstzrange(candidate.slot_start, candidate.slot_start + pg_catalog.make_interval(mins => v_block_minutes), '[)')
     )
   order by candidate.slot_start;
end;
$function$;

revoke all on function public.get_public_available_slots(text, uuid, uuid, date) from public, anon, authenticated, service_role;
grant execute on function public.get_public_available_slots(text, uuid, uuid, date) to anon, authenticated, service_role;

commit;