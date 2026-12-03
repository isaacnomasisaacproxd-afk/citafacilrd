-- =====================================================================
-- CitaFácil RD - 99_verificacion.sql  (SOLO LECTURA: no modifica nada)
-- Ejecútalo DESPUÉS de 0001-0009, 0013-0017 y 98_crear_superadmin.sql.
-- Cada fila debe tener ok = true. Si alguna sale false, pégame el resultado completo.
-- =====================================================================
with checks(chequeo, resultado, esperado) as (
  values
  ('Tablas de CitaFácil presentes',
     (select count(*)::text from pg_tables where schemaname = 'public' and tablename = any(array[
        'users','subscription_plans','businesses','business_members','business_settings','subscriptions',
        'services','employees','employee_services','working_hours','time_off','customers','appointments',
        'appointment_status_history','payments','payment_events','notifications','audit_logs',
        'deletion_requests','platform_settings','subscription_payments','subscription_payment_events','api_rate_limits',
        'support_requests','app_errors'])), '25'),
  ('Tablas de public SIN RLS activado',
     (select count(*)::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), '0'),
  ('Tipos ENUM',
     (select count(*)::text from pg_type t join pg_namespace n on n.oid = t.typnamespace
       where n.nspname = 'public' and t.typtype = 'e'), '11'),
  ('Restricción anti-solape de citas',
     (select count(*)::text from pg_constraint where conname = 'no_overlap_per_employee'), '1'),
  ('RPC de disponibilidad pública (0013/0014)',
     (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_public_available_slots'), '1'),
  ('RPC de registro de pagos PayPal (0015)',
     (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'register_gateway_subscription_payment'), '1'),
  ('Función de corte de membresía (0016)',
     (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'billing_period_end'), '1'),
  ('RPC de rate limit distribuido (0017)',
     (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'consume_api_rate_limit'), '1'),
  ('Trigger de protección del último propietario (0017)',
     (select count(*)::text from pg_trigger where tgrelid = 'public.business_members'::regclass and tgname in ('prevent_last_business_owner_delete','prevent_last_business_owner_update') and not tgisinternal), '2'),
  ('Funciones SECURITY DEFINER ejecutables por anon (solo helpers de RLS)',
     (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')), '4'),
  ('Funciones SECURITY DEFINER ejecutables por authenticated (helpers + create_business)',
     (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef and has_function_privilege('authenticated', p.oid, 'execute')), '5'),
  ('Funciones SECURITY DEFINER sin pg_temp en search_path',
     (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef
         and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%pg_temp%')), '0'),
  ('Políticas de escritura directa en appointments/payments',
     (select count(*)::text from pg_policies where schemaname = 'public' and tablename in ('appointments', 'payments')
         and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), '0'),
  ('Políticas en business_members (read/insert/update/delete)',
     (select count(*)::text from pg_policies where schemaname = 'public' and tablename = 'business_members'), '4'),
  ('Triggers en appointments',
     (select count(*)::text from pg_trigger where tgrelid = 'public.appointments'::regclass and not tgisinternal), '4'),
  ('Triggers en employees (límite de plan + updated_at, sin duplicados)',
     (select count(*)::text from pg_trigger where tgrelid = 'public.employees'::regclass and not tgisinternal), '2'),
  ('Trigger de alta de perfiles en auth.users',
     (select count(*)::text from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created'), '1'),
  ('Usuarios de auth SIN perfil en public.users',
     (select count(*)::text from auth.users u where not exists (select 1 from public.users p where p.id = u.id)), '0'),
  ('Planes activos (free, basic, pro, premium)',
     (select count(*)::text from public.subscription_plans where active and code in ('free', 'basic', 'pro', 'premium')), '4'),
  ('Precios DOP del catálogo',
     (select string_agg(code || '=' || coalesce(price_dop::text, 'null'), ',' order by code)
        from public.subscription_plans where code in ('free', 'basic', 'pro', 'premium')),
     'basic=915.00,free=0.00,premium=2745.00,pro=1830.00'),
  ('Fila única de platform_settings',
     (select count(*)::text from public.platform_settings), '1'),
  ('Bucket payment-proofs es PRIVADO',
     (select coalesce((select (not public)::text from storage.buckets where id = 'payment-proofs'), 'no existe')), 'true'),
  ('Bucket business-media es PÚBLICO',
     (select coalesce((select public::text from storage.buckets where id = 'business-media'), 'no existe')), 'true'),
  ('Existe al menos un superadmin (ejecuta 98_crear_superadmin.sql)',
     ((select count(*) from public.users where platform_role = 'superadmin') >= 1)::text, 'true')
)
select chequeo, resultado, esperado, (resultado = esperado) as ok
  from checks;
