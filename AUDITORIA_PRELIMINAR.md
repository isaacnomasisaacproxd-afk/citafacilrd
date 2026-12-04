# Auditoría preliminar — CitaFácil RD

Fecha de revisión: 2 de diciembre de 2026.

## Alcance y método

- Se inspeccionó el ZIP recibido: 147 entradas originales (web, app nativa, SQL, documentación y recursos).
- Se revisaron manifiestos, configuración, rutas de autenticación, reservas, pagos PayPal, acceso nativo y migraciones SQL.
- Se inspeccionó en modo de solo lectura el proyecto Supabase `utnteynziiszmiiksdmy` conectado al proyecto descrito en README.
- No se aplicaron cambios a Supabase ni se desplegó nada en Vercel.
- No se pudo completar `npm ci`: la instalación agotó el tiempo de espera y la caché local de npm estaba vacía. Por tanto, ESLint, TypeScript y `next build` no se pudieron ejecutar en este entorno. No se afirma que el build pase.

## Correcciones adicionales aplicadas en esta copia

- Las respuestas de `/api/booking` y `/api/native/reservation` ahora envían `Cache-Control: private, no-store`, `Pragma: no-cache`, `Referrer-Policy: no-referrer` y `X-Content-Type-Options: nosniff`. Estas rutas entregan o aceptan tokens que funcionan como credenciales de acceso a reservas; evitar cachés compartidas y el envío del referer reduce exposición accidental. Esto no sustituye el rate limit.
- Se corrigió `.gitignore`: ahora permite versionar `.env.example` y `native/.env.example` sin dejar de ignorar los archivos de entorno reales.
- Se actualizó `docs/OPERACION_INICIAL.md` para documentar las migraciones 0013–0016 y advertir sobre la migración adicional registrada en la base activa.

## Corrección aplicada en esta copia

Las instrucciones de base de datos omitían dos migraciones que el propio código y README describían como necesarias:

1. `0015_paypal_subscription_payments.sql`: crea el RPC que registra pagos de membresía de pasarela.
2. `0016_billing_cutoff_day_29.sql`: define el cálculo del periodo de membresía con corte el día 29 y reemplaza la lógica de aplicación del pago.

Se corrigieron `README.md`, `db/LEEME_EJECUCION.md` y `db/ops/99_verificacion.sql` para incluir 0015 y 0016 en orden, y para verificar que existan las funciones principales de esos cambios.

## Estado observado en Supabase

El proyecto está `ACTIVE_HEALTHY`. Su historial contiene estas migraciones:

- `live_security_performance_repairs`
- `reconcile_final_migration_functions`
- `time_off_composite_fk_index`
- `public_availability`
- `align_public_slot_buffers`
- `paypal_subscription_payments`
- `billing_cutoff_day_29`
- `harden_function_search_paths_and_execute_grants`

La última migración (`harden_function_search_paths_and_execute_grants`) no está incluida como archivo SQL en el ZIP recibido. Esto es una diferencia entre el historial de la base y el paquete local: hay que recuperar/añadir su SQL al repositorio para que el proyecto sea reproducible. No se inventó ese SQL.

### Avisos del asesor de Supabase

- Protección de contraseñas filtradas desactivada: conviene activarla en Supabase Auth.
- El asesor marca funciones `SECURITY DEFINER` ejecutables por `anon`/`authenticated`. En la inspección, `get_public_available_slots` está deliberadamente disponible para consultar solo horas libres; `create_business` comprueba `auth.uid()` y los helpers `is_manager`, `is_member`, `is_owner`, `is_superadmin` también filtran por el usuario autenticado. No se revocaron permisos porque eso podría romper reservas, RLS o la app móvil.
- Cuatro tablas con RLS no tienen políticas (`app_errors`, `deletion_requests`, `platform_settings`, `subscription_payment_events`). Esto bloquea acceso directo por Data API y puede ser intencional si se gestionan solo desde servidor privilegiado. Debe confirmarse contra los flujos reales antes de añadir políticas.
- Hay índices que el asesor marca como no usados. No se borraron: el proyecto puede tener poco tráfico y eliminarlos sin métricas de producción sería prematuro.

## Riesgos que requieren trabajo adicional

- No existe un rate limit distribuido confirmado en `/api/booking`, `/api/native/reservation` ni `/api/appointment-payment-proof`. Los topes de comprobantes por reserva limitan algunos abusos, pero no equivalen a un limitador global por IP/token. Se necesita un mecanismo persistente y compartido (por ejemplo, tabla/RPC transaccional o servicio de rate limiting) antes de publicar tráfico abierto; un contador en memoria no sería fiable en serverless.

El informe SQL ya incluido en `db/INFORME_AUDITORIA.md` enumera riesgos que no se deben cambiar a ciegas, entre ellos:

- falta de rate limit/captcha en endpoints públicos de reserva y enlaces con token;
- visibilidad de `appointments.access_token` para miembros del negocio y de `employees.user_id` en la lectura pública;
- falta de protección contra eliminar/degradar al último `owner`;
- normalización de teléfonos;
- dependencia del cron para liberar reservas pendientes vencidas.

Estos puntos requieren decisiones de producto y pruebas de seguridad, no solo cambios mecánicos.

## Vercel y GitHub

- La conexión de Vercel consultada no muestra proyectos Git vinculados al equipo activo; no se pudo verificar un despliegue de CitaFácil RD.
- El repositorio GitHub, según la captura y la consulta de su raíz, contiene los dos ZIP, no los archivos extraídos. Este ZIP corregido sigue siendo una copia local; aún hay que subir sus archivos y carpetas al repositorio.

## Próximos pasos recomendados

1. Subir el contenido extraído de esta versión corregida a GitHub.
2. Recuperar y versionar la migración SQL adicional registrada en Supabase.
3. Instalar dependencias en un entorno con acceso a npm y ejecutar `npm ci`, `npm run lint`, `npm run typecheck` y `npm run build`.
4. Activar protección contra contraseñas filtradas y verificar los flujos reales con cuentas de prueba antes de producción.
