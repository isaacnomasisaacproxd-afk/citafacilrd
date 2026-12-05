-- CitaFácil RD 0018: protect tenant ownership and account-link columns.
-- Business managers can edit business data, but cannot move rows between tenants
-- or reassign an account identity by direct Data API UPDATE.
revoke update (business_id, user_id) on table public.business_members from authenticated;
revoke update (business_id, user_id) on table public.employees from authenticated;
revoke update (business_id, user_id) on table public.customers from authenticated;
revoke update (business_id, employee_id, service_id) on table public.employee_services from authenticated;
revoke update (business_id) on table public.services from authenticated;
revoke update (business_id) on table public.business_settings from authenticated;
revoke update (employee_id) on table public.working_hours from authenticated;
revoke update (business_id, employee_id) on table public.time_off from authenticated;

comment on column public.business_members.user_id is
  'Identity binding is immutable through the client Data API; membership changes use privileged server workflows.';
comment on column public.employees.user_id is
  'Identity binding is immutable through the client Data API; employee ownership changes require a privileged workflow.';
