-- Validate payment-link expiry and revocation against the database clock.
-- This also keeps server-rendered pages deterministic.
begin;

create or replace function public.get_appointment_payment_link(p_token_hash text)
returns table (
  appointment_id uuid,
  business_id uuid,
  expires_at timestamptz,
  revoked_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, private
as $$
  select l.appointment_id, l.business_id, l.expires_at, l.revoked_at
  from private.appointment_payment_links l
  where p_token_hash ~ '^[0-9a-f]{64}$'
    and l.token_hash = p_token_hash
    and l.revoked_at is null
    and l.expires_at > now()
  limit 1;
$$;

revoke all on function public.get_appointment_payment_link(text)
  from public, anon, authenticated;
grant execute on function public.get_appointment_payment_link(text)
  to service_role;

commit;
