# Informe de auditoría — CitaFácil RD (migraciones 0001–0009)

**Alcance:** 10 archivos (2 394 líneas SQL). **Método:** lectura completa + verificadores estáticos. **No ejecutado** en un motor real.
**No recibido / no revisado:** código del frontend, rutas de servidor, Edge Functions, configuración de Auth.

## Hallazgos corregidos
| # | Sev. | Archivo | Problema | Corrección |
|---|---|---|---|---|
| 1 | Alta | 0001 | Un `admin` podía ascenderse a `owner`, crear owners o borrar al owner (política `for all` en `business_members`). | Políticas separadas; filas `owner` solo las toca un owner (`is_owner`). |
| 2 | Alta | 0001 | Managers podían `UPDATE` directo en `appointments`: confirmar sin anticipo verificado, saltarse validaciones de horario/plan. | Sin escritura directa; todo por RPC con reglas. |
| 3 | Alta | 0001 | Managers podían insertar/editar `payments` (pagos "verificados", importes) sin pasar por `record_payment`/`verify_payment` ni auditoría. | Sin escritura directa; solo RPC. |
| 4 | Media | todos | 42 funciones `SECURITY DEFINER` con `search_path = public` (pg_temp implícito primero → sombreado por tablas temporales). | `public, pg_temp` en todas. |
| 5 | Media | 0007 | Tras vencer/cambiar de plan, **cualquier** `UPDATE ... active` a un empleado ya activo fallaba con `limite_empleados_plan` (contradice "nunca se bloquea lo existente"). | No se re-cuenta a quien ya estaba activo en ese negocio. |
| 6 | Media | 0006 | Avisos con 5 intentos quedaban `queued` para siempre. | `claim_notifications` los marca `failed`. |
| 7 | Media | 0001 | `time_off.employee_id` podía apuntar a un empleado de otro negocio. | FK compuesta `(employee_id, business_id)`. |
| 8 | Media | 0001 | Un manager podía borrar `business_settings` → toda reserva fallaba (`negocio_sin_configuracion`). | Solo insert/update. |
| 9 | Media | 0001/0002 | Zona horaria inválida (editable por managers) rompía reservas; `NULL` en onboarding violaba `NOT NULL`. | Trigger de validación + `coalesce` + validación en `create_business`. |
| 10 | Media | 0001 | `create_business` no creaba suscripción (distinto de `onboard_business`) y devolvía errores crudos. | Plan Gratis por defecto, `slug_en_uso`. |
| 11 | Media | 0001 | Usuarios ya existentes en `auth.users` quedaban sin perfil (el trigger solo cubre altas nuevas). | Backfill idempotente. |
| 12 | Media | 0004/0005/0006 | Reintento con la misma clave de idempotencia podía devolver el pago de **otra** cita. | Se verifica que sea la misma cita (`clave_idempotencia_en_uso`). |
| 13 | Media | 0005 | `proof_path` lo envía el cliente sin validar (rutas absolutas, `..`). | Validación de ruta. |
| 14 | Media | 0005 | Si el bucket `payment-proofs` ya existía público, `on conflict do nothing` lo dejaba público. | `do update set public = false`. |
| 15 | Baja | 0005 | Se podía reprogramar una reserva pendiente con plazo de pago vencido. | `reserva_expirada`. |
| 16 | Baja | 0005/0006 | Tokens mal formados llegaban a consulta. | Validación de formato (64 hex). |
| 17 | Baja | 0004 | `replace_working_hours` aceptaba tramos solapados. | `horarios_solapados`. |
| 18 | Baja | 0001/0002/0004/0007 | Entradas nulas/vacías (fecha, idempotency key, email, `p_data`, `p_active`) daban errores opacos; dos `onboard_business` simultáneos podían crear 2 negocios. | Validaciones y `pg_advisory_xact_lock`. |
| 19 | Baja | 0001 | Funciones de trigger invocables desde la API. | `revoke` a anon/authenticated. |
| 20 | Baja | 0001 | Faltaban índices en FK usadas por cascadas. | 5 índices. |
| 21 | Baja | 0002–0008 | Sin transacción explícita / `0007` no re-ejecutable (`platform_settings`, columnas). | `begin/commit`, `on conflict`, `if not exists`. |

## Riesgos conocidos NO modificados (decisión tuya)
- **`appointments.access_token` es legible por los miembros del negocio** (RLS de lectura). Restringir la columna rompería cualquier `select *`
  del frontend. Recomendado: que tu app nunca lo pida ni lo muestre al personal.
- **Teléfonos sin normalizar**: "809-555-1234" y "8095551234" crean dos clientes. Conviene normalizar en servidor Y en BD a la vez.
- **El reservante público puede renombrar** un cliente existente con el mismo teléfono (`create_appointment`).
- **`employees.user_id` es visible a anónimos** en empleados activos (política de lectura pública).
- **No hay protección contra borrar/degradar al último `owner`.**
- **Liberación de reservas vencidas** depende del cron (`97_pg_cron_opcional.sql`) o de tu servidor.
- **Cambio de plan por pago** reinicia el periodo y no abona los días restantes del plan anterior (regla de negocio).
- Un admin puede reprogramar citas al pasado (útil para corregir registros; decide si lo quieres bloquear).
