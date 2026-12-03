# CitaFácil RD — Migraciones finales (guía de ejecución)

> **Estado de verificación:** revisión estática completa (lectura línea a línea + verificadores automáticos de
> balance de bloques, firmas de funciones, políticas/triggers duplicados y permisos).
> Las migraciones 0001–0016 se revisaron estáticamente; la migración 0017 se validó dentro de una transacción revertida en el proyecto conectado. No se aplicaron cambios persistentes. Por eso el paso final (`99_verificacion.sql`)
> es obligatorio: confirma en TU base lo que aquí solo se revisó a mano.

## Antes de empezar
1. **Haz un respaldo** (Supabase → Database → Backups) aunque la base sea nueva.
2. Requiere **PostgreSQL 15+** (cualquier proyecto Supabase actual).
3. Ejecuta cada archivo de migración en **SQL Editor**, **uno por uno, en orden**, y espera a ver "Success" antes de pasar al siguiente. No vuelvas a ejecutar migraciones iniciales en una base que ya tenga el esquema creado.
   Cada archivo es una transacción: si falla, no deja nada a medias.

## Orden de ejecución
| Paso | Archivo | Qué hace |
|---|---|---|
| 1 | `00_reset_opcional.sql` | **OPCIONAL y DESTRUCTIVO.** Úsalo si tu base ya tiene las 6 tablas preexistentes (el `0001` se detiene si las encuentra). Pide confirmación editando una línea. |
| 2 | `0001_init.sql` | Esquema base, ENUMs, RLS, reservas seguras, backfill de usuarios. |
| 3 | `0002` … `0009` | En orden numérico. |
| 4 | `0013_public_availability.sql` y `0014_align_public_slot_buffers.sql` | Disponibilidad pública segura y alineación de buffers con la creación de citas. |
| 5 | `0015_paypal_subscription_payments.sql` | Registro idempotente de pagos de membresía de pasarela (necesaria para PayPal). |
| 6 | `0016_billing_cutoff_day_29.sql` | Ciclo de membresía con corte el día 29. |
| 7 | `0017_production_hardening.sql` | Rate limit distribuido y protección del último propietario. |
| 8 | `98_crear_superadmin.sql` | Primero **regístrate en tu app**, luego pon tu correo y ejecútalo. |
| 9 | `97_pg_cron_opcional.sql` | Recomendado: libera cada minuto las reservas con pago vencido. Activa antes `pg_cron` en Database → Extensions. |
| 10 | `99_verificacion.sql` | Solo lectura. **Todas las filas deben decir `ok = true`.** |

Si `0001` aborta con *"Ya existen tablas de CitaFácil"*: confirma que no necesitas esos datos y ejecuta `00_reset_opcional.sql`
(cambiando `'NO'` por `'SI_BORRAR_TODO'`). Los usuarios de `auth.users` **no** se borran; el `0001` les recrea su perfil.

## Cambios que afectan a tu frontend / servidor (léelos)
1. **Ya no se puede escribir directamente en `appointments` ni `payments` con el cliente de Supabase** (insert/update/delete).
   Usa las funciones RPC con `service_role` desde tu servidor: `create_appointment`, `change_appointment_status`,
   `reschedule_appointment`, `record_payment`, `verify_payment`, `customer_*`. Motivo: un `update` directo permitía confirmar
   una cita sin anticipo verificado o crear pagos "verificados". *Lectura (select) sigue funcionando igual.*
   Si tu código actual hace esas escrituras directas, avísame y lo migro a RPC (no conviene reabrir el permiso).
2. **`business_members`**: un `admin` ya no puede crear/editar/borrar propietarios ni ascenderse. Solo un `owner`.
3. **`business_settings`**: los managers pueden insertar/actualizar, ya no borrar la fila.
4. **`time_off.employee_id`** debe pertenecer al mismo negocio (clave foránea compuesta).
5. **Códigos de error nuevos** que tu app debería traducir: `datos_requeridos`, `idempotency_key_requerida`, `correo_invalido`,
   `zona_horaria_invalida`, `slug_en_uso` (también en `create_business`), `datos_invalidos`, `clave_idempotencia_en_uso`,
   `ruta_comprobante_invalida`, `reserva_expirada`, `horarios_solapados`, `nuevo_horario_requerido`, `negocio_no_existe`.
6. **`claim_notifications`** ahora marca `failed` los avisos que agotaron 5 intentos (antes quedaban `queued` para siempre).

## Checklist de lanzamiento fuera del SQL (Supabase / Vercel)
- Auth → **URL Configuration**: Site URL y Redirect URLs con tu dominio real.
- Auth → **SMTP propio** (el SMTP por defecto de Supabase tiene un límite muy bajo y no es para producción).
- Auth → activar **confirmación de correo** y la protección de **contraseñas filtradas** si tu plan la incluye.
- La `service_role key` **solo** en variables de entorno del servidor (Vercel), **nunca** en el navegador ni con prefijo `NEXT_PUBLIC_`.
- **Rate limit / captcha** en los endpoints públicos de reserva y de enlaces con token.
- Database → **Advisors (Security y Performance)**: ejecútalo tras migrar y revisa avisos.
- Activa **PITR/backups** antes de recibir clientes reales.
- Define en el panel de superadmin los textos bancarios (`platform_settings`) y revisa los límites de planes (Básico 2 empleados / 150 citas son provisionales).
