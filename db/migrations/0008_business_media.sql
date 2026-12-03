-- CitaFácil RD - Migración 0008: almacenamiento de logotipos y portadas.
-- Las imágenes son públicas porque se muestran en la página de reservas.
-- IMPORTANTE:
--   * La autorización del propietario y la validación real del archivo deben hacerse
--     en el backend antes de subirlo.
--   * Nunca expongas la clave service_role en el navegador o la app cliente.
--   * No se crean políticas de INSERT/UPDATE/DELETE para usuarios autenticados:
--     las escrituras deben hacerse exclusivamente desde el backend con service_role.

begin;

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'business-media',
    'business-media',
    TRUE,
    2097152, -- 2 MiB
    ARRAY['image/jpeg', 'image/png']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
    name = EXCLUDED.name,
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

commit;
