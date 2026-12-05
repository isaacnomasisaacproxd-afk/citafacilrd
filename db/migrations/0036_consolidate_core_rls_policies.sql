-- Consolidate overlapping permissive policies while preserving their authorization predicates.
begin;

-- business_members: members_read already covers managers and superadmins for SELECT.
drop policy if exists members_manage on public.business_members;
create policy members_manage_insert on public.business_members
  for insert with check (is_manager(business_id));
create policy members_manage_update on public.business_members
  for update using (is_manager(business_id))
  with check (is_manager(business_id));
create policy members_manage_delete on public.business_members
  for delete using (is_manager(business_id));

-- business_settings: settings_member covers manager/member/superadmin reads.
drop policy if exists settings_manager on public.business_settings;
create policy settings_manager_insert on public.business_settings
  for insert with check (is_manager(business_id));
create policy settings_manager_update on public.business_settings
  for update using (is_manager(business_id))
  with check (is_manager(business_id));
create policy settings_manager_delete on public.business_settings
  for delete using (is_manager(business_id));

-- businesses: public_read already includes superadmins; fold superadmin into update,
-- and keep explicit insert/delete authorization for superadmins.
drop policy if exists biz_superadmin_all on public.businesses;
create policy biz_superadmin_insert on public.businesses
  for insert with check (is_superadmin());
create policy biz_superadmin_delete on public.businesses
  for delete using (is_superadmin());
drop policy if exists biz_manager_update on public.businesses;
create policy biz_manager_update on public.businesses
  for update using (is_manager(id) or is_superadmin())
  with check (is_manager(id) or is_superadmin());

commit;