# Estado de planes y preparación de producción — CitaFácil RD

Última revisión: 2026-12-04

## Funciones de planes

| Función | Gratis | Básico | Pro | Premium |
| --- | ---: | ---: | ---: | ---: |
| Profesionales activos | 1 | 2 | 5 | Ilimitados |
| Citas por mes | 50 | 150 | 500 | Ilimitadas |
| Depósitos | No | Sí | Sí | Sí |
| Recordatorios | No | No | Sí | Sí |
| Estadísticas | No | No | Sí | Sí |
| Página personalizable | No | No | Sí | Sí |
| Reportes CSV de 90 días | No | No | No | Sí |
| Soporte prioritario | No | No | No | Sí |

Los precios, límites y características se consultan desde `subscription_plans` y la función `business_plan`; no duplicar importes ni límites comerciales en el frontend.

## Infraestructura comprobada

- Repositorio: `isaacnomasisaacproxd-afk/citafacilrd`, rama `main`.
- Aplicación Next.js 16.4.6 con React 19 y Tailwind 4.
- Proyecto Vercel `citafacilrd`, conectado a GitHub.
- Supabase `utnteynziiszmiiksdmy`, estado activo y saludable.
- Vercel tiene asociados `citafacilrd.com` y `www.citafacilrd.com`; ambos aparecen verificados dentro del proyecto.
- `RATE_LIMIT_SECRET` y `CRON_SECRET` están configurados como variables privadas de producción.
- Los secretos `citafacil_cron_secret` y `citafacil_site_url` están guardados en Supabase Vault. No copiar ni imprimir sus valores.
- Las migraciones de endurecimiento y el rate limiting distribuido están aplicados.
- Tareas de mantenimiento activas: liberar reservas pendientes vencidas cada minuto y limpiar límites vencidos diariamente.
- La ruta de notificaciones exige autorización; una petición sin secreto responde 401.
- Sitemap, robots.txt y cabeceras de seguridad están implementados.

## Correcciones de aplicación y calidad

La dependencia transitiva vulnerable `cross-spawn` está fijada en `7.1.2` mediante `overrides` y lockfile; la auditoría de CI debe confirmar cero vulnerabilidades.

El workflow `.github/workflows/ci.yml` ejecuta ESLint y TypeScript en pushes y pull requests; la ejecución inicial detectó tres errores que ya fueron corregidos en `main`.

- Configuración de Tailwind/Turbopack y dependencias corregidas.
- Acción de soporte incorporada.
- Manejo de errores de PayPal más claro y sin exponer detalles internos al usuario.
- Envío de notificaciones con clave de idempotencia para reducir duplicados.
- Páginas públicas con metadatos, canonical y reglas de indexación.
- CI de GitHub agregado para ejecutar ESLint y TypeScript en pushes y pull requests.
- Se corrigieron tres errores de ESLint detectados en estadísticas y cuenta. La primera ejecución de CI corresponde al commit anterior a esas correcciones y falló por esos tres errores; hace falta una nueva ejecución para certificar el estado actual.

## Pendientes externos antes de activar producción comercial

### DNS en Namecheap

En Namecheap > Domain List > Manage > Advanced DNS, configurar los registros que Vercel y Resend han solicitado. No eliminar registros de correo existentes sin comprobarlos.

**Vercel**
- Apex `@`: A a `216.198.79.1`.
- Apex `@`: A a `64.29.17.1`.
- `www`: CNAME a `7f524be6e09ccb51.vercel-dns-017.com`.

**Resend**
- TXT `resend._domainkey`: valor DKIM mostrado en el panel de Resend para `citafacilrd.com`.
- MX `send`: `feedback-smtp.us-east-1.amazonses.com`, prioridad 10.
- TXT `send`: `v=spf1 include:amazonses.com ~all`.
- CNAME `rsend`: `send.forge.rmta.net`.

La zona DNS consultada todavía no tenía registros y Vercel la reportó mal configurada. El dominio puede figurar verificado en el proyecto y aun así no resolver correctamente hasta que Namecheap publique los registros.

### Correo transaccional

- El dominio de Resend está creado, pero sigue `not_started` hasta publicar y verificar DNS.
- Falta crear `RESEND_API_KEY` con permisos de envío restringidos al dominio.
- Falta configurar `RESEND_FROM_EMAIL` con un remitente del dominio verificado.
- El worker de notificaciones todavía no está programado; no se activa hasta que Resend pueda enviar correo. La cola permanece disponible y protegida.

### Pagos

- PayPal devuelve `PAYEE_ACCOUNT_RESTRICTED` para la cuenta receptora. El titular debe resolver la restricción desde PayPal Business; no se puede reparar desde código.
- Después hay que probar compra, retorno, captura, webhook verificado e idempotencia en Sandbox antes de activar cobros reales.

### Seguridad de Supabase

El asesor de Supabase mantiene estas advertencias:
- Protección contra contraseñas filtradas desactivada; activar desde Auth > Security/Password settings.
- Funciones `SECURITY DEFINER` expuestas a `anon` o `authenticated`. Revisar función por función; algunas verifican identidad y se necesitan para RLS, creación de negocios y consulta pública de horarios. No revocar permisos en bloque.
- `pg_net` está en el esquema `public`; no moverlo sin comprobar primero la referencia `net.http_post` y las tareas programadas.

## Pruebas funcionales aún necesarias

1. Registro, confirmación de correo, recuperación y callback de Auth.
2. Onboarding, aprobación y permisos de propietario/administrador.
3. Crear, confirmar, cancelar y reprogramar reservas con dos clientes intentando el mismo horario.
4. Cargar y revisar comprobantes de transferencia.
5. Pagos PayPal Sandbox, captura y webhook.
6. Correos de confirmación, cancelación, reprogramación y recordatorios.
7. Acceso multi-negocio, roles y pruebas de RLS con cuentas distintas.
8. Pruebas en móvil Android y distintos tamaños de pantalla.

## Estado honesto

El pipeline CI también publica el resumen de auditoría de dependencias para identificar y priorizar avisos de seguridad del árbol npm.

La aplicación compila en Vercel y las rutas públicas principales responden. Esto no demuestra todavía que todos los flujos de negocio estén completos. El lanzamiento comercial queda condicionado a DNS, correo verificado, PayPal habilitado y pruebas funcionales de extremo a extremo.
