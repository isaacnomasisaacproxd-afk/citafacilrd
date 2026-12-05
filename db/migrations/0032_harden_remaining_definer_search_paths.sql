-- Pin SECURITY DEFINER functions to trusted schemas only.
-- public has USAGE but no CREATE grants for anon/authenticated; pg_catalog is first.
-- Existing EXECUTE ACLs are intentionally preserved (service_role-only for these routines).
begin;

alter function public._apply_subscription_payment(uuid)
  set search_path = pg_catalog, public;
alter function public._enqueue_inapp(uuid, uuid, text, text, jsonb)
  set search_path = pg_catalog, public;
alter function public.create_appointment(uuid, uuid, uuid, timestamptz, text, text, text, text, uuid)
  set search_path = pg_catalog, public;
alter function public.expire_pending_appointments()
  set search_path = pg_catalog, public;
alter function public.handle_new_user()
  set search_path = pg_catalog, public;
alter function public.log_appointment_status()
  set search_path = pg_catalog, public;
alter function public.onboard_business(uuid, jsonb)
  set search_path = pg_catalog, public;
alter function public.register_gateway_subscription_payment(uuid, uuid, integer, text, numeric, text, text, text, jsonb)
  set search_path = pg_catalog, public;

commit;
