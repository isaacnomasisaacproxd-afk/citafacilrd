# Estado de planes y preparación de producción — CitaFácil RD

Última revisión: 2026-12-03

## Matriz de funciones verificada en Supabase

| Función | Gratis | Básico | Pro | Premium |
|---|---:|---:|---:|---:|
| Profesionales activos | 1 | 2 | 5 | Ilimitados |
| Citas por mes | 50 | 150 | 500 | Ilimitadas |
| Depósitos | No | Sí | Sí | Sí |
| Recordatorios | No | No | Sí | Sí |
| Estadísticas | No | No | Sí | Sí |
| Página personalizable | No | No | Sí | Sí |
| Reportes CSV de 90 días | No | No | No | Sí |
| Soporte prioritario | No | No | No | Sí |

Los valores de precios y límites se consultan desde `subscription_plans`; no se deben duplicar como valores fijos en el frontend. La función `business_plan` determina el plan efectivo y aplica Gratis cuando una suscripción pagada supera su período de gracia.

## Implementación presente en el código

- Límites de profesionales y citas aplicados en triggers de PostgreSQL.
- Depósitos deshabilitados automáticamente cuando el plan efectivo no incluye la función.
- Recordatorios programados únicamente para Pro y Premium.
- Estadísticas disponibles para Pro y Premium; Premium consulta 90 días y descarga CSV.
- Soporte con solicitudes y prioridad determinada por la función `priority_support`.
- Worker de notificaciones por correo protegido con `CRON_SECRET`, Resend y reclamación concurrente mediante `claim_notifications`.
- Configuración de cron cada cinco minutos mediante `pg_cron` + `pg_net` y secretos guardados en Supabase Vault.

## Cambios y verificaciones de esta revisión

- Se confirmó que los cuatro planes están activos en la base de datos y que sus flags coinciden con la matriz anterior.
- Se confirmó que `pg_cron`, `pg_net` y `supabase_vault` están instalados.
- Se corrigió el agrupamiento de estadísticas para usar el día calendario de la zona horaria del negocio.
- Se amplió el gráfico de Premium a 90 días; Pro mantiene 30 días.
- Se confirmó que existe el esquema de solicitudes de soporte en las migraciones del proyecto.

## Pendiente antes de producción

1. Subir el contenido extraído del ZIP a la raíz del repositorio GitHub. El repositorio conectado actualmente solo contiene ZIP y migraciones; no contiene `package.json`, `src/` ni `public/` en la raíz, por lo que Vercel todavía no puede construir la aplicación desde `main`.
2. Crear o vincular el proyecto Vercel al repositorio una vez que el código esté en la raíz.
3. Configurar en Vercel `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `RATE_LIMIT_SECRET`, las variables PayPal que correspondan y `NEXT_PUBLIC_SITE_URL`.
4. Verificar el dominio remitente en Resend y configurar `RESEND_API_KEY` y `RESEND_FROM_EMAIL` en Vercel.
5. Definir `CRON_SECRET` en Vercel y guardar el mismo valor junto con la URL pública en Supabase Vault (`citafacil_cron_secret`, `citafacil_site_url`).
6. Ejecutar `db/ops/96_dispatch_notifications.sql` después de desplegar el endpoint y comprobar el job `citafacil-notification-worker`.
7. Ejecutar instalación limpia, lint, TypeScript, build, pruebas de flujos de reserva/pago y una prueba real de correo antes de habilitar producción.
8. Activar la protección de contraseñas filtradas en la configuración de Supabase Auth.

## Hallazgos de seguridad que requieren revisión contextual

El linter de Supabase señala funciones `SECURITY DEFINER` expuestas a `anon` o `authenticated`. Algunas son intencionales (por ejemplo, consulta pública de horarios o helpers usados por RLS). No se revocan permisos en bloque porque podría romper reservas públicas o controles de acceso. Cada función debe revisarse por su comprobación de identidad y permisos antes de cambiar ACL.

El linter también informa que la protección de contraseñas filtradas está desactivada. Esta opción debe activarse en Auth; no se modifica mediante SQL porque no es una preferencia de PostgreSQL.

## Estado honesto

El código está preparado en este paquete, pero aún no se considera desplegado ni listo para producción. La instalación de dependencias y las pruebas completas deben ejecutarse en un entorno con acceso al registro npm y con las variables de entorno reales. La programación de correos no queda activa hasta completar los pasos anteriores.
