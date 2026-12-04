# CitaFácil RD — Auditoría de segunda ronda

Fecha: 3 de diciembre de 2026  
Base: `CitaFacilRD-revisado-v2.zip` (222 entradas)

## Cambios implementados en esta copia

1. **Rate limit distribuido** en `POST /api/booking`, `GET/POST /api/native/reservation` y `POST /api/appointment-payment-proof` mediante RPC transaccional en Supabase. Los identificadores de IP se almacenan como HMAC-SHA256; no se persiste la IP en claro.
2. **Fail-closed:** si falta `RATE_LIMIT_SECRET`, no está configurada la clave de servicio o no existe el RPC de la migración 0017, los endpoints responden `503` en lugar de aceptar tráfico sin límite.
3. **Protección del último propietario:** trigger en `business_members` bloquea borrar, degradar o mover al último `owner`; un advisory lock serializa las operaciones concurrentes por negocio.
4. **Respuestas privadas:** el endpoint de comprobantes también devuelve `Cache-Control: private, no-store`, `Pragma: no-cache`, `Referrer-Policy: no-referrer` y `X-Content-Type-Options: nosniff` en sus respuestas.
5. **Operación reproducible:** se añadió `db/migrations/0017_production_hardening.sql`, se actualizó el tipo RPC de Supabase, `.env.example`, guía de instalación, cron de limpieza y verificación SQL.

## Pruebas realizadas

- Se inspeccionó la estructura completa del ZIP V2 y los endpoints que manejan reservas y comprobantes.
- Se ejecutó el SQL de la migración 0017 dentro de una transacción en el proyecto Supabase conectado y se revirtió (`ROLLBACK`). Esto valida sintaxis/compatibilidad básica sin dejar cambios persistentes.
- `npm ci --offline` no pudo completarse: falta en la caché local el paquete `zod-validation-error@4.0.2`. El intento online anterior agotó el tiempo de espera. Por tanto, no se pudieron ejecutar ESLint, TypeScript ni `next build`.
- No se aplicó la migración 0017 en producción, no se cambiaron ajustes de Auth y no se desplegó a Vercel.

## Configuración obligatoria antes de abrir tráfico

1. Aplicar `0017_production_hardening.sql` después de las migraciones ya existentes y tras revisar un backup.
2. Añadir `RATE_LIMIT_SECRET` en los secretos del entorno Vercel, con al menos 32 caracteres aleatorios. Generar con `openssl rand -hex 32`.
3. Confirmar `SUPABASE_SECRET_KEY` solo en el entorno servidor.
4. Ejecutar `db/ops/99_verificacion.sql` y revisar que todas las filas den `ok = true`.
5. Ejecutar `npm ci`, `npm run lint`, `npm run typecheck` y `npm run build` en CI o en un entorno con acceso al registry npm.

## Riesgos todavía abiertos

- La migración `harden_function_search_paths_and_execute_grants` existe en el historial de la base conectada pero su SQL no estaba en el ZIP. No se inventó ni se sustituyó. Hay que recuperar el archivo fuente para que el historial sea completamente reproducible.
- No se modificó la política de lectura de `appointments.access_token` ni `employees.user_id`: requiere cambiar consultas y validar todas las pantallas antes de tocar RLS.
- No se normalizaron teléfonos porque la regla de normalización internacional (incluyendo números dominicanos sin prefijo) debe definirse antes de migrar datos existentes.
- No se añadió CAPTCHA; el rate limit IP-level reduce automatización básica, pero no sustituye CAPTCHA/WAF ante ataques distribuidos.
- El equipo Vercel consultado no muestra un proyecto vinculado al repositorio. GitHub debe contener el código extraído, no solo el ZIP, antes de conectar/desplegar.
- No se comprobó el flujo real de PayPal (sandbox/live), SMTP, callback Auth, notificaciones ni reservas con usuarios de prueba.
