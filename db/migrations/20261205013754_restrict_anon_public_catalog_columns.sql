-- Restrict the anonymous Data API to the public booking catalog.
-- Internal columns and writes remain unavailable to anon; authenticated/server access is unchanged.
revoke all privileges on table public.businesses from anon;
grant select (id, slug, name, category, description, address, phone, whatsapp, timezone, status, brand_color, tagline)
  on table public.businesses to anon;

revoke all privileges on table public.services from anon;
grant select (id, business_id, name, description, price, duration_minutes, active)
  on table public.services to anon;

revoke all privileges on table public.employees from anon;
grant select (id, business_id, name, active)
  on table public.employees to anon;

revoke all privileges on table public.employee_services from anon;
grant select (employee_id, service_id, business_id)
  on table public.employee_services to anon;

revoke all privileges on table public.subscription_plans from anon;
grant select (id, code, name, price_dop, price_usd, max_employees, max_appointments_month, features, active)
  on table public.subscription_plans to anon;

comment on table public.employees is
  'Public catalog reads are column-restricted for anon; internal user_id and timestamps are not exposed.';
comment on table public.businesses is
  'Public catalog reads are column-restricted for anon; moderation and storage metadata are not exposed.';
comment on table public.services is
  'Public catalog reads are column-restricted for anon; internal preparation/deposit settings are not exposed.';
