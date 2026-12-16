/**
 * CAPA: Caso de uso (aplicación).
 *
 * Orquesta el dominio y el puerto para crear un pedido. Recibe el
 * repositorio por parámetro (inyección de dependencias): Supabase en
 * producción, un fake en memoria en los tests.
 */

import {
  CANTIDAD_MAXIMA,
  armarLineas,
  calcularTotales,
  comentarioInicial,
  estadoInicial,
  excedeCantidadMaxima,
  type OrigenPedido,
} from "@/lib/domain/pedido";
import type { CondicionPago } from "@/lib/domain/cuentas";
import { errorAgotados } from "@/lib/domain/existencias";
import type { PedidoGuardado, PedidoRepository } from "@/lib/domain/puertos";

export type CrearPedidoInput = {
  tenantId: string;
  clienteId: number;
  zonaId: number | null;
  vendedorId: number | null;
  /** Quién lo carga (queda en el historial). */
  empleadoId: number | null;
  origen: OrigenPedido;
  cantidades: Map<number, number>;
  /** Contado o crédito elegido al crear. Sin valor, el del cliente. */
  condicionPago?: CondicionPago;
};

export const ERROR_SIN_LINEAS = "Elige al menos un producto con cantidad mayor a cero.";
export const ERROR_CANTIDAD_MAXIMA = `La cantidad máxima por producto es ${CANTIDAD_MAXIMA}.`;

export async function crearPedido(
  repo: PedidoRepository,
  { tenantId, clienteId, zonaId, vendedorId, empleadoId, origen, cantidades, condicionPago }: CrearPedidoInput,
): Promise<PedidoGuardado> {
  const catalogo = await repo.catalogoActivo(tenantId, clienteId);
  const agotados = catalogo.filter((p) => p.agotado && (cantidades.get(p.id) ?? 0) > 0);
  if (agotados.length > 0) {
    throw new Error(errorAgotados(agotados.map((p) => p.nombre ?? `Producto ${p.id}`)));
  }
  const lineas = armarLineas(catalogo, cantidades);

  if (lineas.length === 0) throw new Error(ERROR_SIN_LINEAS);
  if (excedeCantidadMaxima(lineas)) throw new Error(ERROR_CANTIDAD_MAXIMA);

  return repo.guardar({
    tenantId,
    clienteId,
    zonaId,
    vendedorId,
    origen,
    estado: estadoInicial(origen),
    lineas,
    ...calcularTotales(lineas),
    historial: { empleadoId, comentario: comentarioInicial(origen) },
    ...(condicionPago ? { condicionPago } : {}),
  });
}
