# Operación inicial de CitaFácilRD

## 1. Preparar Supabase

El proyecto activo debe contener el esquema existente y las migraciones aditivas `0013_public_availability.sql`, `0014_align_public_slot_buffers.sql`, `0015_paypal_subscription_payments.sql` y `0016_billing_cutoff_day_29.sql` y `0017_production_hardening.sql`, en ese orden. La 0017 agrega limitación de solicitudes pública distribuida y evita eliminar/degradar al último propietario. La 0014 alinea la consulta pública de disponibilidad con los minutos de preparación y buffer que usa la creación de citas; la 0015 registra pagos de membresía de PayPal y la 0016 aplica el corte de facturación del día 29. No vuelvas a ejecutar las migraciones iniciales sobre un proyecto que ya tiene tablas. Antes de ejecutar una migración, compara el historial real de Supabase: la base conectada registra además una migración `harden_function_search_paths_and_execute_grants` cuyo SQL no está incluido en este ZIP; no la reconstruyas ni la reemplaces a ciegas.

En Supabase Auth:

- Configura el URL del sitio de producción.
- Agrega como Redirect URL el callback `/auth/callback` para los dominios permitidos.
- Para local, permite `http://localhost:3000/auth/callback`.
- Decide si los usuarios deben confirmar el correo. Con confirmación activa, el usuario confirma antes de completar el onboarding.

## 2. Variables de entorno

Configura en `.env.local` (desarrollo) y en el gestor de secretos del proveedor (producción):

| Variable | Uso | Exposición |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto | Navegador |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública/publishable | Navegador |
| `NEXT_PUBLIC_SITE_URL` | URL canónica para callbacks | Navegador |
| `SUPABASE_SECRET_KEY` | RPCs privilegiados en servidor | **Solo servidor** |
| `RATE_LIMIT_SECRET` | HMAC de IP para rate limit distribuido (32 bytes aleatorios o más) | **Solo servidor** |

Usa una clave `sb_secret_...` moderna o la `service_role` si el proyecto todavía no tiene claves secretas nuevas. Nunca nombres la variable `NEXT_PUBLIC_SUPABASE_SECRET_KEY` ni la incluyas en código cliente, logs, capturas o commits.

## 3. Crear al primer superadmin

1. Registra y confirma la cuenta autorizada como primer operador.
2. En SQL Editor de Supabase, ejecuta el script de promoción provisto en el paquete de migraciones: `98_crear_superadmin.sql`.
3. Sustituye únicamente el correo de ejemplo por el correo exacto de la cuenta autorizada y revisa el resultado de la consulta antes de continuar.
4. Inicia sesión y abre `/platform/negocios` para aprobar negocios nuevos.

Si el paquete no contiene ese script, revisa la migración que define `platform_role` y usa el procedimiento de administración aprobado del proyecto. No habilites una pantalla pública para promover usuarios.

## 4. Incorporar el primer negocio

1. El dueño crea una cuenta en `/registro` y confirma el correo.
2. Completa `/onboarding`: slug del enlace, categoría, teléfono, dirección, servicio, precio, duración, profesional y días/horas de apertura.
3. Si el negocio queda pendiente, un superadmin lo aprueba.
4. El dueño inicia sesión en `/app`, revisa el perfil y añade servicios/equipo/horarios adicionales.
5. Comparte `https://tu-dominio/slug` con clientes.

## 5. Despliegue y revisión de operación

- Define todas las variables de entorno por separado en preview y producción.
- Agrega cada URL de callback de preview/producción en Supabase Auth.
- Usa HTTPS en producción y limita los dominios de redirect de Auth.
- Después del despliegue verifica registro, recuperación de contraseña, aprobación, una reserva, cancelación por token y una mutación de agenda con una cuenta de prueba.
- Los pagos en efectivo/local se registran desde el panel. Si el negocio habilita transferencias, el cliente puede subir PNG o JPG de hasta 3 MB desde el enlace privado de su reserva; esto coincide con el límite y los formatos permitidos en el bucket privado `payment-proofs`. Solo el servidor carga o entrega los archivos. La API limita a diez los objetos no vinculados por reserva, elimina huérfanos mayores de 24 horas al recibir otra carga y limita a diez los reportes por reserva en una hora, además de comprobar que no haya cinco pagos pendientes. Conserva un archivo cuando la respuesta del RPC sea ambigua para no perder un comprobante ya registrado. Configura `SUPABASE_SECRET_KEY` para habilitar estas rutas privilegiadas y `RATE_LIMIT_SECRET` (32 bytes aleatorios o más) para activar el limitador distribuido añadido en la migración 0017. Si el secreto o la función RPC faltan, las rutas públicas responden 503 por seguridad.

## Límites conocidos de esta entrega

- La aplicación solo muestra el primer negocio owner/admin de la cuenta en el panel; la selección entre varios negocios queda pendiente.
- El panel no ofrece acceso staff.
- Si `SUPABASE_SECRET_KEY` falta, se bloquean de forma segura las rutas privilegiadas; registro/lectura pública y los componentes no deben intentar sustituirla por la clave publishable.
- No hay proveedor de correo/WhatsApp/SMS adicional ni cobro con tarjeta integrado.

## App nativa

Para instalar y compilar el cliente iOS/Android, sigue `native/README.md`. Añade `citafacilrd://auth/callback` a las URL permitidas de Supabase Auth. La app móvil solo lleva URL y clave publishable; conserva `SUPABASE_SECRET_KEY` exclusivamente en el servidor Next.js desplegado.
