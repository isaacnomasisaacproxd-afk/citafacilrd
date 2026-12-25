-- Relaciona cada número de WhatsApp Cloud API con un negocio.
create table if not exists public.business_whatsapp (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  phone_number_id text not null unique,
  auto_reply boolean not null default true
);
-- Mensajes ya atendidos: evita respuestas repetidas y limita abusos. No guarda el texto ni el teléfono.
create table if not exists public.whatsapp_messages (
  message_id text primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  sender_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_messages_sender on public.whatsapp_messages (business_id, sender_hash, created_at);
alter table public.business_whatsapp enable row level security;
alter table public.whatsapp_messages enable row level security;
revoke all on public.business_whatsapp, public.whatsapp_messages from anon, authenticated;
grant select on public.business_whatsapp to service_role;
grant select, insert on public.whatsapp_messages to service_role;
grant select (maps_url) on public.businesses to anon;
