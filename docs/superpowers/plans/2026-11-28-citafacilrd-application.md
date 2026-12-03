# Plan de implementación de CitaFácilRD

> **Para agentes de implementación:** subhabilidad requerida: usar `superpowers:subagent-driven-development` (recomendado) o `superpowers:executing-plans` para implementar este plan tarea por tarea. Marcar los pasos con casillas y revisar cada entrega.

**Objetivo:** construir una app nativa iOS/Android y un panel web complementario en español para que clientes reserven en páginas públicas de negocios y para que propietarios/administradores operen su agenda desde un panel privado conectado al Supabase existente.

**Arquitectura:** React Native/Expo con TypeScript para iOS/Android, más Next.js App Router con TypeScript estricto como panel web y servidor API. Supabase SSR maneja las sesiones y las lecturas respetan RLS; las operaciones que la base reserva a `service_role` pasan por acciones/rutas de servidor que validan primero al usuario y su permiso. Una RPC nueva de solo disponibilidad devuelve únicamente horas libres y no expone datos de citas o clientes.

**Stack:** Expo SDK 58 + React Native + TypeScript para móvil; Next.js + React + TypeScript, `@supabase/ssr`, `@supabase/supabase-js`, Tailwind CSS, Zod, React Hook Form y utilidades de zona horaria. Confirmar versiones y patrones en la documentación oficial actual al comenzar; fijar versiones y guardar lockfile.

**Diseño aprobado:** `docs/superpowers/specs/2026-11-28-citafacilrd-app-design.md`

## Restricciones globales

- Las páginas públicas se abrirán por enlace/slug del negocio; no habrá directorio global en v1.
- Formato dominicano: zona horaria predeterminada `America/Santo_Domingo` y moneda `DOP`.
- El panel de negocio será solo para roles `owner` y `admin`; no habilitar inicio de sesión `staff` hasta que RLS limite su acceso a las citas asignadas.
- RLS y los RPCs existentes son la autoridad de acceso y de las reglas de negocio.
- La clave `service_role` y cualquier secreto nunca se expondrán al cliente ni usarán en variables `NEXT_PUBLIC_*`.
- No asignar `superadmin` automáticamente durante el registro.
- No rerunear las migraciones 0001–0009 sobre la base existente; 0010–0012 ya están aplicadas. Las nuevas migraciones deben ser aditivas y mantenerse en el proyecto.
- No incluye app móvil nativa, marketplace, mensajería externa ni cobros con tarjeta.

## Enfoque de archivos

Crear una aplicación nueva en la raíz de `work/CitaFacilRD-app`. Mantener los archivos de rutas pequeños y delegar UI y lógica a módulos por función.

- `src/app/`: rutas públicas, autenticación, panel y operador de plataforma.
- `src/components/`: componentes visuales compartidos, formularios, navegación, estados y avisos.
- `src/features/booking/`: página pública, disponibilidad, confirmación y administración segura de una reserva.
- `src/features/dashboard/`: agenda, servicios, empleados, horarios, pagos y ajustes.
- `src/features/onboarding/`: captura y validación de configuración inicial.
- `src/lib/supabase/`: clientes browser, server y admin, tipos generados.
- `src/lib/auth/`: usuario actual y verificaciones de rol/pertenencia.
- `src/lib/actions/`: acciones de servidor con autorización y validación.
- `db/migrations/0013_public_availability.sql`: RPC de disponibilidad que devuelve solo horas libres.
- `docs/OPERACION_INICIAL.md`: configuración, primera cuenta superadmin, aprobación de negocio, despliegue y secretos.

## Puntos de revisión prioritarios

1. **Fecha/hora local y límites del día:** la fecha seleccionada debe convertirse con la zona horaria del negocio y los inicios deben respetar duración, preparación, buffers y horario laboral. Verificar el cálculo en la pantalla de reserva y el SQL de la RPC.
2. **Carrera entre ver y tomar un horario:** si otro cliente reserva el espacio antes del envío, la creación debe usar `create_appointment`, mostrar “ese horario ya no está disponible” y evitar exponer detalles de la cita ajena. Verificar la respuesta en la ruta de reserva.
3. **Estado del negocio y visibilidad pública:** solo negocios activos deben mostrar servicios y permitir reservar; pendientes/suspendidos muestran un estado neutral sin filtrar datos privados. Verificar página pública y RPC.
4. **Token de autogestión de reserva:** cancelación/reprogramación y comprobante de transferencia deben pasar por los RPCs de cliente; no aceptar ID de cita como autorización. Verificar rutas de confirmación y acciones.
5. **Identidad y privilegios:** impedir que staff, usuarios ajenos o sesión expirada ejecuten acciones de gerente/superadmin; resolver al actor desde la sesión verificada, nunca del formulario. Verificar guardas y acciones antes de invocar RPCs de servidor.

---

### Tarea 1: Fundamentos de la aplicación y sistema visual

**Archivos:**
- Crear: `package.json`, lockfile, `tsconfig.json`, configuración de Next/Tailwind/ESLint y `.gitignore`
- Crear: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/loading.tsx`
- Crear: `src/components/ui/` para botones, campos, tarjetas, diálogos, etiquetas, aviso y esqueleto
- Crear: `src/lib/format.ts`

**Interfaces:**
- Produce: tipografía, colores/tokens y componentes UI reutilizables; formateadores `formatDop(amount: number): string` y `formatBusinessTime(instant: string, timezone: string): string`.
- La página raíz presenta el producto y dirige a registro; el acceso a un negocio ocurre por su enlace/slug.

- [ ] Confirmar runtime Node disponible y consultar documentación vigente de Next.js/Supabase; crear el scaffold y fijar dependencias compatibles con TypeScript estricto.
- [ ] Implementar layout, navegación visual, metadatos en español, estilos responsivos y componentes compartidos con foco visible y etiquetas accesibles.
- [ ] Configurar scripts `lint`, `typecheck` y `build`; ejecutar los tres y corregir errores de configuración.
- [ ] Comprobar manualmente que raíz, carga, error y no encontrado renderizan sin env vars Supabase.

### Tarea 2: Conexión Supabase, autenticación, onboarding y aprobación inicial

**Archivos:**
- Crear: `src/lib/supabase/browser.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`, `src/lib/supabase/database.types.ts`
- Crear: `src/lib/auth/guards.ts`, `src/lib/actions/auth.ts`, `src/lib/actions/onboarding.ts`
- Crear: rutas `/login`, `/registro`, callback/restablecer contraseña, `/onboarding`, `/app`
- Crear: `src/features/onboarding/` y `src/features/dashboard/shell.tsx`
- Crear: ruta protegida `/platform/negocios` para aprobar/rechazar negocios pendientes
- Crear: `docs/OPERACION_INICIAL.md`, `.env.example`

**Interfaces:**
- Produce: `requireUser(): Promise<{ id: string; email: string }>`, `requireBusinessManager(businessId: string): Promise<User>`, `requireSuperadmin(): Promise<User>`.
- Produce: `onboardBusiness(input: OnboardingInput): Promise<{ businessId: string; status: "pending" | "active" }>`; toma el ID únicamente de la sesión verificada, valida con Zod y llama `onboard_business` usando el cliente server-only.
- Produce: `updateBusinessStatus(businessId: string, status: "active" | "suspended", reason?: string): Promise<void>`; verifica `is_superadmin()` con el cliente de usuario antes de invocar `admin_set_business_status`.

- [ ] Generar tipos TypeScript desde el esquema Supabase activo y revisar que coincidan con migraciones 0001–0012.
- [ ] Crear cliente browser con clave pública y cliente server con cookies siguiendo la documentación vigente de Supabase SSR; aislar cliente service-role en un módulo server-only que falla al importarse en cliente.
- [ ] Implementar registro, inicio/cierre de sesión, callback y recuperación de contraseña con formularios validados y errores en español.
- [ ] Implementar guardas de sesión y rol; nunca confiar en `user_id`, `p_actor` ni `business_id` sensibles enviados sin verificar.
- [ ] Implementar onboarding como acción de servidor: validar sesión autenticada, construir `p_user_id` a partir de esa sesión y llamar el RPC de servicio `onboard_business`; presentar la espera de aprobación si el negocio queda pendiente.
- [ ] Implementar panel mínimo `/platform/negocios` únicamente para superadmin con `admin_set_business_status`. No registrar ni asignar superadmin desde la app.
- [ ] Escribir guía para registrar la primera cuenta y ejecutar `98_crear_superadmin.sql` con el correo autorizado, activar variables y aprobar el primer negocio.
- [ ] Ejecutar `npm run lint`, `npm run typecheck` y `npm run build`; comprobar manualmente denegación de rutas sin sesión y mostrar onboarding después del registro.

### Tarea 3: Disponibilidad segura, reservas públicas y autogestión del cliente

**Archivos:**
- Crear: `db/migrations/0013_public_availability.sql`
- Crear: `src/lib/actions/public-booking.ts`, `src/lib/booking/slots.ts`, `src/lib/booking/errors.ts`
- Crear: `src/app/[slug]/page.tsx`, `src/app/[slug]/reservar/page.tsx`, `src/app/api/booking/route.ts`
- Crear: `src/app/reserva/[token]/page.tsx`, `src/lib/actions/customer-appointment.ts`, `src/features/booking/`

**Interfaces:**
- SQL RPC: `get_public_available_slots(p_business_slug text, p_service_id uuid, p_employee_id uuid, p_local_date date) returns table(slot_start timestamptz)`. Solo devuelve horarios libres; valida estado activo, servicio/empleado relacionados, límites de reserva, horario laboral, ausencias, duración/preparación/buffer, reservas vigentes y expiración de retenciones.
- Produce: `getAvailableSlots(input: SlotQuery): Promise<string[]>`; nunca devuelve reservas ni datos de cliente.
- Produce: `createPublicBooking(input: BookingInput): Promise<{ token: string; startsAt: string; endsAt: string; businessName: string }>`; vuelve a validar en servidor, crea clave de idempotencia y llama `create_appointment`; devuelve solo los campos necesarios al cliente.
- Produce: `manageCustomerBooking(token: string, action: CustomerBookingAction): Promise<CustomerBookingResult>`; usa exclusivamente `customer_cancel_appointment`, `customer_reschedule_appointment` y `submit_transfer_reference`.

- [ ] Crear migración aditiva 0013 para la RPC de disponibilidad con `SECURITY DEFINER`, `search_path` fijado, chequeos acotados de fecha/negocio y permisos mínimos para `anon` y `authenticated`; no devolver información de citas o clientes.
- [ ] Revisar el SQL contra las columnas y estados reales; aplicar la migración de forma controlada y confirmar que retorna solo `slot_start` para un negocio activo.
- [ ] Implementar selector público de servicio, empleado, fecha y hora usando zona del negocio, moneda DOP, validación y estados vacíos/carga/error.
- [ ] Implementar envío del booking por ruta de servidor: validar entrada, verificar negocio/servicio/empleado activos, llamar RPC service-role solo desde servidor e interpretar conflictos/idempotencia.
- [ ] Implementar confirmación con token de acceso y rutas de cancelación/reprogramación/transferencia que no acepten un ID como autorización.
- [ ] Ejecutar lint/typecheck/build y revisión manual del flujo completo, errores de horario tomado y comportamiento con negocio pendiente/suspendido.

### Tarea 4: Panel de negocio — agenda, estados y pagos

**Archivos:**
- Crear: `src/app/app/agenda/page.tsx`, `src/app/app/citas/[id]/page.tsx`
- Crear: `src/features/dashboard/appointments/`
- Crear: `src/lib/actions/appointments.ts`, `src/lib/actions/payments.ts`

**Interfaces:**
- Produce: `listAppointments(businessId: string, from: string, to: string): Promise<AppointmentSummary[]>`; cliente de usuario con RLS y filtro de rango acotado.
- Produce: `changeAppointmentStatus(input: { appointmentId: string; to: AppointmentStatus; reason?: string }): Promise<void>`; valida gerencia del negocio y usa `change_appointment_status`.
- Produce: `rescheduleAppointment(input: { appointmentId: string; newStart: string; newEmployeeId: string | null; reason?: string }): Promise<void>`; valida gerencia y usa `reschedule_appointment`.
- Produce: `recordPayment(input: PaymentInput): Promise<PaymentSummary>` y `verifyPayment(input: { paymentId: string; approve: boolean }): Promise<void>`; ambos requieren `requireBusinessManager` y usan actor derivado de sesión.

- [ ] Crear agenda diaria/semanal/lista con navegación por fechas, zona del negocio, cliente, empleado, servicio, estado y acciones disponibles según estado.
- [ ] Implementar detalle y transiciones permitidas; ejecutar mutaciones por RPC de servidor, nunca update directo a citas/pagos.
- [ ] Implementar registrar/verificar/rechazar pagos y revisar estados de depósitos; mantener evidencia privada de comprobante y no exponer rutas de Storage.
- [ ] Aplicar filtros por negocio y rango; gestionar errores de permiso, cita pasada, conflicto y pago no verificable con mensajes útiles.
- [ ] Ejecutar lint/typecheck/build y revisar manualmente roles owner/admin frente a sesión expirada y cuenta sin membresía.

### Tarea 5: Panel de negocio — servicios, personal, horarios y ajustes

**Archivos:**
- Crear: `src/app/app/servicios/page.tsx`, `src/app/app/equipo/page.tsx`, `src/app/app/horarios/page.tsx`, `src/app/app/configuracion/page.tsx`
- Crear: `src/features/dashboard/services/`, `src/features/dashboard/team/`, `src/features/dashboard/settings/`
- Crear: `src/lib/actions/catalog.ts`, `src/lib/actions/working-hours.ts`, `src/lib/actions/business-settings.ts`

**Interfaces:**
- Produce: acciones validadas para crear/editar/desactivar servicio y empleado, usando RLS o RPC de gerente conforme a las políticas actuales.
- Produce: `replaceEmployeeHours(input: { employeeId: string; segments: WorkingHourSegment[] }): Promise<void>`; usa `replace_working_hours`.
- Produce: `setEmployeeServices(input: { employeeId: string; serviceIds: string[] }): Promise<void>`; usa `set_employee_services`.
- Produce: `updateBusinessSettings(input: BusinessSettingsInput): Promise<void>`; cliente server autenticado y RLS owner/admin.

- [ ] Crear formularios para catálogo con precio, duración, preparación y depósito; mostrar límites del plan disponible sin crear pagos con tarjeta.
- [ ] Crear gestión de empleados, relación con servicios, activación/desactivación y límite del plan.
- [ ] Crear edición de horario por día y ausencias; rechazar solapamientos usando la validación del RPC de reemplazo.
- [ ] Crear datos públicos del negocio y ajustes de reservas, depósitos, efectivo/transferencia, avisos y formato horario.
- [ ] Ejecutar lint/typecheck/build y revisar en móvil los formularios largos, errores de validación, errores de RLS y mensajes de éxito.

### Tarea 6: Terminación, documentación y pase de entrega

**Archivos:**
- Modificar: pantallas previas para unificar responsive, accesibilidad y estados de operación
- Crear: `README.md`, `.env.example` y documentación final de configuración/despliegue
- Crear: guía corta de resolución de errores comunes de Auth y Supabase

- [ ] Revisar cobertura de cada criterio del diseño: recorrido público, onboarding, panel por negocio, español, DOP, zona horaria, errores, móvil y seguridad.
- [ ] Ejecutar `npm run lint`, `npm run typecheck` y `npm run build`; no imprimir ni compartir valores de entorno.
- [ ] Revisar que no haya clave service-role en cliente, archivos `NEXT_PUBLIC_*`, logs ni páginas de error.
- [ ] Comprobar manualmente rutas públicas para negocio inexistente, inactivo y activo; registro/onboarding, aprobación superadmin, reserva, gestión por token y panel.
- [ ] Dejar en README el estado real de lo implementado, instalación local, variables necesarias, procedimiento de primera cuenta y despliegue.

---

## Revisión del plan

- **Cobertura:** landing, enlace público, reserva, token cliente, autenticación, onboarding, panel, catálogo, empleados, horarios, ajustes, pagos, aprobación de negocio, permisos, accesibilidad básica y documentación quedan asignados a tareas.
- **Interfaces:** los contratos compartidos de autorización, disponibilidad, reserva y acciones del panel se definen en las tareas que los producen.
- **Límite de seguridad:** mutaciones service-role solo en servidor con sesión/pertenencia verificada; operaciones públicas devuelven campos mínimos.
- **Límite del entorno:** no hay Node/npm en el PATH observado al redactar este plan. Antes de scaffolding se deberá habilitar un runtime Node compatible y acceso al registro de paquetes; si ese entorno no está disponible, detenerse y pedir el acceso concreto requerido.
- **Migraciones:** el proyecto de producción está vacío de usuarios y datos, pero tiene el esquema 0001–0012. La migración 0013 debe ser aditiva, verificada localmente en SQL y aplicada al proyecto activo solo como parte de la tarea autorizada, sin reset ni recreación de tablas.


### Tarea 7: Cliente nativo iOS y Android

**Archivos:** `native/App.tsx`, `native/src/lib/supabase.ts`, `native/app.json`, API segura `/api/native/*`, guía y perfiles EAS.

- [x] Crear app React Native/Expo TypeScript con identidad CitaFácilRD, configuración de enlaces profundos y perfiles EAS.
- [x] Implementar autenticación, onboarding, disponibilidad y reserva, consulta/cancelación/reprogramación, comprobante privado, agenda y verificación de pagos.
- [x] Añadir rutas server-only que verifican JWT y membresía antes de usar operaciones service-role.
- [x] Generar bundle Expo para Android e iOS y pasar TypeScript con dependencias compatibles con SDK 58.
- [ ] Completar flujo en dispositivos, cuentas de tiendas y firma/distribución EAS cuando el usuario aporte las cuentas/dominios de producción.
