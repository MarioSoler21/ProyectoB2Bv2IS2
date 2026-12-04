-- =============================================================================
-- 018 - forma_pedido en categorias_producto y productos
-- =============================================================================
-- Como se pide cada producto (por unidad, por medida, por peso o por caja):
-- paso del + / -, minimo y decimales. Se configura en la categoria y un
-- producto puntual la puede cambiar (gana la del producto). NULL = como
-- siempre (de a 1, hasta 2 decimales). La forma del JSON la valida la app
-- (lib/pedido/forma-pedido.ts); aca solo se exige que sea un objeto.
-- Idempotente: se puede correr mas de una vez sin romper nada.
-- =============================================================================

alter table public.categorias_producto
  add column if not exists forma_pedido jsonb;

alter table public.productos
  add column if not exists forma_pedido jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'categorias_producto_forma_pedido_objeto') then
    alter table public.categorias_producto
      add constraint categorias_producto_forma_pedido_objeto
      check (forma_pedido is null or jsonb_typeof(forma_pedido) = 'object');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'productos_forma_pedido_objeto') then
    alter table public.productos
      add constraint productos_forma_pedido_objeto
      check (forma_pedido is null or jsonb_typeof(forma_pedido) = 'object');
  end if;
end $$;

comment on column public.categorias_producto.forma_pedido is
  'Forma de pedir por defecto de la categoria: {tipo, paso, minimo, decimales}. NULL = de a 1.';
comment on column public.productos.forma_pedido is
  'Forma de pedir propia del producto; si es NULL usa la de su categoria.';

-- Para que PostgREST vea los cambios sin reiniciar.
notify pgrst, 'reload schema';
