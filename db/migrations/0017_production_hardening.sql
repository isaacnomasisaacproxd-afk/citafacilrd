-- CitaFácil RD - 0017: rate limiting distribuido y protección del último propietario.
-- Aplicar después de 0016. No modifica reservas, pagos ni suscripciones existentes.

create table if not exists public.api_rate_limits (
  scope text not null check (scope in (
    'public_booking',
    'native_reservation_read',
    'native_reservation_write',
    'payment_proof'
  )),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  expires_at timestamptz not null,
  primary key (scope, key_hash)
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from public, anon, authenticated;
grant all on table public.api_rate_limits to service_role;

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
  if p_scope not in ('public_booking', 'native_reservation_read', 'native_reservation_write', 'payment_proof')
     or p_key_hash !~ '^[0-9a-f]{64}$'
     or p_limit < 1 or p_limit > 500
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'rate_limit_argument_invalid';
  end if;

  v_window := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );

  insert into public.api_rate_limits (scope, key_hash, window_start, request_count, expires_at)
  values (p_scope, p_key_hash, v_window, 1, v_window + make_interval(secs => p_window_seconds * 2))
  on conflict (scope, key_hash) do update
    set window_start = excluded.window_start,
        request_count = case
          when public.api_rate_limits.window_start = excluded.window_start
            then public.api_rate_limits.request_count + 1
          else 1
        end,
        expires_at = excluded.expires_at
  returning request_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, text, integer, integer) to service_role;

-- Impide que una operación concurrente o un administrador elimine/degrade
-- al último propietario de un negocio. Debe transferirse primero la propiedad.
create or replace function public.prevent_last_business_owner_removal()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_remaining integer;
begin
  if tg_op = 'UPDATE' then
    if old.role <> 'owner'
       or (new.role = 'owner' and new.business_id = old.business_id) then
      return new;
    end if;
  elsif tg_op = 'DELETE' then
    if old.role <> 'owner' then
      return old;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('business-owner:' || old.business_id::text, 0));

  select count(*) into v_remaining
    from public.business_members
   where business_id = old.business_id
     and role = 'owner'
     and user_id <> old.user_id;

  if v_remaining = 0 then
    raise exception 'last_business_owner_required'
      using errcode = '23514',
            hint = 'Transfiere la propiedad a otro miembro antes de eliminar o degradar al último propietario.';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.prevent_last_business_owner_removal() from public, anon, authenticated;

drop trigger if exists prevent_last_business_owner_delete on public.business_members;
drop trigger if exists prevent_last_business_owner_update on public.business_members;
create trigger prevent_last_business_owner_delete
before delete on public.business_members
for each row execute function public.prevent_last_business_owner_removal();
create trigger prevent_last_business_owner_update
before update of role, business_id on public.business_members
for each row execute function public.prevent_last_business_owner_removal();

comment on table public.api_rate_limits is
  'Contadores de rate limit con claves HMAC; solo service_role puede leer o escribir.';
