"use server";

/**
 * CAPA: Interfaz (server action).
 *
 * Solo resuelve quién está en sesión y qué cliente es, traduce el FormData a
 * la entrada del caso de uso y redirige. Las reglas (precios del catálogo,
 * estado inicial, topes, historial) viven en lib/domain + lib/aplicacion.
 */

import { medir } from "@/lib/observabilidad/log";
import { redirect } from "next/navigation";

import { crearPedido as crearPedidoCasoDeUso } from "@/lib/aplicacion/crear-pedido";
import { sesionConPermiso } from "@/lib/auth/acceso";
import { getClienteDeCartera } from "@/lib/data/catalogo";
import { repoSupabase } from "@/lib/infra/repo-supabase";
import { confirmarPedidosDespues } from "@/lib/data/whatsapp";

function leerCantidades(formData: FormData): Map<number, number> {
  const cantidades = new Map<number, number>();
  for (const [clave, valor] of formData.entries()) {
    const match = /^cantidad_(\d+)$/.exec(clave);
    if (match) cantidades.set(Number(match[1]), Number(valor));
  }
  return cantidades;
}

/**
 * Crea un pedido "desde dentro de la app" para un cliente de la cartera de
 * quien está en sesión. La venta queda a nombre del vendedor: el que la carga
 * si es vendedor, o el vendedor asignado al cliente si la carga un admin.
 */
export async function crearPedido(formData: FormData) {
  const sesion = await sesionConPermiso("tomar_pedidos");

  const cliente = await getClienteDeCartera(sesion, Number(formData.get("clienteId")));
  if (!cliente) throw new Error("Ese cliente no está en tu cartera o ya no está activo.");

  const esVendedor = sesion.rol === "vendedor";
  const origen = esVendedor ? "vendedor" : "admin";
  const pedido = await medir("pedido.crear", () => crearPedidoCasoDeUso(repoSupabase(), {
    tenantId: sesion.id,
    clienteId: cliente.id,
    zonaId: cliente.zona_id,
    vendedorId: esVendedor ? sesion.usuarioId : cliente.vendedor_id,
    empleadoId: sesion.usuarioId,
    origen,
    cantidades: leerCantidades(formData),
  }), { origen, empresa: sesion.id });

  // Si la empresa lo tiene encendido, al cliente le llega la confirmación
  // por WhatsApp después de responder (no demora ni tumba el pedido).
  confirmarPedidosDespues(Number(sesion.id), [pedido.numeroPedido]);

  redirect(`/mis-clientes?creado=${pedido.numeroPedido}`);
}
