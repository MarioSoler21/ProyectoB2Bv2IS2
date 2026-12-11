import "server-only";

import { estadosDeEmpresa } from "@/lib/data/existencias";
import type { EstadoProducto } from "@/lib/domain/existencias";
import type { ProductoPortal } from "@/lib/portal/types";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Catálogo con el que se arman y editan pedidos (portal del cliente y panel
 * de despacho). Filtra explícitamente por tenant_id: usa service_role.
 */

export const SIN_CATEGORIA = "Otros";

/** Columnas de productos que necesita aProductoPedido. */
export const COLUMNAS_PRODUCTO =
  "id, sku, nombre, unidad_medida, precio, stock_actual, imagen_url, categorias_producto ( nombre )";

export type FilaProducto = {
  id: number;
  sku: string;
  nombre: string;
  unidad_medida: string;
  precio: number | string;
  stock_actual: number | string;
  imagen_url: string | null;
  categorias_producto: { nombre: string } | null;
};

/** estado por defecto: por cantidades (productos retirados, demo). */
export function aProductoPedido(fila: FilaProducto, estado?: EstadoProducto): ProductoPortal {
  const stock = Number(fila.stock_actual);
  return {
    id: fila.id,
    sku: fila.sku,
    nombre: fila.nombre,
    unidad: fila.unidad_medida,
    categoria: fila.categorias_producto?.nombre ?? SIN_CATEGORIA,
    precio: Number(fila.precio),
    stock,
    estado: estado ?? (stock > 0 ? "disponible" : "bajo_pedido"),
    imagenUrl: fila.imagen_url,
  };
}

export async function getCatalogoPedido(tenantId: number | string): Promise<ProductoPortal[]> {
  const [{ data, error }, estadoDe] = await Promise.all([
    createAdminClient()
      .from("productos")
      .select(COLUMNAS_PRODUCTO)
      .eq("tenant_id", tenantId)
      .eq("activo", true)
      .order("nombre"),
    estadosDeEmpresa(tenantId),
  ]);

  if (error) throw error;
  return (data as unknown as FilaProducto[]).map((fila) =>
    aProductoPedido(fila, estadoDe({ id: fila.id, stock: Number(fila.stock_actual) })),
  );
}
