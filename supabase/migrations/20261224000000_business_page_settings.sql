-- Personalización de la página pública (planes Pro y Premium).
create table if not exists public.business_page_settings (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  cover_style text not null default 'clasico' check (cover_style in ('clasico','aurora','claro')),
  accent text not null default '#F59E7B' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  announcement text check (char_length(announcement) <= 160),
  button_label text check (char_length(button_label) <= 30),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  updated_at timestamptz not null default now()
);
-- Solo el servidor accede: la app comprueba el rol y el plan antes de leer o escribir.
alter table public.business_page_settings enable row level security;
revoke all on public.business_page_settings from anon, authenticated;
grant select, insert, update on public.business_page_settings to service_role;

update public.subscription_plans
set features = coalesce(features, '{}'::jsonb) || '{"page_customization": true}'::jsonb
where code in ('pro', 'premium');
