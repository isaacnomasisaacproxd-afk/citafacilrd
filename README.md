# CitaFácilRD

Aplicación web en español para que los negocios publiquen una página de reservas y administren su agenda. Usa Next.js App Router, TypeScript y el proyecto Supabase existente.

## Aplicación móvil nativa

La app instalable de iOS y Android está en [native/](native/README.md), construida en React Native/Expo con TypeScript. Incluye reserva, autenticación, gestión de cita, agenda y verificación de pagos. El panel web conserva la edición completa de catálogo, equipo, horarios y ajustes.

## Requisitos

- Node.js 20.9 o posterior.
- npm 11 recomendado; el lockfile se generó con npm 11.
- Proyecto Supabase con las migraciones `0001`–`0009` y las migraciones adicionales `0013`–`0017` (ver orden de ejecución abajo).

## Configuración local

1. Copia `.env.example` a `.env.local`.
2. Completa la URL y la clave `sb_publishable_...` del proyecto Supabase.
3. Define `SUPABASE_SECRET_KEY` con una clave `sb_secret_...` en el entorno **solo del servidor**. Las acciones de onboarding, reservas, pagos, horarios, aprobación y gestión de citas necesitan esta clave porque los RPC existentes reservan esas funciones a `service_role`.
4. Configura en Supabase Auth el URL del sitio y el callback `/auth/callback` para desarrollo y producción.
5. Instala y ejecuta:

```bash
npm ci
npm run dev
```

Abre `http://localhost:3000`.

## Comandos

```bash
npm run lint
npm run typecheck
npm run build
npm run start
```

## Recorrido inicial

1. Crea una cuenta desde `/registro` y confirma el correo si Auth lo requiere.
2. Inicia sesión, completa el negocio, el primer servicio y el horario en `/onboarding`.
3. Si el proyecto exige aprobación, un operador con el rol de superadmin abre `/platform/negocios` y aprueba la solicitud.
4. Configura más servicios, profesionales, horarios y reglas de reserva desde el panel.
5. Comparte el enlace público `/tu-slug`.

Para crear el primer superadmin consulta [docs/OPERACION_INICIAL.md](docs/OPERACION_INICIAL.md). No existe registro de superadmin desde la interfaz.

## Arquitectura y seguridad

- Lecturas del negocio usan el cliente Supabase con cookies y RLS; las rutas comprueban sesión y pertenencia.
- Operaciones privilegiadas se invocan desde acciones/rutas de servidor. La clave secreta no se usa en componentes ni en variables `NEXT_PUBLIC_*`.
- La disponibilidad pública devuelve solo horas libres y respeta los buffers que también reserva `create_appointment`. La reserva vuelve a validar en servidor y usa clave de idempotencia.
- Los enlaces de autogestión usan el token aleatorio de la cita; las acciones no aceptan el ID de cita como autorización. Las pruebas de transferencia se suben por el servidor a un bucket privado y solo un gerente autenticado obtiene un enlace firmado breve.
- El panel de v1 solo admite owner/admin. No se habilita staff mientras la política actual pueda permitirle ver todas las citas del negocio.
- No se implementa cobro con tarjeta ni envío de recordatorios mediante proveedores externos. Los endpoints públicos de reserva, gestión móvil de reservas y comprobantes requieren `RATE_LIMIT_SECRET` y la migración `0017` para aplicar límites distribuidos; si el límite no puede verificarse, responden 503 en lugar de quedar abiertos.

## Base de datos (Supabase)

Ejecuta los archivos en el SQL Editor de Supabase, uno por uno y en este orden:

1. `db/migrations/0001_init.sql` a `0009_plan_pricing.sql`
2. `db/migrations/0013_public_availability.sql`
3. `db/migrations/0014_align_public_slot_buffers.sql`
4. `db/migrations/0015_paypal_subscription_payments.sql` (necesaria para registrar los pagos de PayPal)
5. `db/migrations/0016_billing_cutoff_day_29.sql` (necesaria para el ciclo de membresía con corte el día 29)
6. `db/migrations/0017_production_hardening.sql` (rate limit y protección del último propietario)
7. `db/ops/98_crear_superadmin.sql` (después de registrarte en la app y poniendo tu correo)
8. `db/ops/97_pg_cron_opcional.sql` (opcional, requiere la extensión `pg_cron`)
9. `db/ops/99_verificacion.sql` (solo lectura; todas las filas deben decir `ok = true`)

`db/ops/00_reset_opcional.sql` es destructivo y solo se usa si la base ya tiene tablas previas. Detalles en `db/LEEME_EJECUCION.md` y `db/INFORME_AUDITORIA.md`.

## Variables de entorno y despliegue

| Variable | Dónde | Notas |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Cliente y servidor | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Cliente y servidor | Clave `sb_publishable_...` |
| `NEXT_PUBLIC_SITE_URL` | Cliente y servidor | URL pública del despliegue |
| `SUPABASE_SECRET_KEY` | **Solo servidor** | Clave `sb_secret_...`; nunca con prefijo `NEXT_PUBLIC_` |
| `RATE_LIMIT_SECRET` | **Solo servidor** | Secreto aleatorio de al menos 32 caracteres (`openssl rand -hex 32`); necesario para el rate limit distribuido. |

Despliegue previsto en Vercel (preset Next.js, raíz `./`) y en Netlify (`netlify.toml`). Tras desplegar, añade la URL real en Supabase → Auth → URL Configuration (Site URL y Redirect URLs).

Proyecto Supabase: `utnteynziiszmiiksdmy` (URL `https://utnteynziiszmiiksdmy.supabase.co`).

URLs de despliegue: _pendientes_.

## Cuentas de cliente y buscador de negocios

- Registro (`/registro`): el usuario elige **Soy cliente** o **Tengo un negocio**. El tipo se guarda en `user_metadata.account_type`. `/registro?tipo=cliente` abre el formulario con la opción de cliente marcada.
- Después de iniciar sesión (o de restablecer la contraseña) el destino depende de la cuenta: con negocio -> `/app`; registrado como negocio pero sin crearlo -> `/onboarding`; resto -> `/cuenta`.
- Panel de cliente: `/cuenta` muestra próximas citas e historial, con enlace a `/reserva/{token}` para ver, cambiar o cancelar. Las citas se asocian por el **correo confirmado** de la cuenta (o `customers.user_id`), por lo que el cliente debe reservar con el mismo correo.
- Buscador público: `/negocios` (acepta `?q=` y `?categoria=`). Solo lista negocios `active`. Es accesible para clientes, visitantes y dueños de negocio (hay un enlace «Explorar negocios» en el panel).

## Asistente web con IA (OpenAI)

El asistente aparece en las páginas públicas de los negocios activos. Responde preguntas sobre catálogo, precios, duración, profesionales, horarios semanales y políticas usando datos actuales de Supabase. Para confirmar una fecha concreta, el cliente debe continuar en el flujo normal de reservas; el asistente no crea, confirma, cambia ni cancela citas.

Variables privadas del servidor en Vercel:
- `OPENAI_CHATBOT_ENABLED` / `OPENAI_CHATBOT_ENABLED_PUBLIC`: interruptores técnicos para mostrar y permitir el asistente.
- `OPENAI_CHATBOT_BILLING_APPROVED`: segunda autorización independiente. Debe ser `true` para permitir llamadas facturables; si falta o es `false`, el widget queda oculto y el endpoint rechaza solicitudes incluso si alguno de los otros interruptores está activado.
- `OPENAI_API_KEY`: clave API de OpenAI. No usar prefijo `NEXT_PUBLIC_`, no subirla a GitHub y no compartirla en el chat.
- `OPENAI_MODEL`: opcional; por defecto `gpt-6-luna`.

El widget informa que los mensajes se procesan con OpenAI. El endpoint aplica límite por IP y consume la cuota mensual del plan mediante `chatbot_consume`. El asistente queda inactivo si falta la clave, si el plan no lo permite o si se agota la cuota. Las llamadas de IA generan consumo en la cuenta de OpenAI cuando la clave está configurada; las pruebas automatizadas de CI no deben enviar solicitudes reales al proveedor.

## Planes y cobro de la membresía (PayPal)

- Página pública de planes: `/planes`. Gestión para el negocio: `/app/suscripcion`.
- Los planes y precios viven en la tabla `subscription_plans` (Gratis, Básico US$15, Pro US$30, Premium US$45 al mes). Se cobra en **USD** con PayPal; el precio en RD$ es solo referencia.
- Elección de plan: tras crear el negocio, el panel redirige a `/elegir-plan` hasta que el dueño escoge un plan de pago o continúa con Gratis.
- Corte de membresía el **día 29** (hora de Santo Domingo; en febrero, el último día del mes): aviso desde el 27, sin periodo de gracia, y el 29 el negocio vuelve a los límites del plan Gratis. Ver migración `0016`.
- Pago mensual manual (sin cobros automáticos): el negocio paga 1, 3, 6 o 12 meses. Al confirmarse, la función `register_gateway_subscription_payment` (migración `0015`) registra el pago y extiende el periodo.
- Flujo: el servidor crea la orden en PayPal -> el cliente aprueba en PayPal -> `/app/suscripcion/paypal/retorno` captura el pago. El webhook `/api/paypal/webhook` (evento `PAYMENT.CAPTURE.COMPLETED`) actúa como respaldo si el cliente cierra la pestaña.
- Variables: `PAYPAL_ENV` (`live` o `sandbox`), `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` (solo servidor) y `PAYPAL_WEBHOOK_ID`.
- Transferencia bancaria: si se configuran `platform_settings.bank_instructions`, el panel muestra el formulario para reportarla y un superadmin la verifica.

## Cumplimiento legal (revisión del 2 de diciembre de 2026)

| Punto | Estado | Dónde |
|---|---|---|
| Verificación de edad al registrarse (COPPA, mínimo 13 años) | Implementado. Se pide la fecha de nacimiento, se valida en el servidor, no se guarda (solo `age_verified_at`) y los menores quedan bloqueados 24 h con una cookie. | `src/lib/actions/auth.ts`, `src/components/auth/register-form.tsx` |
| Fuentes alojadas en el servidor | Ya cumplía: la app usa solo fuentes del sistema y no carga recursos externos. | `src/app/globals.css` |
| Grabación de sesiones desactivada | Ya cumplía: no existe ninguna herramienta de analítica ni de grabación. Si se añade una, debe iniciar desactivada y enmascarar todos los campos. | n/a |
| Enlace de baja y dirección postal en emails de marketing | No aplica hoy: la app no envía emails de marketing (los correos de Supabase Auth son transaccionales). Antes de enviar campañas, añadir enlace de baja y dirección postal. | n/a |
| Condiciones de renovación y cancelación junto al botón de pago | Implementado. | `src/components/billing/renewal-terms.tsx`, `/elegir-plan`, `/app/suscripcion` |
| Página del agente DMCA | Implementada en `/dmca`. Los datos del agente salen de `DMCA_AGENT_*`; falta registrarlo en https://dmca.copyright.gov. | `src/app/dmca/page.tsx` |

## Estado del proyecto

Aplicación en desarrollo. El estado de compilación y el estado real de las migraciones deben comprobarse en el entorno donde se instale/despliegue; esta copia del ZIP no incluye resultados verificables de una ejecución reciente. Configura `SUPABASE_SECRET_KEY` únicamente en el servidor para habilitar operaciones privilegiadas y recorre los flujos reales con cuentas de prueba. La guía de operaciones documenta la puesta en marcha y los límites conocidos.
