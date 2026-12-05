# CitaFácil RD — aplicaciones móviles

Este proyecto usa Capacitor 8 para empaquetar el servicio web de CitaFácil RD en Android e iOS. La aplicación carga el sitio seguro https://citafacilrd.com; por tanto, el backend Next.js, autenticación y Supabase siguen funcionando en el servidor.

## Requisitos

- Node.js 22 o superior.
- Android: Android Studio y Android SDK 36.
- iOS: macOS, Xcode 26 o superior y una cuenta Apple Developer para distribución.
- Para publicar: cuenta Google Play Console y Apple Developer Program.

## Preparación local

Desde esta carpeta:

```bash
npm install
npx cap add android
npx cap add ios
npx cap sync
```

Para Android: `npx cap open android`. Para iOS: `npx cap open ios`.

## Android

En Android Studio, verifica el identificador `do.citafacilrd.app`, configura la firma de lanzamiento con una clave privada guardada de forma segura y genera un Android App Bundle (AAB) firmado para Google Play. No subas una clave privada al repositorio.

El workflow `.github/workflows/mobile-android.yml` genera un APK de depuración para pruebas. Ese APK no es el paquete firmado de publicación.

## iOS

Abre `ios/App/App.xcworkspace` en Xcode, configura el Team y el Bundle Identifier `do.citafacilrd.app`, revisa permisos y capacidades, selecciona un dispositivo genérico iOS y crea un Archive firmado para App Store Connect. La firma y la carga requieren credenciales Apple del propietario.

## Importante antes de enviar a las tiendas

La app móvil comparte la experiencia web; un contenedor WebView por sí solo puede no satisfacer los requisitos de funcionalidad mínima de Apple. Antes de solicitar revisión, se deben probar los flujos en dispositivos reales y añadir valor nativo útil (por ejemplo, notificaciones push de reservas, enlaces universales y una experiencia offline adecuada). También hay que completar privacidad, eliminación de cuenta, datos de tienda y acceso de demostración para revisión.

No se han incorporado claves de firma ni credenciales de tiendas. La publicación requiere que el titular las configure.
