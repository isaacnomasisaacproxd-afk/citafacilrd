-- Keep server-only operational tables inaccessible to API client roles.
-- RLS already has no client policies on these tables; this removes the
-- unnecessary table-level grants as an additional defense-in-depth boundary.
-- service_role and trusted SECURITY DEFINER server functions retain access.

revoke all privileges on table
  public.app_errors,
  public.deletion_requests,
  public.platform_settings,
  public.subscription_payment_events
from public, anon, authenticated;

comment on table public.app_errors is
  'Errores técnicos internos; acceso exclusivo del servidor mediante service_role.';
comment on table public.deletion_requests is
  'Solicitudes de eliminación procesadas por el servidor; sin acceso directo desde roles API.';
comment on table public.platform_settings is
  'Configuración interna de plataforma; lectura y escritura solo desde funciones/servidor confiable.';
comment on table public.subscription_payment_events is
  'Eventos de webhook de pasarelas; acceso exclusivo del servidor mediante service_role.';
