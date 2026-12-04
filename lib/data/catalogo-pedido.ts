import "server-only";

import { resolverForma } from "@/lib/pedido/forma-pedido";
import type { ProductoPortal } from "@/lib/portal/types";
import { faltaEnLaBase } from "@/lib/data/sin-migrar";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Catálogo con el que se arman y editan pedidos (portal del cliente y panel
 * de despacho). Filtra explícitamente por tenant_id: usa service_role.
 */

export const SIN_CATEGORIA = "Otros";

/** Columnas de productos que necesita aProductoPedido (sin la forma de pedir: rige la de siempre). */
export const COLUMNAS_PRODUCTO =
  "id, sku, nombre, unidad_medida, precio, stock_actual, categorias_producto ( nombre )";

/** Igual que COLUMNAS_PRODUCTO más la forma de pedir (migración 20261204100001). */
const COLUMNAS_PRODUCTO_CON_FORMA =
  "id, sku, nombre, unidad_medida, precio, stock_actual, forma_pedido, categorias_producto ( nombre, forma_pedido )";

export type FilaProducto = {
  id: number;
  sku: string;
  nombre: string;
  unidad_medida: string;
  precio: number | string;
  stock_actual: number | string;
  forma_pedido?: unknown;
  categorias_producto: { nombre: string; forma_pedido?: unknown } | null;
};

export function aProductoPedido(fila: FilaProducto): ProductoPortal {
  return {
    id: fila.id,
    sku: fila.sku,
    nombre: fila.nombre,
    unidad: fila.unidad_medida,
    categoria: fila.categorias_producto?.nombre ?? SIN_CATEGORIA,
    precio: Number(fila.precio),
    stock: Number(fila.stock_actual),
    forma: resolverForma(fila.forma_pedido, fila.categorias_producto?.forma_pedido),
  };
}

export async function getCatalogoPedido(tenantId: number | string): Promise<ProductoPortal[]> {
  const consultar = (columnas: string) =>
    createAdminClient()
      .from("productos")
      .select(columnas)
      .eq("tenant_id", tenantId)
      .eq("activo", true)
      .order("nombre");

  let { data, error } = await consultar(COLUMNAS_PRODUCTO_CON_FORMA);
  if (faltaEnLaBase(error)) {
    // Sin la migración de forma_pedido todos se piden como siempre.
    ({ data, error } = await consultar(COLUMNAS_PRODUCTO));
  }
  if (error) throw error;
  return (data as unknown as FilaProducto[]).map(aProductoPedido);
}
