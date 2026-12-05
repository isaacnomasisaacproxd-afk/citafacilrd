-- CitaFácil RD 0018: least-privilege UPDATE grants for tenant ownership columns.
-- Revoke broad table grants before restoring only editable business fields.
revoke update on table public.business_members from authenticated;
grant update (role) on table public.business_members to authenticated;

revoke update on table public.employees from authenticated;
grant update (name, active) on table public.employees to authenticated;

revoke update on table public.customers from authenticated;
grant update (name, email, phone, internal_notes, accepts_email, accepts_whatsapp, updated_at)
  on table public.customers to authenticated;

revoke update on table public.employee_services from authenticated;

revoke update on table public.services from authenticated;
grant update (name, description, price, duration_minutes, prep_minutes, deposit_mode, deposit_value, active, cancellation_policy, updated_at)
  on table public.services to authenticated;

revoke update on table public.business_settings from authenticated;
grant update (currency, time_format_24h, buffer_minutes, slot_interval_minutes, booking_hold_minutes,
  min_notice_minutes, max_days_ahead, cancellation_hours, cancellation_policy, default_deposit_mode,
  default_deposit_value, accepts_cash, accepts_transfer, bank_instructions, reminder_24h, reminder_2h, updated_at)
  on table public.business_settings to authenticated;

revoke update on table public.working_hours from authenticated;

revoke update on table public.time_off from authenticated;
grant update (starts_at, ends_at, kind, reason, updated_at) on table public.time_off to authenticated;

revoke update on table public.businesses from authenticated;
grant update (name, category, description, address, maps_url, phone, whatsapp, logo_path, cover_path,
  timezone, tagline, brand_color, updated_at) on table public.businesses to authenticated;

comment on column public.business_members.user_id is
  'Identity binding is immutable through the client Data API; membership changes use privileged server workflows.';
comment on column public.employees.user_id is
  'Identity binding is immutable through the client Data API; employee ownership changes require a privileged workflow.';
