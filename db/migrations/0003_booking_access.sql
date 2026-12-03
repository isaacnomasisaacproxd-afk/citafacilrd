-- ============================================================
-- CitaFácil RD
-- Migración 0003: enlaces seguros para consultar reservas
-- Motor: PostgreSQL (compatible con Supabase)
--
-- IMPORTANTE:
-- - Ejecutar esta migración una sola vez.
-- - Se asume que existe public.appointments.
-- - Cada token funciona como una credencial de acceso:
--   no debe mostrarse en registros, enviarse a terceros ni
--   exponerse en consultas públicas.
-- ============================================================

BEGIN;

-- Añade el token sin fallar si la columna ya existe.
ALTER TABLE public.appointments
    ADD COLUMN IF NOT EXISTS access_token TEXT;

-- Completa tokens de filas antiguas antes de aplicar NOT NULL.
UPDATE public.appointments
SET access_token =
    REPLACE(gen_random_uuid()::TEXT, '-', '') ||
    REPLACE(gen_random_uuid()::TEXT, '-', '')
WHERE access_token IS NULL OR access_token = '';

ALTER TABLE public.appointments
    ALTER COLUMN access_token SET DEFAULT (
        REPLACE(gen_random_uuid()::TEXT, '-', '') ||
        REPLACE(gen_random_uuid()::TEXT, '-', '')
    ),
    ALTER COLUMN access_token SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.appointments'::regclass
      AND conname = 'appointments_access_token_key'
  ) THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_access_token_key UNIQUE (access_token);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.appointments'::regclass
      AND conname = 'appointments_access_token_format_check'
  ) THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_access_token_format_check
      CHECK (access_token ~ '^[0-9a-f]{64}$');
  END IF;
END
$$;

-- Documenta el propósito y el carácter sensible del campo.
COMMENT ON COLUMN public.appointments.access_token IS
    'Credencial secreta para consultar una reserva. No compartir ni registrar públicamente.';

COMMIT;

-- NOTAS DE SEGURIDAD:
-- 1. El token debe tratarse como una contraseña: quien lo posea
--    podría acceder a la reserva si la aplicación lo permite.
-- 2. No basta con crear este campo para habilitar el acceso:
--    la aplicación debe validar el token en el servidor o mediante
--    una política RLS cuidadosamente diseñada.
-- 3. No expongas una consulta pública que permita listar tokens.
-- 4. Para revocar un enlace, genera un token nuevo para esa reserva.
