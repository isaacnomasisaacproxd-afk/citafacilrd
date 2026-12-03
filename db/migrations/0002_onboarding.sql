-- CitaFácil RD - Migración 0002: asistente inicial del negocio (atómico).
-- Solo el servidor (service_role) la ejecuta, después de autenticar al usuario.
begin;

create or replace function public.onboard_business(p_user_id uuid, p_data jsonb)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_biz uuid; v_plan subscription_plans; v_emp_id uuid; v_svc_id uuid;
  v_emp jsonb; v_svc jsonb; v_h jsonb;
begin
  if p_user_id is null or p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'datos_invalidos';
  end if;
  if p_data->'employees' is not null and jsonb_typeof(p_data->'employees') <> 'array' then
    raise exception 'datos_invalidos';
  end if;
  -- Serializa llamadas simultáneas del mismo usuario (evita crear dos negocios a la vez).
  perform pg_advisory_xact_lock(hashtext('onboard:' || p_user_id::text));

  if not exists (select 1 from users where id = p_user_id) then
    raise exception 'usuario_no_existe';
  end if;
  if exists (select 1 from business_members where user_id = p_user_id and role = 'owner') then
    raise exception 'ya_tiene_negocio';
  end if;

  select * into v_plan from subscription_plans where code = 'free' and active;
  if not found then raise exception 'plan_no_configurado'; end if;
  if v_plan.max_employees is not null
     and jsonb_array_length(coalesce(p_data->'employees', '[]'::jsonb)) > v_plan.max_employees then
    raise exception 'limite_empleados_plan';
  end if;

  begin
    insert into businesses (slug, name, category, phone, address, timezone)
    values (lower(btrim(p_data->>'slug')), btrim(p_data->>'name'), btrim(p_data->>'category'),
            nullif(btrim(coalesce(p_data->>'phone', '')), ''), nullif(btrim(coalesce(p_data->>'address', '')), ''),
            coalesce(nullif(btrim(p_data->>'timezone'), ''), 'America/Santo_Domingo'))
    returning id into v_biz;
  exception when unique_violation then
    raise exception 'slug_en_uso';
  end;

  insert into business_members (business_id, user_id, role) values (v_biz, p_user_id, 'owner');
  insert into business_settings (business_id) values (v_biz);
  insert into subscriptions (business_id, plan_id) values (v_biz, v_plan.id);

  -- Cada empleado contiene sus propios horarios y servicios.
  -- Formato esperado: employees: [{name, hours: [...], services: [...]}]
  for v_emp in select * from jsonb_array_elements(coalesce(p_data->'employees', '[]'::jsonb)) loop
    insert into employees (business_id, name) values (v_biz, v_emp->>'name')
    returning id into v_emp_id;

    -- Horarios particulares del empleado.
    for v_h in select * from jsonb_array_elements(coalesce(v_emp->'hours', '[]'::jsonb)) loop
      insert into working_hours (employee_id, weekday, start_time, end_time)
      values (v_emp_id, (v_h->>'weekday')::smallint,
              (v_h->>'start_time')::time, (v_h->>'end_time')::time);
    end loop;

    -- Servicios particulares del empleado; cada servicio se crea para él.
    for v_svc in select * from jsonb_array_elements(coalesce(v_emp->'services', '[]'::jsonb)) loop
      insert into services (business_id, name, price, duration_minutes)
      values (v_biz, v_svc->>'name', (v_svc->>'price')::numeric,
              (v_svc->>'duration_minutes')::int)
      returning id into v_svc_id;

      insert into employee_services (employee_id, service_id, business_id)
      values (v_emp_id, v_svc_id, v_biz);
    end loop;
  end loop;

  insert into audit_logs (business_id, actor_id, action, entity, entity_id)
  values (v_biz, p_user_id, 'create', 'business', v_biz::text);

  return v_biz;
end $$;

revoke all on function public.onboard_business(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.onboard_business(uuid, jsonb) to service_role;

commit;
