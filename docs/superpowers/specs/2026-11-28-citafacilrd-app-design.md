# CitaFácilRD — Diseño de la aplicación

Fecha: 2026-11-28  
Estado: aprobado por el usuario el 2026-11-28

## Intención

Construir CitaFácilRD como una aplicación web profesional para que los clientes reserven citas con negocios de servicios y para que cada negocio administre su operación diaria. La base Supabase existente ya contiene las migraciones 0001–0012; esta aplicación debe integrarse con esas tablas, políticas RLS y funciones RPC en lugar de duplicar reglas en el navegador.

## Cambio de plataforma aprobado el 2026-11-28

Tras revisar el primer plan web, el usuario indicó explícitamente que quería una app nativa y eligió React Native para iOS y Android. Esta instrucción más reciente actualiza la propuesta web-only: la app móvil Expo/TypeScript será el producto móvil principal; Next.js queda como panel web complementario y servidor confiable para operaciones que requieren la clave de servicio.

## Usuarios y objetivos

- **Cliente:** descubrir una página de negocio, elegir servicio, empleado (si corresponde), fecha y hora, reservar y consultar/reprogramar/cancelar su cita con el mecanismo previsto por la base.
- **Dueño/gerente:** iniciar sesión, completar configuración del negocio, gestionar citas, servicios, empleados, horarios, días no laborables y pagos dentro de sus permisos.
- **Empleado:** acceder solamente a la información y acciones permitidas por su membresía.
- **Operador de plataforma:** administrar los negocios y suscripciones mediante las operaciones privilegiadas ya definidas, sin exponer secretos administrativos al navegador.

Éxito para la primera versión: un negocio puede configurar su oferta y horarios, publicar su página y recibir una reserva válida; el equipo puede administrarla con permisos restringidos por negocio.

## Alcance propuesto

Incluye:

- Sitio público en español, adaptable a móvil, con página de negocio accesible por enlace/slug, servicios, empleados visibles según configuración y flujo de reserva. No habrá directorio global de negocios en la primera versión.
- Autenticación y onboarding del dueño/administrador, selección de negocio y protección de rutas. En la primera versión, el panel es solo para roles owner/admin; no se habilitará inicio de sesión de staff hasta que RLS limite su lectura de citas a las propias.
- Panel privado con resumen, agenda/lista de citas, servicios, empleados, horarios, ausencias y configuración.
- Estados vacíos, carga, errores, confirmaciones y mensajes de éxito coherentes.
- Integración con Supabase Auth, Postgres/RLS, Storage y RPCs existentes.
- Formato dominicano: zona horaria del negocio (por defecto `America/Santo_Domingo`) y moneda DOP cuando el dato de negocio/plan lo permita.
- Accesibilidad básica, formularios validados, diseño consistente y metadatos para compartir las páginas públicas.

No incluye en esta primera entrega: descubrimiento tipo marketplace de todos los negocios, chat, recordatorios por WhatsApp/SMS/email con proveedor externo, ni cobros con tarjeta. Incluye una aplicación nativa iOS/Android en React Native/Expo, junto con un panel web Next.js complementario para las funciones administrativas completas. La transferencia de pago puede mostrarse/registrarse únicamente según las operaciones ya soportadas por el esquema y la configuración del negocio.

## Experiencia principal

1. El cliente abre una URL pública del negocio.
2. Escoge servicio, profesional opcional y horario disponible. La interfaz presenta la hora local del negocio.
3. Confirma los datos solicitados. La reserva se crea mediante el RPC existente; el servidor vuelve a validar los datos y disponibilidad.
4. Recibe confirmación y un enlace seguro para consultar o administrar la reserva conforme a las funciones disponibles.
5. El dueño inicia sesión y completa el onboarding, configura servicios/equipo/horarios y atiende las citas desde el panel.

## Enfoques considerados

1. **Next.js + TypeScript (recomendado y seleccionado):** renderizado del lado servidor para páginas públicas indexables, rutas públicas y privadas dentro de una aplicación, y una frontera clara entre navegador, servidor y Supabase. Facilita que claves privilegiadas nunca lleguen al cliente.
2. **React + Vite + TypeScript:** más sencillo como SPA, pero requiere resolver por separado renderizado/indexación de páginas públicas y operaciones de servidor seguras.
3. **Lovable para generar la aplicación:** puede acelerar un prototipo visual, pero su flujo depende de un proyecto conectado y habría que comprobar cuidadosamente cada interacción con el esquema y permisos específicos ya presentes.

La aplicación móvil usa React Native con Expo SDK 58 y TypeScript; Supabase Auth persiste la sesión en SQLite y las mutaciones privilegiadas pasan por el servidor Next.js, que verifica el JWT y rol. Next.js con Supabase SSR conserva el panel web y el servidor API; claves secretas no se incluyen en el binario móvil. Se conservará una dependencia de UI pequeña y se fijarán las versiones junto con el lockfile. El framework y los paquetes concretos se confirmarán contra el entorno al iniciar el plan.

## Arquitectura y datos

- App Router con módulos por áreas: público, autenticación, onboarding, panel del negocio y administración restringida.
- Cliente Supabase de navegador con clave pública/publishable únicamente; cliente de servidor para cookies/sesión. Nunca incluir service-role/secret en variables públicas.
- RLS es la autoridad final por fila. Los RPCs existentes gestionan acciones transaccionales o privilegiadas; no se replican sus reglas con escrituras directas desde componentes.
- Los formularios validan en cliente para buena experiencia y en servidor/RPC para integridad.
- La reserva pública debe tolerar horarios que se agoten entre la consulta y el envío; debe explicar el conflicto y permitir elegir otro espacio.
- Las operaciones admin quedan en servidor o RPC con autorización comprobada. No se crea ni asigna automáticamente un superadmin.
- No se alterará el esquema existente sin evidencia de una necesidad del producto y una migración aditiva revisada.

## Dirección visual y calidad

Identidad cálida, clara y confiable, con jerarquía simple, espacio generoso, tipografía legible y color de acento consistente. El panel prioriza agenda, próximas citas y acciones frecuentes. La experiencia pública prioriza nombre/ubicación del negocio, servicios, precio/duración y reserva. Los controles deben ser utilizables con teclado y lectores de pantalla, con estados de foco visibles y errores asociados a sus campos.

## Restricciones y decisiones pendientes del constructor

No hay código de frontend en los archivos recibidos; el punto de partida disponible es el paquete de migraciones y auditoría. Antes de implementar se inspeccionarán de nuevo firmas de RPC, columnas, políticas, buckets y tipos para hacer un mapeo verificado. Los secretos y URL/clave pública de Supabase se suministrarán mediante variables locales de entorno; no se imprimirán ni se guardarán en el repositorio.

La primera entrega priorizará el flujo completo de un negocio y su cliente, no una consola completa de operaciones de plataforma. Las páginas públicas se abrirán mediante enlace compartido del negocio, sin directorio global. Los roles staff existen en la base y hoy pueden leer las citas del negocio mediante RLS; por eso la app no ofrecerá cuentas/invitaciones staff en v1. Antes de habilitar ese acceso, se propondrá una migración aditiva con permisos limitados a las citas asignadas.

## Criterios de aceptación

- Una persona puede completar el recorrido público de reserva usando los RPCs existentes.
- Un usuario de negocio puede entrar, completar onboarding y operar únicamente el negocio al que pertenece.
- Un usuario anónimo no puede acceder a datos privados ni ejecutar operaciones administrativas. La app no provisiona sesiones staff en v1 porque las políticas actuales no limitan su lectura de citas al empleado asignado.
- Errores de disponibilidad, validación y permisos se traducen a mensajes comprensibles.
- La vista funciona en móvil y escritorio, en español y respetando la zona horaria del negocio.
- Configuración, código y despliegue no exponen secretos Supabase.
- El proyecto incluye instrucciones claras para instalación, variables de entorno, ejecución local y despliegue.
