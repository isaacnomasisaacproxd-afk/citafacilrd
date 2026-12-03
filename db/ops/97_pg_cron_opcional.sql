-- =====================================================================
-- CitaFácil RD - 97_pg_cron_opcional.sql
-- Libera cada minuto las reservas "pendientes de pago" cuyo plazo venció.
-- SIN esto, un horario con pago pendiente vencido sigue bloqueado hasta que alguien reserve
-- con el mismo empleado (la liberación "perezosa" de create_appointment) o tu servidor llame
-- a expire_pending_appointments() por su cuenta.
--
-- Requisito: activar la extensión en Supabase -> Database -> Extensions -> pg_cron -> Enable.
-- Alternativa sin pg_cron: que tu servidor (Vercel Cron, etc.) llame cada minuto a
--   rpc('expire_pending_appointments') con la service_role key.
-- =====================================================================
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'pg_cron no está activada. Actívala en Dashboard -> Database -> Extensions y vuelve a ejecutar.';
  end if;
  -- Mismo nombre de tarea = actualiza la existente (idempotente).
  perform cron.schedule('citafacil-expire-holds', '* * * * *', 'select public.expire_pending_appointments()');
  -- Limpieza diaria de contadores de rate limit vencidos (migración 0017).
  perform cron.schedule('citafacil-clean-rate-limits', '17 3 * * *', 'delete from public.api_rate_limits where expires_at < now()');
end $$;
