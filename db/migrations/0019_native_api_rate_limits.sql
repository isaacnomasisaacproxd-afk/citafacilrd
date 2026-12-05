-- CitaFácil RD 0019: rate-limit native manager and onboarding API endpoints.
alter table public.api_rate_limits drop constraint api_rate_limits_scope_check;
alter table public.api_rate_limits add constraint api_rate_limits_scope_check
  check (scope in ('public_booking','native_reservation_read','native_reservation_write','payment_proof','native_manager','native_onboarding'));

create or replace function public.consume_api_rate_limit(
  p_scope text,
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_window timestamptz;
  v_count integer;
begin
  if p_scope not in ('public_booking','native_reservation_read','native_reservation_write','payment_proof','native_manager','native_onboarding')
     or p_key_hash !~ '^[0-9a-f]{64}$'
     or p_limit < 1 or p_limit > 500
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'rate_limit_argument_invalid';
  end if;
  v_window := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );
  insert into public.api_rate_limits (scope,key_hash,window_start,request_count,expires_at)
  values (p_scope,p_key_hash,v_window,1,v_window + make_interval(secs => p_window_seconds * 2))
  on conflict (scope,key_hash) do update
    set window_start = excluded.window_start,
        request_count = case when public.api_rate_limits.window_start = excluded.window_start
          then public.api_rate_limits.request_count + 1 else 1 end,
        expires_at = excluded.expires_at
  returning request_count into v_count;
  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_api_rate_limit(text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text,text,integer,integer) to service_role;
