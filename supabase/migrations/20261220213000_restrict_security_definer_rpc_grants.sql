-- Restrict public RPC execution to the roles that the application actually uses.
-- These SECURITY DEFINER helpers validate auth.uid() internally and are used by
-- authenticated dashboard/RLS flows. Public availability lookup is intentionally
-- callable without a session for the public booking page.

revoke execute on function public.app_context() from public, anon, authenticated;
grant execute on function public.app_context() to authenticated, service_role;

revoke execute on function public.create_business(text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_business(text, text, text, text) to authenticated, service_role;

revoke execute on function public.get_public_available_slots(text, uuid, uuid, date) from public, anon, authenticated;
grant execute on function public.get_public_available_slots(text, uuid, uuid, date) to anon, authenticated, service_role;

revoke execute on function public.is_manager(uuid) from public, anon, authenticated;
grant execute on function public.is_manager(uuid) to authenticated, service_role;

revoke execute on function public.is_member(uuid) from public, anon, authenticated;
grant execute on function public.is_member(uuid) to authenticated, service_role;

revoke execute on function public.is_owner(uuid) from public, anon, authenticated;
grant execute on function public.is_owner(uuid) to authenticated, service_role;

revoke execute on function public.is_superadmin() from public, anon, authenticated;
grant execute on function public.is_superadmin() to authenticated, service_role;
