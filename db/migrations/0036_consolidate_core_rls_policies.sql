-- Recreate the core tenant policies using the exact existing authorization predicates.
-- Do not add permissive policies or broaden manager privileges.
begin;

-- business_members: preserve owner-only protection for owner-role membership changes.
drop policy if exists members_insert on public.business_members;
create policy members_insert on public.business_members
  for insert with check (
    is_manager(business_id)
    and ((role <> 'owner'::public.business_role) or is_owner(business_id))
  );

drop policy if exists members_update on public.business_members;
create policy members_update on public.business_members
  for update using (
    is_manager(business_id)
    and ((role <> 'owner'::public.business_role) or is_owner(business_id))
  ) with check (
    is_manager(business_id)
    and ((role <> 'owner'::public.business_role) or is_owner(business_id))
  );

drop policy if exists members_delete on public.business_members;
create policy members_delete on public.business_members
  for delete using (
    is_manager(business_id)
    and ((role <> 'owner'::public.business_role) or is_owner(business_id))
  );

-- business_settings: retain manager-only writes; do not introduce DELETE access.
drop policy if exists settings_manager_insert on public.business_settings;
create policy settings_manager_insert on public.business_settings
  for insert with check (is_manager(business_id));

drop policy if exists settings_manager_update on public.business_settings;
create policy settings_manager_update on public.business_settings
  for update using (is_manager(business_id))
  with check (is_manager(business_id));

-- businesses: preserve manager/superadmin update and superadmin-only insert/delete.
drop policy if exists biz_manager_or_superadmin_update on public.businesses;
create policy biz_manager_or_superadmin_update on public.businesses
  for update using (is_manager(id) or is_superadmin())
  with check (is_manager(id) or is_superadmin());

commit;
