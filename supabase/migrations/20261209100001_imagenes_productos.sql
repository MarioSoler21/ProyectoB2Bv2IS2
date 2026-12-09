-- =============================================================================
-- Fotos de productos
-- =============================================================================
-- Cada producto puede tener una foto: se sube a mano desde /admin/productos o
-- la saca la IA del catálogo al importar (Excel, Word o PDF). Se guarda en el
-- bucket público "productos" de Supabase Storage, en una carpeta por empresa
-- (tenant-<id>/...). La app sube con service_role: no hace falta política de
-- escritura para usuarios; la lectura es pública porque el portal del cliente
-- no tiene sesión.
-- =============================================================================

alter table public.productos
  add column if not exists imagen_url text;

comment on column public.productos.imagen_url is
  'URL pública de la foto (bucket de Storage "productos" o un enlace https). Null = sin foto.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'productos',
  'productos',
  true,
  2 * 1024 * 1024,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- importar_productos: igual que en 20261130100001, más la foto. imagen_url
-- (opcional) es la URL que la app ya subió a Storage o un enlace https; si la
-- fila no trae foto, el producto conserva la que tenía.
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
      (tenant_id, sku, nombre, categoria_id, unidad_medida, precio, costo, stock_minimo, imagen_url)
    values (
      p_tenant_id,
      btrim(v_fila ->> 'sku'),
      btrim(v_fila ->> 'nombre'),
      v_categoria_id,
      coalesce(nullif(v_fila ->> 'unidad_medida', ''), 'unidad'),
      coalesce((v_fila ->> 'precio')::numeric, 0),
      coalesce((v_fila ->> 'costo')::numeric, 0),
      coalesce((v_fila ->> 'stock_minimo')::numeric, 0),
      nullif(btrim(v_fila ->> 'imagen_url'), '')
    )
    on conflict (tenant_id, sku) do update set
      nombre = excluded.nombre,
      categoria_id = coalesce(excluded.categoria_id, pr.categoria_id),
      unidad_medida = excluded.unidad_medida,
      precio = excluded.precio,
      costo = excluded.costo,
      stock_minimo = excluded.stock_minimo,
      imagen_url = coalesce(excluded.imagen_url, pr.imagen_url)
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

-- Para que PostgREST vea la columna nueva sin reiniciar.
notify pgrst, 'reload schema';
