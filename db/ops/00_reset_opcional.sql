-- =====================================================================
-- CitaFácil RD - 00_reset_opcional.sql
-- ⚠️  DESTRUCTIVO: BORRA todas las tablas, tipos y funciones de CitaFácil en el esquema public
--     (y TODOS sus datos). No toca auth.users ni los archivos de Storage.
-- Úsalo SOLO si tu base actual es de pruebas / sin datos que necesites,
-- y ANTES de ejecutar 0001_init.sql.
--
-- Para que se ejecute: cambia 'NO' por 'SI_BORRAR_TODO' en la línea marcada (una sola vez).
-- Si no lo cambias, aborta sin borrar nada.
-- =====================================================================
do $$
declare
  v_confirmar text := 'NO';          -- <<< cambia 'NO' por 'SI_BORRAR_TODO' para ejecutar
  r record;
begin
  if v_confirmar <> 'SI_BORRAR_TODO' then
    raise exception 'Reset cancelado: NO se borró nada. Edita v_confirmar si de verdad quieres borrar.';
  end if;

  -- 1) Trigger de alta de perfiles sobre auth.users
  execute 'drop trigger if exists on_auth_user_created on auth.users';

  -- 2) Tablas de CitaFácil (CASCADE elimina sus políticas, triggers, índices y claves foráneas)
  for r in select unnest(array[
      'users','subscription_plans','businesses','business_members','business_settings','subscriptions',
      'services','employees','employee_services','working_hours','time_off','customers','appointments',
      'appointment_status_history','payments','payment_events','notifications','audit_logs',
      'deletion_requests','platform_settings','subscription_payments','subscription_payment_events',
      'support_requests','app_errors']) as t
  loop
    execute format('drop table if exists public.%I cascade', r.t);
  end loop;

  -- 3) Funciones del esquema public que NO pertenecen a una extensión
  for r in
    select p.oid::regprocedure::text as sig
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prokind in ('f', 'p')
       and not exists (select 1 from pg_depend d
                        where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
  loop
    execute 'drop function if exists ' || r.sig || ' cascade';
  end loop;

  -- 4) Tipos ENUM de CitaFácil
  for r in select unnest(array[
      'platform_role','business_role','business_status','appointment_status','deposit_mode',
      'payment_method','payment_kind','payment_status','notification_channel','notification_status',
      'time_off_kind']) as t
  loop
    execute format('drop type if exists public.%I cascade', r.t);
  end loop;

  raise notice 'Reset completado. Ahora ejecuta 0001_init.sql.';
end $$;
