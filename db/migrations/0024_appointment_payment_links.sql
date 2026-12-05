-- Dedicated, revocable customer-facing payment links.
-- Credentials live in a non-exposed schema and are accessed only through service-role RPCs.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.appointment_payment_links (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  appointment_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  constraint appointment_payment_links_appointment_business_fkey
    foreign key (appointment_id, business_id)
    references public.appointments(id, business_id) on delete cascade,
  constraint appointment_payment_links_expiry_check check (expires_at > created_at),
  constraint appointment_payment_links_revocation_check check (revoked_at is null or revoked_at >= created_at)
);

create index if not exists appointment_payment_links_appointment_idx
  on private.appointment_payment_links (business_id, appointment_id, created_at desc);

alter table private.appointment_payment_links enable row level security;
revoke all on private.appointment_payment_links from public, anon, authenticated;
grant all on private.appointment_payment_links to service_role;

create or replace function public.create_appointment_payment_link(
  p_actor uuid,
  p_business uuid,
  p_appointment uuid,
  p_token_hash text,
  p_expires_at timestamptz
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_appointment public.appointments;
begin
  if p_actor is null or p_business is null or p_appointment is null
     or p_token_hash is null or p_expires_at is null
     or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_expires_at <= now()
     or p_expires_at > now() + interval '31 days' then
    raise exception 'payment_link_invalid';
  end if;

  if not exists (
    select 1 from public.business_members bm
    where bm.business_id = p_business
      and bm.user_id = p_actor
      and bm.role in ('owner', 'admin')
  ) then
    raise exception 'payment_link_forbidden';
  end if;

  select * into v_appointment
  from public.appointments a
  where a.id = p_appointment and a.business_id = p_business
  for update;

  if not found or v_appointment.status not in ('pending_payment', 'confirmed') then
    raise exception 'payment_link_appointment_invalid';
  end if;
  if v_appointment.status = 'pending_payment'
     and v_appointment.hold_expires_at is not null
     and v_appointment.hold_expires_at <= now() then
    raise exception 'payment_link_appointment_expired';
  end if;

  update private.appointment_payment_links
     set revoked_at = now()
   where appointment_id = p_appointment
     and business_id = p_business
     and revoked_at is null;

  insert into private.appointment_payment_links (
    business_id, appointment_id, token_hash, created_by, expires_at
  ) values (p_business, p_appointment, p_token_hash, p_actor, p_expires_at);
end;
$$;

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
  limit 1;
$$;

revoke all on function public.create_appointment_payment_link(uuid, uuid, uuid, text, timestamptz)
  from public, anon, authenticated;
revoke all on function public.get_appointment_payment_link(text)
  from public, anon, authenticated;
grant execute on function public.create_appointment_payment_link(uuid, uuid, uuid, text, timestamptz)
  to service_role;
grant execute on function public.get_appointment_payment_link(text)
  to service_role;

comment on schema private is 'Non-exposed application data; no direct client access.';
comment on table private.appointment_payment_links is
  'Private hash-only credentials for read-only customer payment instruction pages. Raw tokens are returned once and never stored.';

commit;
