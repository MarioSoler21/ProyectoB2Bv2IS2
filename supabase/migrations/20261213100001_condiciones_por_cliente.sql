-- =============================================================================
-- Condiciones por cliente: qué productos ve y a qué precio
-- =============================================================================
-- Cada empresa puede ajustar el catálogo cliente por cliente:
--   * clientes.descuento_pct: descuento general (0–100 %) sobre el precio de lista.
--   * cliente_productos: excepciones por producto. disponible = false lo oculta
--     para ese cliente; precio_especial fija su precio (gana sobre el descuento).
-- Sin filas ni descuento, el cliente ve el catálogo normal (como hasta ahora).
-- El precio se resuelve en el servidor al armar el pedido (portal, vendedor y
-- despacho): nunca se confía en un precio que venga del navegador.
-- =============================================================================

alter table public.clientes
  add column if not exists descuento_pct numeric(5, 2) not null default 0;

alter table public.clientes
  drop constraint if exists clientes_descuento_pct_rango;
alter table public.clientes
  add constraint clientes_descuento_pct_rango check (descuento_pct >= 0 and descuento_pct <= 100);

comment on column public.clientes.descuento_pct is
  'Descuento general del cliente sobre el precio de lista (0–100). Un precio especial por producto gana sobre este descuento.';

create table if not exists public.cliente_productos (
  id               bigint generated always as identity primary key,
  tenant_id        bigint not null references public.tenants(id),
  cliente_id       bigint not null references public.clientes(id),
  producto_id      bigint not null references public.productos(id),
  disponible       boolean not null default true,
  precio_especial  numeric(12, 2),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint cliente_productos_unico unique (cliente_id, producto_id),
  constraint cliente_productos_precio_valido check (precio_especial is null or precio_especial >= 0)
);

comment on table public.cliente_productos is
  'Excepciones del catálogo por cliente: ocultar un producto (disponible = false) o darle un precio especial.';

create index if not exists cliente_productos_tenant_cliente_idx
  on public.cliente_productos (tenant_id, cliente_id);

-- Mismo aislamiento por empresa que el resto de las tablas (ver 20260902100011).
alter table public.cliente_productos enable row level security;
alter table public.cliente_productos force row level security;
drop policy if exists tenant_isolation on public.cliente_productos;
create policy tenant_isolation on public.cliente_productos
  for all
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());
