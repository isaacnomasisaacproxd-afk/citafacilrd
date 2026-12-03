# Activación de funciones Pro y Premium

## Funciones en el código

- Estadísticas para planes que tengan `features.stats`.
- Reporte CSV de 90 días únicamente cuando `features.advanced_reports` esté activo.
- Solicitudes de soporte; `priority=true` solo cuando `features.priority_support` esté activo.
- Procesador de correos y recordatorios que consume `claim_notifications` y verifica el plan efectivo antes de enviar recordatorios.

## Variables privadas del despliegue

Configurar en Vercel (Production y Preview):

- `RESEND_API_KEY`: clave privada de Resend.
- `RESEND_FROM_EMAIL`: remitente verificado, por ejemplo `CitaFácil RD <reservas@tu-dominio.com>`.
- `CRON_SECRET`: secreto aleatorio largo compartido con Supabase Vault.

No agregar estas claves al repositorio ni a variables `NEXT_PUBLIC_*`.

## Programar el procesador con Supabase

En Supabase ya están habilitadas las extensiones `pg_cron`, `pg_net` y `supabase_vault`.

En SQL Editor, guardar los secretos (reemplaza los valores localmente; no los publiques):

```sql
select vault.create_secret('https://TU-DOMINIO-PUBLICO', 'citafacil_site_url');
select vault.create_secret('MISMO_CRON_SECRET_CONFIGURADO_EN_VERCEL', 'citafacil_cron_secret');
```

Después de desplegar el endpoint `/api/cron/notifications`, ejecutar:

```sql
-- Ejecutar el archivo db/ops/96_dispatch_notifications.sql
```

El trabajo invocará el endpoint cada cinco minutos. Para quitarlo:

```sql
select cron.unschedule(jobid)
from cron.job
where jobname = 'citafacil-notification-worker';
```

## Verificación

- GET `/api/cron/notifications` sin `Authorization: Bearer ...` debe devolver 401.
- Con secreto correcto pero sin credenciales de Resend debe devolver 503.
- Con todo configurado, devuelve un resumen `processed`, `sent`, `failed`, `skipped`.
- `/api/reports/appointments` devuelve 403 en planes sin reportes avanzados.
