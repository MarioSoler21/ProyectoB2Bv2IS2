import "server-only";

import { LIMITE_HISTORIAL, type PedidoHistorial } from "@/lib/portal/sugerencias";
import type { LineaPedido } from "@/lib/portal/types";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Datos del pedido sugerido (plantillas manuales e historial). Service role:
 * todas las consultas filtran explícitamente por tenant y cliente.
 */

type FilaItem = { producto_id: number; cantidad: number | string };

/** Plantilla manual por día de la semana (0 = domingo). */
export async function plantillasCliente(
  tenantId: number | string,
  clienteId: number,
): Promise<Map<number, LineaPedido[]>> {
  const { data, error } = await createAdminClient()
    .from("plantillas_pedido")
    .select("producto_id, dia_semana, cantidad_sugerida")
    .eq("tenant_id", tenantId)
    .eq("cliente_id", clienteId)
    .order("id");
  if (error) throw error;

  const porDia = new Map<number, LineaPedido[]>();
  for (const fila of data) {
    const linea = { productoId: fila.producto_id, cantidad: Number(fila.cantidad_sugerida) };
    porDia.set(fila.dia_semana, [...(porDia.get(fila.dia_semana) ?? []), linea]);
  }
  return porDia;
}

/** Últimos pedidos no anulados del cliente, del más nuevo al más viejo (por fecha de entrega). */
export async function historialCliente(
  tenantId: number | string,
  clienteId: number,
): Promise<PedidoHistorial[]> {
  const { data, error } = await createAdminClient()
    .from("pedidos")
    .select("fecha_entrega, pedido_items ( producto_id, cantidad )")
    .eq("tenant_id", tenantId)
    .eq("cliente_id", clienteId)
    .neq("estado", "anulado")
    .order("fecha_entrega", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(LIMITE_HISTORIAL);
  if (error) throw error;

  return data.map((p) => ({
    fechaEntrega: p.fecha_entrega,
    lineas: ((p.pedido_items ?? []) as FilaItem[]).map((i) => ({
      productoId: i.producto_id,
      cantidad: Number(i.cantidad),
    })),
  }));
}

/**
 * Reemplaza la plantilla de un día. Con `lineas` vacío, el día vuelve a la
 * sugerencia automática. Sin transacción vía PostgREST: si el insert falla,
 * se restaura lo que había.
 */
export async function guardarPlantillaDia(
  tenantId: number | string,
  clienteId: number,
  dia: number,
  lineas: LineaPedido[],
): Promise<void> {
  const supabase = createAdminClient();
  const filtro = { tenant_id: tenantId, cliente_id: clienteId, dia_semana: dia };
  const filas = (ls: LineaPedido[]) =>
    ls.map((l) => ({ ...filtro, producto_id: l.productoId, cantidad_sugerida: l.cantidad }));

  const { data: anteriores, error: errorLeer } = await supabase
    .from("plantillas_pedido")
    .select("producto_id, cantidad_sugerida")
    .match(filtro)
    .order("id");
  if (errorLeer) throw errorLeer;

  const { error: errorBorrar } = await supabase.from("plantillas_pedido").delete().match(filtro);
  if (errorBorrar) throw errorBorrar;
  if (lineas.length === 0) return;

  const { error } = await supabase.from("plantillas_pedido").insert(filas(lineas));
  if (error) {
    if (anteriores.length > 0) {
      await supabase.from("plantillas_pedido").insert(
        filas(anteriores.map((a) => ({ productoId: a.producto_id, cantidad: Number(a.cantidad_sugerida) }))),
      );
    }
    throw error;
  }
}
