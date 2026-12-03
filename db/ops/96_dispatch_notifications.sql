-- CitaFácil RD: procesador automático de correos y recordatorios.
-- Requisitos: extensiones pg_cron, pg_net y supabase_vault activadas.
-- Antes de ejecutar este archivo, guarda dos secretos en Supabase Vault:
--
-- select vault.create_secret('https://TU-DOMINIO-REAL', 'citafacil_site_url');
-- select vault.create_secret('UN_SECRETO_ALEATORIO_LARGO', 'citafacil_cron_secret');
--
-- El mismo CRON_SECRET debe configurarse en las variables de entorno de Vercel.
-- Ejecutar después de desplegar el endpoint /api/cron/notifications.

do $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'Activa pg_cron en Supabase Database > Extensions.';
  end if;
  if not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise exception 'Activa pg_net en Supabase Database > Extensions.';
  end if;

  select decrypted_secret into v_url
    from vault.decrypted_secrets
   where name = 'citafacil_site_url'
   limit 1;
  select decrypted_secret into v_secret
    from vault.decrypted_secrets
   where name = 'citafacil_cron_secret'
   limit 1;

  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    raise exception 'Guarda citafacil_site_url y citafacil_cron_secret en Supabase Vault antes de programar el cron.';
  end if;

  perform cron.unschedule(jobid)
    from cron.job
   where jobname = 'citafacil-notification-worker';

  perform cron.schedule(
    'citafacil-notification-worker',
    '*/5 * * * *',
    format(
      'select net.http_post(url := %L, headers := jsonb_build_object(''Authorization'', %L, ''Content-Type'', ''application/json''), body := ''{}''::jsonb);',
      rtrim(v_url, '/') || '/api/cron/notifications',
      'Bearer ' || v_secret
    )
  );
end $$;
