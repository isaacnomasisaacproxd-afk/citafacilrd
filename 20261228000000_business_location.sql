-- Ciudad y sector de cada negocio, para filtrar el directorio.
create table if not exists public.business_location (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  city text not null check (char_length(city) between 2 and 40),
  sector text check (char_length(sector) <= 40)
);
alter table public.business_location enable row level security;
revoke all on public.business_location from anon, authenticated;
grant select, insert, update on public.business_location to service_role;
