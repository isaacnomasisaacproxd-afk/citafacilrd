-- Finish Sandbox index and RLS initplan tuning.
begin;
create index if not exists appointment_payment_links_appointment_business_idx
  on private.appointment_payment_links (appointment_id, business_id);
create index if not exists appointment_payment_links_created_by_idx
  on private.appointment_payment_links (created_by);

-- Keep the exact authorization predicates while evaluating auth.uid() once per statement.
alter policy users_self_select on public.users
  using ((id = (select auth.uid())) or is_superadmin());
alter policy users_self_update on public.users
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
alter policy members_read on public.business_members
  using ((user_id = (select auth.uid())) or is_manager(business_id) or is_superadmin());
commit;