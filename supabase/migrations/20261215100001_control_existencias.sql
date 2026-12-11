-- =============================================================================
-- Control de existencias: manual (disponible / agotado) o por cantidades
-- =============================================================================
-- Muchas distribuidoras no llevan el inventario en Pedidly ni tienen un ERP
-- conectado: para ellas el stock en números no sirve (todo queda en 0 o en
-- negativo). Con el modo "manual" el admin marca cada producto como
-- disponible o agotado; un agotado sigue en el catálogo pero el cliente y el
-- vendedor no lo pueden pedir.
--
-- tenants.control_existencias:
--   'manual'     → manda productos.disponible (por defecto).
--   'cantidades' → manda productos.stock_actual (baja al despachar); en 0 se
--                  puede pedir "bajo pedido", como hasta ahora.
-- Si la empresa tiene un ERP o Google Sheets conectado, la app usa siempre
-- 'cantidades' (el stock viene del sistema), sin importar esta columna.
-- =============================================================================

alter table public.tenants
  add column if not exists control_existencias text not null default 'manual';

alter table public.tenants
  drop constraint if exists tenants_control_existencias_check;
alter table public.tenants
  add constraint tenants_control_existencias_check
  check (control_existencias in ('manual', 'cantidades'));

comment on column public.tenants.control_existencias is
  'manual = el admin marca disponible/agotado; cantidades = stock_actual. Con ERP o Sheets conectado se usa cantidades.';

alter table public.productos
  add column if not exists disponible boolean not null default true;

comment on column public.productos.disponible is
  'Modo manual: false = agotado (se ve en el catálogo pero no se puede pedir).';
