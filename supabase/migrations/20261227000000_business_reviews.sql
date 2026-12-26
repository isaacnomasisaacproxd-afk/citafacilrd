-- Reseñas verificadas: una por cita completada.
create table if not exists public.business_reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 40),
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  reply text check (char_length(reply) <= 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists business_reviews_business on public.business_reviews (business_id, created_at desc);
-- Solo el servidor accede: verifica la cita antes de guardar y el rol antes de responder.
alter table public.business_reviews enable row level security;
revoke all on public.business_reviews from anon, authenticated;
grant select, insert, update on public.business_reviews to service_role;
