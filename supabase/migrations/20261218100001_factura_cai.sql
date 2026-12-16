-- =============================================================================
-- Factura fiscal con CAI (régimen de facturación del SAR, Honduras)
-- =============================================================================
-- Datos fiscales de la empresa (tenants), del cliente (clientes) y la tasa de
-- ISV de cada producto. Rangos autorizados por el SAR (rangos_cai). La tabla
-- facturas (migración 009, sin uso hasta ahora) suma los datos fiscales: se
-- guarda una copia de lo impreso (emisor, cliente, CAI, rango) para que la
-- factura no cambie si después cambian los datos de la empresa o del cliente.
--
-- public.emitir_factura asigna el número del rango y guarda la factura y su
-- detalle en UNA transacción, con el rango bloqueado (FOR UPDATE): dos
-- emisiones al mismo tiempo nunca reciben el mismo número.
--
-- Desde 2027 el SAR pasa por etapas a la factura electrónica; mientras a la
-- empresa no le toque, el CAI sigue vigente. Revisar con un contador.
-- =============================================================================

-- Datos fiscales de la empresa -------------------------------------------------
alter table public.tenants
  add column if not exists razon_social         text,
  add column if not exists rtn                  text check (rtn is null or rtn ~ '^\d{14}$'),
  add column if not exists direccion_fiscal     text,
  add column if not exists telefono_fiscal      text,
  add column if not exists correo_fiscal        text,
  add column if not exists precios_incluyen_isv boolean not null default false;

comment on column public.tenants.precios_incluyen_isv is
  'true = los precios del catálogo ya traen el ISV; la factura lo separa.';

-- Datos fiscales del cliente -----------------------------------------------------
alter table public.clientes
  add column if not exists rtn          text check (rtn is null or rtn ~ '^\d{14}$'),
  add column if not exists razon_social text;

comment on column public.clientes.razon_social is
  'Nombre para la factura. Vacío = nombre del negocio.';

-- Tasa de ISV del producto -------------------------------------------------------
alter table public.productos
  add column if not exists tasa_isv smallint not null default 15 check (tasa_isv in (0, 15, 18));

comment on column public.productos.tasa_isv is
  'ISV del producto: 15, 18 o 0 (exento).';

-- Rangos autorizados ---------------------------------------------------------------
create table if not exists public.rangos_cai (
  id               bigint generated always as identity primary key,
  tenant_id        bigint not null references public.tenants(id),
  cai              text not null check (cai ~ '^[0-9A-F]{6}(-[0-9A-F]{6}){4}-[0-9A-F]{2}$'),
  establecimiento  text not null check (establecimiento ~ '^\d{3}$'),
  punto_emision    text not null check (punto_emision ~ '^\d{3}$'),
  tipo_documento   text not null default '01' check (tipo_documento ~ '^\d{2}$'),
  desde            integer not null check (desde >= 1),
  hasta            integer not null check (hasta <= 99999999),
  siguiente        integer not null,
  fecha_limite     date not null,
  activo           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint rangos_cai_orden check (hasta >= desde and siguiente between desde and hasta + 1)
);

comment on table public.rangos_cai is
  'Rangos de facturas autorizados por el SAR (CAI). siguiente = próximo correlativo.';

create index if not exists idx_rangos_cai_tenant on public.rangos_cai (tenant_id, activo);

drop trigger if exists trg_rangos_cai_set_updated_at on public.rangos_cai;
create trigger trg_rangos_cai_set_updated_at
  before update on public.rangos_cai
  for each row
  execute function public.set_updated_at();

alter table public.rangos_cai enable row level security;
alter table public.rangos_cai force row level security;
drop policy if exists tenant_isolation on public.rangos_cai;
create policy tenant_isolation on public.rangos_cai
  for all
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

-- Facturas: datos fiscales ---------------------------------------------------------
alter table public.facturas
  add column if not exists rango_id             bigint references public.rangos_cai(id),
  add column if not exists numero_fiscal        text,
  add column if not exists cai                  text,
  add column if not exists rango_texto          text,
  add column if not exists fecha_limite         date,
  add column if not exists emisor               jsonb,
  add column if not exists cliente_id           bigint references public.clientes(id),
  add column if not exists cliente_nombre       text,
  add column if not exists cliente_rtn          text,
  add column if not exists cliente_direccion    text,
  add column if not exists importe_exento       numeric(12, 2) not null default 0,
  add column if not exists importe_exonerado    numeric(12, 2) not null default 0,
  add column if not exists gravado_15           numeric(12, 2) not null default 0,
  add column if not exists gravado_18           numeric(12, 2) not null default 0,
  add column if not exists isv_15               numeric(12, 2) not null default 0,
  add column if not exists isv_18               numeric(12, 2) not null default 0,
  add column if not exists orden_compra_exenta  text,
  add column if not exists constancia_exonerado text,
  add column if not exists registro_sag         text,
  add column if not exists condicion_pago       text,
  add column if not exists emitida_por          bigint references public.usuarios(id),
  add column if not exists anulada_por          bigint references public.usuarios(id),
  add column if not exists anulada_at           timestamptz,
  add column if not exists motivo_anulacion     text;

comment on column public.facturas.emisor is
  'Copia de los datos fiscales de la empresa al emitir (razón social, RTN, dirección, teléfono, correo).';
comment on column public.facturas.rango_texto is
  'Rango autorizado tal como se imprime: 000-001-01-00000001 al 000-001-01-00000500.';

-- Un número fiscal no se repite; un pedido tiene a lo sumo una factura viva.
create unique index if not exists facturas_tenant_numero_fiscal_key
  on public.facturas (tenant_id, numero_fiscal)
  where numero_fiscal is not null;
create unique index if not exists facturas_pedido_vigente_key
  on public.facturas (tenant_id, pedido_id)
  where estado <> 'anulada';

alter table public.detalle_factura
  add column if not exists descripcion  text,
  add column if not exists tasa_isv     smallint not null default 15 check (tasa_isv in (0, 15, 18)),
  add column if not exists precio_base  numeric(12, 2);

comment on column public.detalle_factura.precio_base is
  'Precio unitario sin ISV.';

-- Emisión atómica ------------------------------------------------------------------
-- p_datos: { cliente_id, cliente_nombre, cliente_rtn, cliente_direccion, emisor,
--   subtotal, total, importe_exento, importe_exonerado, gravado_15, gravado_18,
--   isv_15, isv_18, orden_compra_exenta, constancia_exonerado, registro_sag,
--   condicion_pago,
--   lineas: [{ producto_id, descripcion, cantidad, precio_unitario,
--              precio_base, importe, tasa_isv }] }
-- Los importes los calcula la app (lib/domain/factura.ts); esta función solo
-- asigna el número y guarda todo junto.
create or replace function public.emitir_factura(
  p_tenant_id   bigint,
  p_pedido_id   bigint,
  p_rango_id    bigint,
  p_emitida_por bigint,
  p_datos       jsonb
) returns jsonb
language plpgsql
as $$
declare
  v_rango   public.rangos_cai%rowtype;
  v_hoy     date := (now() at time zone 'America/Tegucigalpa')::date;
  v_numero  text;
  v_prefijo text;
  v_id      bigint;
  v_linea   jsonb;
begin
  select * into v_rango
    from public.rangos_cai
   where id = p_rango_id and tenant_id = p_tenant_id
   for update;

  if not found then raise exception 'RANGO_NO_EXISTE'; end if;
  if not v_rango.activo then raise exception 'RANGO_INACTIVO'; end if;
  if v_hoy > v_rango.fecha_limite then raise exception 'RANGO_VENCIDO'; end if;
  if v_rango.siguiente > v_rango.hasta then raise exception 'RANGO_AGOTADO'; end if;

  if not exists (
    select 1 from public.pedidos
     where id = p_pedido_id and tenant_id = p_tenant_id and estado in ('despachado', 'entregado')
  ) then
    raise exception 'PEDIDO_NO_EXISTE';
  end if;

  if jsonb_array_length(coalesce(p_datos -> 'lineas', '[]'::jsonb)) = 0 then
    raise exception 'SIN_LINEAS';
  end if;

  v_prefijo := v_rango.establecimiento || '-' || v_rango.punto_emision || '-' || v_rango.tipo_documento || '-';
  v_numero := v_prefijo || lpad(v_rango.siguiente::text, 8, '0');

  insert into public.facturas (
    tenant_id, pedido_id, subtotal, isv, total, estado, fecha,
    rango_id, numero_fiscal, cai, rango_texto, fecha_limite, emisor,
    cliente_id, cliente_nombre, cliente_rtn, cliente_direccion,
    importe_exento, importe_exonerado, gravado_15, gravado_18, isv_15, isv_18,
    orden_compra_exenta, constancia_exonerado, registro_sag, condicion_pago, emitida_por
  ) values (
    p_tenant_id, p_pedido_id,
    (p_datos ->> 'subtotal')::numeric,
    coalesce((p_datos ->> 'isv_15')::numeric, 0) + coalesce((p_datos ->> 'isv_18')::numeric, 0),
    (p_datos ->> 'total')::numeric,
    'emitida', now(),
    v_rango.id, v_numero, v_rango.cai,
    v_prefijo || lpad(v_rango.desde::text, 8, '0') || ' al ' || v_prefijo || lpad(v_rango.hasta::text, 8, '0'),
    v_rango.fecha_limite,
    p_datos -> 'emisor',
    (p_datos ->> 'cliente_id')::bigint,
    p_datos ->> 'cliente_nombre',
    nullif(p_datos ->> 'cliente_rtn', ''),
    nullif(p_datos ->> 'cliente_direccion', ''),
    coalesce((p_datos ->> 'importe_exento')::numeric, 0),
    coalesce((p_datos ->> 'importe_exonerado')::numeric, 0),
    coalesce((p_datos ->> 'gravado_15')::numeric, 0),
    coalesce((p_datos ->> 'gravado_18')::numeric, 0),
    coalesce((p_datos ->> 'isv_15')::numeric, 0),
    coalesce((p_datos ->> 'isv_18')::numeric, 0),
    nullif(p_datos ->> 'orden_compra_exenta', ''),
    nullif(p_datos ->> 'constancia_exonerado', ''),
    nullif(p_datos ->> 'registro_sag', ''),
    nullif(p_datos ->> 'condicion_pago', ''),
    p_emitida_por
  )
  returning id into v_id;

  for v_linea in select * from jsonb_array_elements(p_datos -> 'lineas') loop
    insert into public.detalle_factura (
      tenant_id, factura_id, producto_id, descripcion, cantidad,
      precio_unitario, precio_base, importe, tasa_isv
    ) values (
      p_tenant_id, v_id,
      (v_linea ->> 'producto_id')::bigint,
      v_linea ->> 'descripcion',
      (v_linea ->> 'cantidad')::numeric,
      (v_linea ->> 'precio_unitario')::numeric,
      (v_linea ->> 'precio_base')::numeric,
      (v_linea ->> 'importe')::numeric,
      (v_linea ->> 'tasa_isv')::smallint
    );
  end loop;

  update public.rangos_cai set siguiente = siguiente + 1 where id = v_rango.id;

  return jsonb_build_object('id', v_id, 'numero_fiscal', v_numero);
end;
$$;

comment on function public.emitir_factura(bigint, bigint, bigint, bigint, jsonb) is
  'Asigna el siguiente número del rango CAI y guarda factura + detalle en una transacción.';

revoke all on function public.emitir_factura(bigint, bigint, bigint, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.emitir_factura(bigint, bigint, bigint, bigint, jsonb) to service_role;
