-- Harden SECURITY DEFINER function name resolution without changing function bodies or grants.
-- Public has no CREATE privilege for anon/authenticated (verified against the live project).
-- Put pg_catalog first and pg_temp last so temporary objects cannot shadow trusted objects.
-- Public table references continue to resolve as before.
begin;

alter function public.app_context()
  set search_path = pg_catalog, public, pg_temp;
alter function public.business_plan(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.claim_notifications(integer)
  set search_path = pg_catalog, public, pg_temp;
alter function public.create_business(text, text, text, text)
  set search_path = pg_catalog, public, pg_temp;
alter function public.create_appointment(uuid, uuid, uuid, timestamptz, text, text, text, text, uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.expire_pending_appointments()
  set search_path = pg_catalog, public, pg_temp;
alter function public.handle_new_user()
  set search_path = pg_catalog, public, pg_temp;
alter function public.is_manager(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.is_member(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.is_owner(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.is_superadmin()
  set search_path = pg_catalog, public, pg_temp;
alter function public.log_appointment_status()
  set search_path = pg_catalog, public, pg_temp;
alter function public.onboard_business(uuid, jsonb)
  set search_path = pg_catalog, public, pg_temp;
alter function public.register_gateway_subscription_payment(uuid, uuid, integer, text, numeric, text, text, text, jsonb)
  set search_path = pg_catalog, public, pg_temp;
alter function public._apply_subscription_payment(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public._enqueue_inapp(uuid, uuid, text, text, jsonb)
  set search_path = pg_catalog, public, pg_temp;

commit;
