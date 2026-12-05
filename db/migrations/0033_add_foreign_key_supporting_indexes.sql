-- Supporting indexes for foreign keys in the Sandbox schema.
-- These indexes reduce parent-row delete/update checks and join costs.
begin;
create index if not exists appointment_status_history_changed_by_idx on public.appointment_status_history (changed_by);
create index if not exists appointments_created_by_idx on public.appointments (created_by);
create index if not exists appointments_customer_business_idx on public.appointments (customer_id, business_id);
create index if not exists appointments_employee_business_idx on public.appointments (employee_id, business_id);
-- appointments_service_id_business_id is already supported by the existing unique index on service_id/business_id? Add source-side index:
create index if not exists appointments_service_business_idx on public.appointments (service_id, business_id);
create index if not exists audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index if not exists customers_user_id_idx on public.customers (user_id);
create index if not exists employee_services_employee_business_idx on public.employee_services (employee_id, business_id);
create index if not exists employee_services_service_business_idx on public.employee_services (service_id, business_id);
create index if not exists employees_user_id_idx on public.employees (user_id);
create index if not exists notifications_appointment_id_idx on public.notifications (appointment_id);
create index if not exists payment_events_payment_id_idx on public.payment_events (payment_id);
create index if not exists payments_appointment_business_idx on public.payments (appointment_id, business_id);
create index if not exists payments_verified_by_idx on public.payments (verified_by);
create index if not exists platform_settings_updated_by_idx on public.platform_settings (updated_by);
create index if not exists subscription_payment_events_payment_id_idx on public.subscription_payment_events (payment_id);
create index if not exists subscription_payments_plan_id_idx on public.subscription_payments (plan_id);
create index if not exists subscription_payments_reported_by_idx on public.subscription_payments (reported_by);
create index if not exists subscription_payments_verified_by_idx on public.subscription_payments (verified_by);
create index if not exists subscriptions_plan_id_idx on public.subscriptions (plan_id);
create index if not exists time_off_employee_id_idx on public.time_off (employee_id);
commit;