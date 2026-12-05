# Estado de seguridad de producción — CitaFácil RD

Última revisión: 2026-12-05

## Verificado

- El proyecto de Supabase está operativo y las migraciones de seguridad 0018 y 0019 están registradas.
- La prueba SQL `db/tests/production_security_smoke.sql` pasó en producción. Comprueba RLS en las tablas públicas, permisos del catálogo, RPC privilegiadas, columnas de identidad/tenant no modificables por el cliente, permisos del esquema, solapamiento de reservas, restricciones de Storage, privacidad de comprobantes y search_path de funciones SECURITY DEFINER.
- `payment-proofs` es privado, con límite de 3 MiB y tipos JPEG/PNG/PDF.
- `business-media` es público para lectura, con límite de 2 MiB y tipos JPEG/PNG.
- Los endpoints nativos de manager, onboarding y reservas tienen límites de tamaño JSON, validación de esquema y rate limiting distribuido. El rate limit falla cerrado si falta su secreto o la base de datos no responde.
- El webhook de PayPal valida la firma del evento y la estructura del capture antes de finalizarlo.
- Se añadieron cabeceras HSTS, X-Frame-Options, nosniff, Permissions-Policy, Referrer-Policy y X-Permitted-Cross-Domain-Policies.
- CI en main pasó: instalación, npm audit con bloqueo para vulnerabilidades high, ESLint y TypeScript.
- Despliegue de producción Vercel en estado READY.

## Avisos Supabase que requieren decisión consciente

- `get_public_available_slots` es SECURITY DEFINER y accesible a anon porque la página pública de reservas necesita consultar disponibilidad. No revocar sin rediseñar ese flujo y probar reservas públicas.
- `app_context`, `create_business`, `is_manager`, `is_member`, `is_owner` e `is_superadmin` se usan en el control de contexto, creación de negocio y RLS. No revocar permisos en bloque; revisar cada dependencia antes de cambiar.
- `pg_net` aparece en el esquema public. No mover la extensión sin migrar y probar referencias a `net.http_post`.
- Supabase Auth reporta desactivada la protección de contraseñas filtradas. Supabase indica que esta opción requiere el plan Pro o superior.
- Los controles de duración máxima, inactividad y sesión única también requieren Pro o superior según la documentación actual de Supabase.

## Pendientes de configuración externa

1. En Supabase Dashboard > Authentication > Settings > Password Security, activar leaked password protection si el proyecto está en Pro o superior. Configurar mínimo de 12 caracteres y requisitos de contraseña fuertes.
2. En Supabase Dashboard > Authentication > Settings > Sessions, en Pro o superior, valorar un límite de sesión (por ejemplo 7 días), timeout de inactividad (por ejemplo 24 horas) y sesión única según el uso real. No imponerlo sin probar el flujo web/móvil y el impacto en usuarios.
3. Vercel tiene asociados `citafacilrd.com` y `www.citafacilrd.com`, pero la comprobación DNS todavía devuelve `misconfigured=true`, sin A/CNAME detectados. Deben configurarse los registros que Vercel muestra en el panel del dominio.
4. Resend sigue en estado `not_started`; no se ha activado el worker de notificaciones porque faltan verificación DNS y credenciales de envío.

## Precauciones

- No poner claves secretas, service_role, contraseñas o tokens en GitHub, navegador ni capturas públicas.
- No revocar en bloque permisos EXECUTE de funciones SECURITY DEFINER: podría romper RLS, onboarding o disponibilidad pública.
- No declarar PayPal operativo solo por un webhook válido; falta una compra/captura de Sandbox/producción y confirmar la cuenta receptora.
- La prueba SQL es una comprobación de permisos y estructura, no sustituye pruebas funcionales de registro, reservas, pagos, emails y multi-tenant.
