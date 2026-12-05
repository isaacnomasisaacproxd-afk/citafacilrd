-- Read-only production security smoke test for CitaFácil RD.
-- Run with the Supabase SQL editor or MCP execute_sql after migrations.
do $$
declare
  v_missing text;
  v_slots regprocedure := to_regprocedure('public.get_public_available_slots(text,uuid,uuid,date)');
  v_booking regprocedure := to_regprocedure('public.create_appointment(uuid,uuid,uuid,timestamptz,text,text,text,text,uuid)');
  v_claim regprocedure := to_regprocedure('public.claim_notifications(integer)');
begin
  select string_agg(format('%I', c.relname), ', ')
    into v_missing
    from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;
  if v_missing is not null then raise exception 'RLS_DISABLED_TABLES: %', v_missing; end if;

  if has_table_privilege('anon','public.employees','SELECT')
     or has_column_privilege('anon','public.employees','user_id','SELECT')
     or has_column_privilege('anon','public.employees','created_at','SELECT') then
    raise exception 'ANON_EMPLOYEE_INTERNAL_COLUMNS_EXPOSED';
  end if;
  if not has_column_privilege('anon','public.employees','id','SELECT')
     or not has_column_privilege('anon','public.employees','name','SELECT')
     or not has_column_privilege('anon','public.employees','business_id','SELECT') then
    raise exception 'PUBLIC_EMPLOYEE_CATALOG_GRANT_MISSING';
  end if;
  if has_column_privilege('anon','public.businesses','status_reason','SELECT')
     or has_column_privilege('anon','public.businesses','logo_path','SELECT')
     or has_column_privilege('anon','public.businesses','cover_path','SELECT') then
    raise exception 'ANON_BUSINESS_INTERNAL_COLUMNS_EXPOSED';
  end if;
  if has_column_privilege('anon','public.services','deposit_value','SELECT')
     or has_column_privilege('anon','public.services','prep_minutes','SELECT') then
    raise exception 'ANON_SERVICE_INTERNAL_COLUMNS_EXPOSED';
  end if;

  if v_booking is null or has_function_privilege('anon',v_booking,'EXECUTE')
     or has_function_privilege('authenticated',v_booking,'EXECUTE')
     or not has_function_privilege('service_role',v_booking,'EXECUTE') then
    raise exception 'BOOKING_RPC_PRIVILEGES_INVALID';
  end if;
  if v_claim is null or has_function_privilege('anon',v_claim,'EXECUTE')
     or has_function_privilege('authenticated',v_claim,'EXECUTE')
     or not has_function_privilege('service_role',v_claim,'EXECUTE') then
    raise exception 'NOTIFICATION_CLAIM_PRIVILEGES_INVALID';
  end if;
  if v_slots is null or not has_function_privilege('anon',v_slots,'EXECUTE') then
    raise exception 'PUBLIC_AVAILABILITY_RPC_NOT_AVAILABLE';
  end if;
  if not exists (select 1 from pg_constraint where conname='no_overlap_per_employee' and contype='x') then
    raise exception 'APPOINTMENT_OVERLAP_EXCLUSION_MISSING';
  end if;
  if not exists (select 1 from storage.buckets where id='payment-proofs' and public=false) then
    raise exception 'PAYMENT_PROOFS_BUCKET_NOT_PRIVATE';
  end if;
  if exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname ilike '%payment%proof%') then
    raise exception 'UNEXPECTED_PUBLIC_PAYMENT_PROOF_STORAGE_POLICY';
  end if;
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
     where n.nspname='public' and p.prosecdef
       and (p.proconfig is null or not exists(select 1 from unnest(p.proconfig) x where x like 'search_path=%'))
  ) then raise exception 'SECURITY_DEFINER_WITHOUT_FIXED_SEARCH_PATH'; end if;
end $$;
select 'PASS: RLS, anon catalog column grants, privileged RPCs, booking overlap constraint, private proofs, and SECURITY DEFINER search_path' as result;
