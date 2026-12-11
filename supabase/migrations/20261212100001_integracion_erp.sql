-- =============================================================================
-- Integración con ERP (solo lectura): SAP Business One, Odoo y Microsoft
-- Dynamics 365 Business Central
-- =============================================================================
-- Cada empresa conecta su propio ERP. Pedidly trae de ahí el catálogo y las
-- existencias; nunca escribe en el ERP.
--
-- erp_conexiones: una por empresa. `config` guarda lo que no es secreto (URL,
-- base de datos, compañía...). `credenciales` va cifrada por la app con
-- AES-256-GCM (clave en la variable ERP_CREDENCIALES_CLAVE, fuera de la base)
-- y atada al tenant: un texto cifrado copiado a otra empresa no se descifra.
-- La tabla no es accesible para anon ni authenticated (sin políticas y sin
-- permisos): solo el servidor con service_role la lee.
-- =============================================================================

create table if not exists public.erp_conexiones (
  id                    bigint generated always as identity primary key,
  tenant_id             bigint not null references public.tenants(id),
  proveedor             text not null check (proveedor in ('sap_b1', 'odoo', 'business_central')),
  config                jsonb not null default '{}'::jsonb,
  credenciales          text not null,
  activo                boolean not null default true,
  ultima_sincronizacion timestamptz,
  ultimo_estado         text check (ultimo_estado in ('ok', 'error')),
  ultimo_error          text,
  ultimo_resumen        jsonb,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint erp_conexiones_tenant_key unique (tenant_id)
);

comment on table public.erp_conexiones is
  'ERP conectado por cada empresa (solo lectura). Credenciales cifradas por la app; solo service_role.';
comment on column public.erp_conexiones.config is
  'Datos no secretos de la conexión (URL, base de datos, compañía, lista de precios...).';
comment on column public.erp_conexiones.credenciales is
  'JSON de credenciales cifrado con AES-256-GCM (formato v1.iv.tag.datos, base64url), atado al tenant_id.';

drop trigger if exists trg_erp_conexiones_set_updated_at on public.erp_conexiones;
create trigger trg_erp_conexiones_set_updated_at
  before update on public.erp_conexiones
  for each row
  execute function public.set_updated_at();

-- Sin políticas: con RLS forzado, anon y authenticated no ven ninguna fila.
alter table public.erp_conexiones enable row level security;
alter table public.erp_conexiones force row level security;
revoke all on public.erp_conexiones from anon, authenticated;

-- -----------------------------------------------------------------------------
-- sincronizar_productos_erp: alta o actualización por SKU con lo que manda el
-- ERP. A diferencia de importar_productos:
--   * el precio solo cambia si el ERP lo manda (null = se conserva);
--   * no toca costo, stock mínimo ni foto (no vienen del ERP);
--   * respeta si el producto está activo en el ERP;
--   * el stock queda igual al del ERP con un ajuste en movimientos_inventario.
-- p_filas: [{sku, nombre, categoria, unidad_medida, precio, stock, activo}]
-- ya validadas por la app. Un lote por llamada (una transacción).
-- -----------------------------------------------------------------------------
create or replace function public.sincronizar_productos_erp(
  p_tenant_id bigint,
  p_filas jsonb,
  p_motivo text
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
  v_precio numeric;
  v_stock numeric;
  v_stock_actual numeric;
  v_creados integer := 0;
  v_actualizados integer := 0;
  v_categorias integer := 0;
  v_ajustes integer := 0;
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

    v_precio := (v_fila ->> 'precio')::numeric;

    insert into public.productos as pr
      (tenant_id, sku, nombre, categoria_id, unidad_medida, precio, activo)
    values (
      p_tenant_id,
      btrim(v_fila ->> 'sku'),
      btrim(v_fila ->> 'nombre'),
      v_categoria_id,
      coalesce(nullif(v_fila ->> 'unidad_medida', ''), 'unidad'),
      coalesce(v_precio, 0),
      coalesce((v_fila ->> 'activo')::boolean, true)
    )
    on conflict (tenant_id, sku) do update set
      nombre = excluded.nombre,
      categoria_id = coalesce(excluded.categoria_id, pr.categoria_id),
      unidad_medida = excluded.unidad_medida,
      precio = coalesce(v_precio, pr.precio),
      activo = excluded.activo
    returning pr.id, (pr.xmax = 0), pr.stock_actual into v_producto_id, v_creado, v_stock_actual;

    if v_creado then
      v_creados := v_creados + 1;
    else
      v_actualizados := v_actualizados + 1;
    end if;

    v_stock := (v_fila ->> 'stock')::numeric;
    if v_stock is not null and v_stock >= 0 and v_stock <> v_stock_actual then
      perform public.registrar_movimiento_stock(
        p_tenant_id, v_producto_id, 'ajuste', v_stock, p_motivo, null
      );
      v_ajustes := v_ajustes + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'creados', v_creados,
    'actualizados', v_actualizados,
    'categorias_creadas', v_categorias,
    'stock_ajustados', v_ajustes
  );
end;
$$;

revoke all on function public.sincronizar_productos_erp(bigint, jsonb, text) from public, anon, authenticated;
grant execute on function public.sincronizar_productos_erp(bigint, jsonb, text) to service_role;

notify pgrst, 'reload schema';
