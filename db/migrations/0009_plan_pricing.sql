-- ============================================================
-- CitaFácil RD
-- Migración 0009: precios de planes y alta del plan Básico
-- Motor: PostgreSQL / Supabase
--
-- Precios mensuales:
--   Gratis:  RD$0       / US$0 (price_usd se conserva como NULL)
--   Básico:  RD$915     / US$15
--   Pro:     RD$1,830   / US$30
--   Premium: RD$2,745   / US$45
--
-- NOTAS:
-- - Los límites del plan Básico (2 empleados y 150 citas/mes)
--   son provisionales según la migración original.
-- - La conversión usada equivale a RD$61 por US$1.
-- - Esta migración actualiza el catálogo de precios. Por sí sola
--   NO garantiza que las suscripciones existentes conserven el
--   precio contratado: eso depende de cómo la aplicación gestione
--   los importes históricos y los próximos cobros.
-- ============================================================

BEGIN;

-- Crea o actualiza el plan Básico.
-- Requiere que subscription_plans.code tenga una restricción UNIQUE
-- o sea PRIMARY KEY para que ON CONFLICT (code) funcione.
INSERT INTO public.subscription_plans (
    code,
    name,
    price_dop,
    price_usd,
    max_employees,
    max_appointments_month,
    features,
    active
)
VALUES (
    'basic',
    'Básico',
    915,
    15,
    2,
    150,
    '{
        "reminders": false,
        "stats": false,
        "deposits": true,
        "page_customization": false,
        "advanced_reports": false,
        "priority_support": false
    }'::JSONB,
    TRUE
)
ON CONFLICT (code) DO UPDATE
SET
    name = EXCLUDED.name,
    price_dop = EXCLUDED.price_dop,
    price_usd = EXCLUDED.price_usd,
    max_employees = EXCLUDED.max_employees,
    max_appointments_month = EXCLUDED.max_appointments_month,
    features = EXCLUDED.features,
    active = EXCLUDED.active;

-- Actualiza el catálogo de precios de los planes existentes.
UPDATE public.subscription_plans
SET
    price_dop = 1830,
    price_usd = 30
WHERE code = 'pro';

UPDATE public.subscription_plans
SET
    price_dop = 2745,
    price_usd = 45
WHERE code = 'premium';

-- El plan Gratis no tiene cobro.
UPDATE public.subscription_plans
SET
    price_dop = 0,
    price_usd = NULL
WHERE code = 'free';

-- Verifica que los cuatro planes estén presentes.
-- Si falta alguno, cancela toda la migración en lugar de dejar
-- una actualización parcial del catálogo.
DO $$
DECLARE
    missing_codes TEXT;
BEGIN
    SELECT STRING_AGG(required.code, ', ' ORDER BY required.code)
      INTO missing_codes
      FROM (VALUES ('basic'), ('free'), ('pro'), ('premium'))
           AS required(code)
     WHERE NOT EXISTS (
         SELECT 1
           FROM public.subscription_plans AS plan
          WHERE plan.code = required.code
     );

    IF missing_codes IS NOT NULL THEN
        RAISE EXCEPTION
            'Migración 0009 cancelada. Faltan estos planes en public.subscription_plans: %',
            missing_codes;
    END IF;
END
$$;

COMMENT ON TABLE public.subscription_plans IS
    'Catálogo de planes de suscripción de CitaFácil RD. Los importes aquí representan los precios actuales del catálogo.';

COMMIT;

-- ============================================================
-- COMPROBACIÓN POSTERIOR (opcional; ejecutar por separado):
--
-- SELECT
--     code,
--     name,
--     price_dop,
--     price_usd,
--     max_employees,
--     max_appointments_month,
--     active
-- FROM public.subscription_plans
-- WHERE code IN ('free', 'basic', 'pro', 'premium')
-- ORDER BY
--     CASE code
--         WHEN 'free' THEN 1
--         WHEN 'basic' THEN 2
--         WHEN 'pro' THEN 3
--         WHEN 'premium' THEN 4
--     END;
--
-- IMPORTANTE SOBRE PRECIOS HISTÓRICOS:
-- Para congelar el precio de una suscripción al momento de contratar,
-- la aplicación debe guardar el importe y la moneda en la suscripción
-- o en cada factura/pago. No debe recalcular cobros anteriores leyendo
-- el precio actual de subscription_plans.
-- ============================================================
