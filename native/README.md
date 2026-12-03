# CitaFácilRD Mobile

Aplicación móvil nativa para iOS y Android, construida con React Native y Expo SDK 58 en TypeScript. Comparte el proyecto Supabase y los endpoints seguros del panel web CitaFácilRD.

## Requisitos

- Node.js 22.13 o posterior (Expo SDK 58).
- Cuenta de Expo/EAS para generar instaladores de iOS y Android. La compilación iOS requiere EAS Build o macOS con Xcode.
- El servidor Next.js desplegado para operaciones privilegiadas.

## Configuración

1. Copia `.env.example` como `.env`.
2. Configura `EXPO_PUBLIC_SUPABASE_URL`, la clave publishable y `EXPO_PUBLIC_API_BASE_URL` con la URL HTTPS del servidor web. En variables `EXPO_PUBLIC_*` solo se incluye la clave publishable. La URL de API debe ser pública; `localhost` solo funciona para desarrollo en el mismo equipo y no desde un teléfono instalado.
3. En el servidor configura `SUPABASE_SECRET_KEY`; nunca la agregues a esta app.
4. En Supabase Auth añade `citafacilrd://auth/callback` a las URL permitidas de redirección.
5. Instala y ejecuta: `npm ci` y `npm start`.

## Cuenta de Expo e instaladores

Inicia sesión desde PowerShell con `& .\login-expo.ps1` y completa la autenticación en el navegador oficial de Expo; no compartas contraseñas ni códigos por chat. El script guarda la sesión EAS localmente fuera del ZIP. Después, desde esta carpeta, ejecuta `npx eas-cli build --platform all --profile preview`. La compilación de iOS para distribución interna puede requerir registrar los dispositivos que la instalarán. Para builds de tienda, usa el perfil `production` y configura las credenciales de publicación en EAS.

## Compilar

```bash
npm run typecheck
npx expo export --platform android
npx expo export --platform ios
npx eas build --platform all --profile production
```

Expo SDK 58 usa React Native 0.88 y React 19.3. La app incluye servicios y disponibilidad, reserva con idempotencia, consulta por token, cancelación/reprogramación, carga de comprobantes JPEG/PNG de hasta 3 MiB, autenticación, configuración inicial, agenda y verificación de pagos. La edición de catálogo, personal, horarios y perfil queda disponible en el panel web complementario.

Las lecturas del panel móvil usan la sesión del usuario y RLS. Las mutaciones privilegiadas pasan por rutas API que validan la sesión y el rol antes de invocar RPCs con la clave secreta del servidor.
