# Activar el asistente de WhatsApp

Responde precios, dirección y enlace de reserva. No usa inteligencia artificial.

1. Ejecuta `supabase/migrations/20261225000000_whatsapp_bot.sql` en el SQL Editor de Supabase.
2. En developers.facebook.com crea una app de tipo Empresa y añade el producto WhatsApp.
3. Copia el **Phone number ID** (no es el número de teléfono), el **App Secret** y genera un token permanente con un usuario del sistema (permiso `whatsapp_business_messaging`).
4. En Vercel añade: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` (una clave larga que tú inventas) y revisa que `NEXT_PUBLIC_SITE_URL` sea tu dominio. Vuelve a desplegar.
5. En Meta, configura el webhook `https://TU-DOMINIO/api/whatsapp/webhook` con la misma clave y suscríbete al campo `messages`.
6. Relaciona el número con el negocio:

```sql
insert into public.business_whatsapp (business_id, phone_number_id)
select id, 'PEGA_AQUI_EL_PHONE_NUMBER_ID' from public.businesses where slug = 'isisc-studio';
```

Para pausarlo: `update public.business_whatsapp set auto_reply = false;`

Meta cobra las respuestas por encima de la cuota gratuita mensual. Revisa su tarifa vigente antes de activarlo.
