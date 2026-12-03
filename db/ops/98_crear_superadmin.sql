-- =====================================================================
-- CitaFácil RD - 98_crear_superadmin.sql
-- Convierte TU cuenta en superadministrador de la plataforma.
-- Requisito: primero regístrate en tu app (así existe tu fila en public.users).
-- Edita el correo y ejecuta. El rol NO puede cambiarse desde la app (solo desde aquí o service_role).
-- =====================================================================
do $$
declare
  v_email text := 'TU_CORREO@ejemplo.com';   -- <<< pon tu correo real
  v_n int;
begin
  if v_email like 'TU_CORREO%' then
    raise exception 'Edita v_email con tu correo real antes de ejecutar.';
  end if;
  update public.users set platform_role = 'superadmin' where lower(email) = lower(v_email);
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'No existe un usuario con ese correo en public.users. Regístrate primero en la app.';
  end if;
  raise notice 'Listo: % ahora es superadmin.', v_email;
end $$;
