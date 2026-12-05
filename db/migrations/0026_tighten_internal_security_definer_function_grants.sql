-- Restrict internal SECURITY DEFINER helpers to the roles that need them.
-- Membership helpers remain available to authenticated users for RLS policies.
begin;

revoke execute on function public.is_manager(uuid) from public, anon;
revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.is_superadmin() from public, anon;

-- These functions are invoked by database triggers, not through the Data API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_appointment_status() from public, anon, authenticated;

commit;