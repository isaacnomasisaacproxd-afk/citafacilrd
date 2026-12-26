-- Logo, portada y galería de cada negocio.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-media', 'business-media', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create table if not exists public.business_media (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind text not null check (kind in ('logo','cover','gallery')),
  path text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists business_media_business on public.business_media (business_id, kind);
-- Solo el servidor accede a la tabla: la app comprueba el rol antes de escribir.
alter table public.business_media enable row level security;
revoke all on public.business_media from anon, authenticated;
grant select, insert, delete on public.business_media to service_role;
