-- Reject invalid service IDs before changing an employee's service assignments.
-- This keeps the operation atomic: an invalid request cannot delete valid existing links.
CREATE OR REPLACE FUNCTION public.set_employee_services(
  p_actor uuid,
  p_employee uuid,
  p_services uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_biz uuid;
BEGIN
  SELECT business_id
    INTO v_biz
    FROM public.employees
   WHERE id = p_employee;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'empleado_no_existe';
  END IF;

  PERFORM public.assert_member(v_biz, p_actor, true);

  IF p_services IS NULL THEN
    RAISE EXCEPTION 'servicios_invalidos';
  END IF;

  IF array_position(p_services, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'servicios_invalidos';
  END IF;

  -- Every requested service must belong to the same business as the employee.
  IF EXISTS (
    SELECT 1
      FROM unnest(p_services) AS requested(service_id)
      LEFT JOIN public.services s
        ON s.id = requested.service_id
       AND s.business_id = v_biz
     WHERE s.id IS NULL
  ) THEN
    RAISE EXCEPTION 'servicio_no_pertenece_al_negocio';
  END IF;

  DELETE FROM public.employee_services
   WHERE employee_id = p_employee
     AND service_id <> ALL(p_services);

  INSERT INTO public.employee_services (employee_id, service_id, business_id)
  SELECT p_employee, requested.service_id, v_biz
    FROM (SELECT DISTINCT unnest(p_services) AS service_id) requested
  ON CONFLICT DO NOTHING;
END
$function$;
