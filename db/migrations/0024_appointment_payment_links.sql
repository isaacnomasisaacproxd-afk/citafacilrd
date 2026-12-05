-- Dedicated, revocable customer-facing payment links.
-- Raw tokens are never stored; only SHA-256 hashes are persisted.
begin;

create table if not exists public.appointment_payment_links (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  constraint appointment_payment_links_expiry_check check (expires_at > created_at),
  constraint appointment_payment_links_revocation_check check (revoked_at is null or revoked_at >= created_at)
);

create index if not exists appointment_payment_links_appointment_idx
  on public.appointment_payment_links (business_id, appointment_id, created_at desc);

alter table public.appointment_payment_links enable row level security;
revoke all on public.appointment_payment_links from public, anon, authenticated;
grant all on public.appointment_payment_links to service_role;

comment on table public.appointment_payment_links is
  'Private hash-only credentials for read-only customer payment instruction pages. Raw tokens are returned once and never stored.';
comment on column public.appointment_payment_links.token_hash is
  'SHA-256 hash of a random 256-bit token. Never store the raw URL token.';

commit;
