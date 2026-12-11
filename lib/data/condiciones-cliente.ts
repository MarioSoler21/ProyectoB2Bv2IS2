import "server-only";

import {
  SIN_CONDICIONES,
  type CondicionesCliente,
  type CondicionProducto,
} from "@/lib/domain/condiciones-cliente";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Lectura y guardado de las condiciones por cliente (migración
 * 20261213100001). Si la migración todavía no se aplicó, la lectura devuelve
 * SIN_CONDICIONES: todo sigue funcionando a precio de lista.
 */

export async function condicionesCliente(
  tenantId: number | string,
  clienteId: number,
): Promise<CondicionesCliente> {
  const supabase = createAdminClient();
  const [cliente, filas] = await Promise.all([
    supabase
      .from("clientes")
      .select("descuento_pct")
      .eq("tenant_id", tenantId)
      .eq("id", clienteId)
      .maybeSingle(),
    supabase
      .from("cliente_productos")
      .select("producto_id, disponible, precio_especial")
      .eq("tenant_id", tenantId)
      .eq("cliente_id", clienteId),
  ]);

  for (const r of [cliente, filas]) {
    if (r.error) {
      if (faltaMigracion(r.error)) return SIN_CONDICIONES;
      throw r.error;
    }
  }

  const porProducto = new Map<number, CondicionProducto>();
  for (const f of filas.data ?? []) {
    porProducto.set(Number(f.producto_id), {
      disponible: f.disponible,
      precioEspecial: f.precio_especial === null ? null : Number(f.precio_especial),
    });
  }
  return { descuentoPct: Number(cliente.data?.descuento_pct ?? 0), porProducto };
}

export type FilaCondicion = { productoId: number } & CondicionProducto;

/**
 * Reemplaza las condiciones de un cliente. Solo se guardan las excepciones
 * (productos ocultos o con precio especial); lo demás queda a precio normal.
 * Sin transacción vía PostgREST: si el insert falla, se restaura lo que había.
 */
export async function guardarCondiciones(
  tenantId: number | string,
  clienteId: number,
  descuentoPct: number,
  filas: FilaCondicion[],
): Promise<void> {
  const supabase = createAdminClient();
  const filtro = { tenant_id: tenantId, cliente_id: clienteId };
  const excepciones = filas.filter((f) => !f.disponible || f.precioEspecial !== null);
  const aFilas = (fs: FilaCondicion[]) =>
    fs.map((f) => ({
      ...filtro,
      producto_id: f.productoId,
      disponible: f.disponible,
      precio_especial: f.precioEspecial,
    }));

  const { error: errorDescuento } = await supabase
    .from("clientes")
    .update({ descuento_pct: descuentoPct })
    .eq("tenant_id", tenantId)
    .eq("id", clienteId);
  if (errorDescuento) throw errorDescuento;

  const { data: anteriores, error: errorLeer } = await supabase
    .from("cliente_productos")
    .select("producto_id, disponible, precio_especial")
    .match(filtro);
  if (errorLeer) throw errorLeer;

  const { error: errorBorrar } = await supabase.from("cliente_productos").delete().match(filtro);
  if (errorBorrar) throw errorBorrar;
  if (excepciones.length === 0) return;

  const { error } = await supabase.from("cliente_productos").insert(aFilas(excepciones));
  if (error) {
    if (anteriores.length > 0) {
      await supabase.from("cliente_productos").insert(
        aFilas(
          anteriores.map((a) => ({
            productoId: Number(a.producto_id),
            disponible: a.disponible,
            precioEspecial: a.precio_especial === null ? null : Number(a.precio_especial),
          })),
        ),
      );
    }
    throw error;
  }
}
