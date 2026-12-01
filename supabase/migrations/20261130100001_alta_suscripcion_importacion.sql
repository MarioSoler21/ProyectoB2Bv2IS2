-- =============================================================================
-- 017 - Alta de empresas, suscripción mensual y carga inicial por CSV
-- =============================================================================
-- Flujo de una empresa nueva:
--   1. /registro: la persona crea su cuenta y la de su empresa
--      (crear_empresa_con_admin). Queda como admin.
--   2. /suscripcion: paga la mensualidad (activar_suscripcion). Por ahora el
--      pago es simulado (proveedor 'simulado'); la tabla ya guarda proveedor y
--      referencia para conectar una pasarela real después.
--   3. /bienvenida: carga su equipo, catálogo y clientes por CSV (los usuarios
--      los crea la app por la Admin API de Auth; productos y clientes, las
--      funciones de acá) y marca la puesta en marcha como terminada.
--
-- Las empresas que ya existían quedan con suscripción activa y la puesta en
-- marcha terminada, para no bloquearlas.
--
-- Todas las funciones reciben el tenant por parámetro: solo service_role.
-- Idempotente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tablas
-- -----------------------------------------------------------------------------

alter table public.tenants
  add column if not exists onboarding_completado_at timestamptz;

comment on column public.tenants.onboarding_completado_at is
  'Cuándo el admin terminó (u omitió) la carga inicial de datos. Null = la app lo manda a /bienvenida.';

create table if not exists public.suscripciones (
  tenant_id   bigint primary key references public.tenants(id),
  plan        text not null,
  estado      text not null default 'pendiente'
              check (estado in ('pendiente', 'activa', 'cancelada')),
  vence_el    timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.suscripciones is
  'Estado de la mensualidad de cada empresa. Una fila por tenant. Activa y con vence_el futuro = puede usar la app.';
comment on column public.suscripciones.vence_el is
  'Hasta cuándo está pagada. Pasada esta fecha la app la trata como vencida aunque estado siga en activa.';

drop trigger if exists trg_suscripciones_set_updated_at on public.suscripciones;
create trigger trg_suscripciones_set_updated_at
  before update on public.suscripciones
  for each row
  execute function public.set_updated_at();

create table if not exists public.pagos_suscripcion (
  id             bigint generated always as identity primary key,
  tenant_id      bigint not null references public.tenants(id),
  plan           text not null,
  monto          numeric(12, 2) not null check (monto >= 0),
  moneda         text not null default 'USD',
  proveedor      text not null,
  referencia     text,
  periodo_desde  timestamptz not null,
  periodo_hasta  timestamptz not null,
  usuario_id     bigint references public.usuarios(id),
  created_at     timestamptz not null default now()
);

comment on table public.pagos_suscripcion is
  'Cada pago de mensualidad (append-only). proveedor = simulado mientras no haya pasarela real.';

create index if not exists idx_pagos_suscripcion_tenant
  on public.pagos_suscripcion (tenant_id, created_at desc);

-- Solo lectura de la propia empresa para usuarios con JWT; escribe el servidor.
alter table public.suscripciones enable row level security;
alter table public.pagos_suscripcion enable row level security;

drop policy if exists suscripciones_tenant_select on public.suscripciones;
create policy suscripciones_tenant_select on public.suscripciones
  for select using (tenant_id = public.current_tenant_id());

drop policy if exists pagos_suscripcion_tenant_select on public.pagos_suscripcion;
create policy pagos_suscripcion_tenant_select on public.pagos_suscripcion
  for select using (tenant_id = public.current_tenant_id());

-- Para buscar clientes por nombre al reimportar el CSV.
create index if not exists idx_clientes_tenant_nombre
  on public.clientes (tenant_id, lower(btrim(nombre_negocio)));

-- -----------------------------------------------------------------------------
-- Empresas existentes: activas y sin pasar por la bienvenida.
-- -----------------------------------------------------------------------------

insert into public.suscripciones (tenant_id, plan, estado, vence_el)
select t.id, t.plan, 'activa', now() + interval '10 years'
from public.tenants t
where not exists (select 1 from public.suscripciones s where s.tenant_id = t.id);

-- Solo las que recibieron la suscripción de arriba (vence en ~10 años): si la
-- migración se vuelve a correr, no salta la bienvenida de una empresa nueva.
update public.tenants t
set onboarding_completado_at = now()
from public.suscripciones s
where s.tenant_id = t.id
  and t.onboarding_completado_at is null
  and s.vence_el > now() + interval '5 years';

-- -----------------------------------------------------------------------------
-- crear_empresa_con_admin: tenant + usuario admin + suscripción pendiente.
-- La cuenta de Auth la crea la app antes (Admin API) y la borra si esto falla.
-- -----------------------------------------------------------------------------
create or replace function public.crear_empresa_con_admin(
  p_nombre_empresa text,
  p_slug text,
  p_plan text,
  p_admin_nombre text,
  p_admin_email text,
  p_auth_user_id uuid
) returns bigint
language plpgsql
set search_path = public
as $$
declare
  v_tenant_id bigint;
begin
  insert into public.tenants (nombre_empresa, slug, plan)
  values (btrim(p_nombre_empresa), p_slug, p_plan)
  returning id into v_tenant_id;

  insert into public.usuarios (tenant_id, auth_user_id, nombre, rol, email)
  values (v_tenant_id, p_auth_user_id, btrim(p_admin_nombre), 'admin', lower(btrim(p_admin_email)));

  insert into public.suscripciones (tenant_id, plan, estado)
  values (v_tenant_id, p_plan, 'pendiente');

  return v_tenant_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- activar_suscripcion: registra el pago y extiende un mes desde hoy o desde el
-- vencimiento actual (lo que sea más tarde), para no perder días pagados.
-- -----------------------------------------------------------------------------
create or replace function public.activar_suscripcion(
  p_tenant_id bigint,
  p_plan text,
  p_monto numeric,
  p_proveedor text,
  p_referencia text,
  p_usuario_id bigint
) returns timestamptz
language plpgsql
set search_path = public
as $$
declare
  v_desde timestamptz;
  v_hasta timestamptz;
begin
  select greatest(now(), coalesce(vence_el, now())) into v_desde
  from public.suscripciones
  where tenant_id = p_tenant_id
  for update;
  if not found then
    v_desde := now();
  end if;
  v_hasta := v_desde + interval '1 month';

  insert into public.pagos_suscripcion
    (tenant_id, plan, monto, proveedor, referencia, periodo_desde, periodo_hasta, usuario_id)
  values
    (p_tenant_id, p_plan, p_monto, p_proveedor, p_referencia, v_desde, v_hasta, p_usuario_id);

  insert into public.suscripciones (tenant_id, plan, estado, vence_el)
  values (p_tenant_id, p_plan, 'activa', v_hasta)
  on conflict (tenant_id) do update
    set plan = excluded.plan, estado = 'activa', vence_el = excluded.vence_el;

  update public.tenants set plan = p_plan where id = p_tenant_id;

  return v_hasta;
end;
$$;

-- -----------------------------------------------------------------------------
-- importar_productos: alta o actualización por SKU. Las categorías se crean por
-- nombre si no existen. stock (opcional) queda como ajuste por conteo, así el
-- stock se mueve solo por movimientos_inventario y reimportar no lo duplica.
--
-- p_filas: [{sku, nombre, categoria, unidad_medida, precio, costo,
--            stock_minimo, stock}] ya validadas por la app.
-- Devuelve {creados, actualizados, categorias_creadas}.
-- -----------------------------------------------------------------------------
create or replace function public.importar_productos(
  p_tenant_id bigint,
  p_filas jsonb,
  p_usuario_id bigint
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_fila jsonb;
  v_categoria text;
  v_categoria_id bigint;
  v_producto_id bigint;
  v_creado boolean;
  v_stock numeric;
  v_stock_actual numeric;
  v_creados integer := 0;
  v_actualizados integer := 0;
  v_categorias integer := 0;
begin
  for v_fila in select * from jsonb_array_elements(p_filas) loop
    v_categoria_id := null;
    v_categoria := nullif(btrim(v_fila ->> 'categoria'), '');
    if v_categoria is not null then
      select id into v_categoria_id
      from public.categorias_producto
      where tenant_id = p_tenant_id and lower(btrim(nombre)) = lower(v_categoria)
      order by id
      limit 1;
      if v_categoria_id is null then
        insert into public.categorias_producto (tenant_id, nombre)
        values (p_tenant_id, v_categoria)
        returning id into v_categoria_id;
        v_categorias := v_categorias + 1;
      end if;
    end if;

    insert into public.productos as pr
      (tenant_id, sku, nombre, categoria_id, unidad_medida, precio, costo, stock_minimo)
    values (
      p_tenant_id,
      btrim(v_fila ->> 'sku'),
      btrim(v_fila ->> 'nombre'),
      v_categoria_id,
      coalesce(nullif(v_fila ->> 'unidad_medida', ''), 'unidad'),
      coalesce((v_fila ->> 'precio')::numeric, 0),
      coalesce((v_fila ->> 'costo')::numeric, 0),
      coalesce((v_fila ->> 'stock_minimo')::numeric, 0)
    )
    on conflict (tenant_id, sku) do update set
      nombre = excluded.nombre,
      categoria_id = coalesce(excluded.categoria_id, pr.categoria_id),
      unidad_medida = excluded.unidad_medida,
      precio = excluded.precio,
      costo = excluded.costo,
      stock_minimo = excluded.stock_minimo
    returning pr.id, (pr.xmax = 0), pr.stock_actual into v_producto_id, v_creado, v_stock_actual;

    if v_creado then
      v_creados := v_creados + 1;
    else
      v_actualizados := v_actualizados + 1;
    end if;

    v_stock := (v_fila ->> 'stock')::numeric;
    if v_stock is not null and v_stock <> v_stock_actual then
      perform public.registrar_movimiento_stock(
        p_tenant_id, v_producto_id, 'ajuste', v_stock,
        'Stock inicial (importado por CSV)', p_usuario_id
      );
    end if;
  end loop;

  return jsonb_build_object(
    'creados', v_creados,
    'actualizados', v_actualizados,
    'categorias_creadas', v_categorias
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- importar_clientes: alta o actualización por nombre del negocio (sin importar
-- mayúsculas ni espacios de los extremos). Las zonas se crean por nombre si no
-- existen. El vendedor se busca por correo entre los vendedores activos de la
-- empresa; si no está, el cliente queda sin vendedor y se informa.
--
-- p_filas: [{nombre_negocio, nombre_contacto, telefono, direccion, zona,
--            tipo_cliente, vendedor_email, notas}] ya validadas por la app.
-- Devuelve {creados, actualizados, zonas_creadas, vendedores_no_encontrados[]}.
-- -----------------------------------------------------------------------------
create or replace function public.importar_clientes(
  p_tenant_id bigint,
  p_filas jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_fila jsonb;
  v_zona text;
  v_zona_id bigint;
  v_vendedor text;
  v_vendedor_id bigint;
  v_cliente_id bigint;
  v_creados integer := 0;
  v_actualizados integer := 0;
  v_zonas integer := 0;
  v_sin_vendedor text[] := '{}';
begin
  for v_fila in select * from jsonb_array_elements(p_filas) loop
    v_zona_id := null;
    v_zona := nullif(btrim(v_fila ->> 'zona'), '');
    if v_zona is not null then
      select id into v_zona_id
      from public.zonas
      where tenant_id = p_tenant_id and lower(btrim(nombre)) = lower(v_zona)
      order by id
      limit 1;
      if v_zona_id is null then
        insert into public.zonas (tenant_id, nombre, orden)
        values (
          p_tenant_id, v_zona,
          coalesce((select max(orden) + 1 from public.zonas where tenant_id = p_tenant_id), 0)
        )
        returning id into v_zona_id;
        v_zonas := v_zonas + 1;
      end if;
    end if;

    v_vendedor_id := null;
    v_vendedor := nullif(lower(btrim(v_fila ->> 'vendedor_email')), '');
    if v_vendedor is not null then
      select id into v_vendedor_id
      from public.usuarios
      where tenant_id = p_tenant_id and rol = 'vendedor' and activo
        and lower(email) = v_vendedor
      order by id
      limit 1;
      if v_vendedor_id is null and not v_vendedor = any(v_sin_vendedor) then
        v_sin_vendedor := v_sin_vendedor || v_vendedor;
      end if;
    end if;

    v_cliente_id := null;
    select id into v_cliente_id
    from public.clientes
    where tenant_id = p_tenant_id
      and lower(btrim(nombre_negocio)) = lower(btrim(v_fila ->> 'nombre_negocio'))
    order by id
    limit 1;

    if v_cliente_id is null then
      insert into public.clientes
        (tenant_id, nombre_negocio, nombre_contacto, telefono, direccion,
         zona_id, tipo_cliente, vendedor_id, notas)
      values (
        p_tenant_id,
        btrim(v_fila ->> 'nombre_negocio'),
        nullif(btrim(v_fila ->> 'nombre_contacto'), ''),
        nullif(btrim(v_fila ->> 'telefono'), ''),
        nullif(btrim(v_fila ->> 'direccion'), ''),
        v_zona_id,
        nullif(btrim(v_fila ->> 'tipo_cliente'), ''),
        v_vendedor_id,
        nullif(btrim(v_fila ->> 'notas'), '')
      );
      v_creados := v_creados + 1;
    else
      -- Las columnas vacías en el CSV no borran lo que ya había.
      update public.clientes set
        nombre_contacto = coalesce(nullif(btrim(v_fila ->> 'nombre_contacto'), ''), nombre_contacto),
        telefono = coalesce(nullif(btrim(v_fila ->> 'telefono'), ''), telefono),
        direccion = coalesce(nullif(btrim(v_fila ->> 'direccion'), ''), direccion),
        zona_id = coalesce(v_zona_id, zona_id),
        tipo_cliente = coalesce(nullif(btrim(v_fila ->> 'tipo_cliente'), ''), tipo_cliente),
        vendedor_id = coalesce(v_vendedor_id, vendedor_id),
        notas = coalesce(nullif(btrim(v_fila ->> 'notas'), ''), notas)
      where id = v_cliente_id;
      v_actualizados := v_actualizados + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'creados', v_creados,
    'actualizados', v_actualizados,
    'zonas_creadas', v_zonas,
    'vendedores_no_encontrados', to_jsonb(v_sin_vendedor)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos: solo el servidor.
-- -----------------------------------------------------------------------------
revoke all on function public.crear_empresa_con_admin(text, text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.activar_suscripcion(bigint, text, numeric, text, text, bigint) from public, anon, authenticated;
revoke all on function public.importar_productos(bigint, jsonb, bigint) from public, anon, authenticated;
revoke all on function public.importar_clientes(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.crear_empresa_con_admin(text, text, text, text, text, uuid) to service_role;
grant execute on function public.activar_suscripcion(bigint, text, numeric, text, text, bigint) to service_role;
grant execute on function public.importar_productos(bigint, jsonb, bigint) to service_role;
grant execute on function public.importar_clientes(bigint, jsonb) to service_role;

-- Para que PostgREST vea los cambios sin reiniciar.
notify pgrst, 'reload schema';
