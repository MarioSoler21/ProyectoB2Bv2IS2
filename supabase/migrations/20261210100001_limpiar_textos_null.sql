-- Limpia el texto "null" (y marcas parecidas) que la importación con IA guardó
-- como si fuera un dato: se veía tal cual en pantalla ("Tel: null", zona
-- "null"). Desde lib/importacion/tipos.ts (esVacio) ya no entra más.
-- Idempotente: correrla de nuevo no cambia nada.
-- Misma lista que MARCAS_DE_VACIO en lib/importacion/tipos.ts.

-- Campos opcionales de clientes y usuarios: a NULL de verdad.
update public.clientes set telefono = null
  where lower(trim(telefono)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');
update public.clientes set nombre_contacto = null
  where lower(trim(nombre_contacto)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');
update public.clientes set direccion = null
  where lower(trim(direccion)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');
update public.clientes set tipo_cliente = null
  where lower(trim(tipo_cliente)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');
update public.clientes set notas = null
  where lower(trim(notas)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');
update public.usuarios set telefono = null
  where lower(trim(telefono)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');

-- Zonas llamadas "null": se sueltan de clientes y pedidos y se borran.
with basura as (
  select id from public.zonas
  where lower(trim(nombre)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n')
)
update public.clientes set zona_id = null where zona_id in (select id from basura);

with basura as (
  select id from public.zonas
  where lower(trim(nombre)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n')
)
update public.pedidos set zona_id = null where zona_id in (select id from basura);

delete from public.zonas
  where lower(trim(nombre)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');

-- Categorías llamadas "null": los productos quedan sin categoría.
with basura as (
  select id from public.categorias_producto
  where lower(trim(nombre)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n')
)
update public.productos set categoria_id = null where categoria_id in (select id from basura);

delete from public.categorias_producto
  where lower(trim(nombre)) in ('null', 'undefined', 'none', 'nan', 'n/a', 'na', '-', '--', 's/n');
