/**
 * CAPA: Puerto.
 *
 * Contratos que el caso de uso necesita del mundo exterior. Los adaptadores
 * de lib/infra/ los implementan (Supabase, memoria, ...).
 * Sin imports de Next/Supabase/React.
 */

import type {
  EstadoPedido,
  LineaPedido,
  OrigenPedido,
  ProductoCatalogo,
} from "./pedido";
import type { CondicionPago } from "./cuentas";

export type NuevoPedido = {
  tenantId: string;
  clienteId: number;
  zonaId: number | null;
  /** Vendedor al que se le acredita la venta (null = sin vendedor). */
  vendedorId: number | null;
  origen: OrigenPedido;
  estado: EstadoPedido;
  lineas: LineaPedido[];
  subtotal: number;
  descuento: number;
  total: number;
  /** Primera entrada del historial del pedido. */
  historial: { empleadoId: number | null; comentario: string };
  /** Contado o crédito. Sin valor, la base toma la del cliente. */
  condicionPago?: CondicionPago;
};

export type PedidoGuardado = { id: number; numeroPedido: number };

export interface PedidoRepository {
  /**
   * Productos ACTIVOS del tenant que el cliente puede pedir, con SU precio
   * (precio especial o descuento del cliente; si no, el de lista).
   */
  catalogoActivo(tenantId: string, clienteId: number): Promise<ProductoCatalogo[]>;
  /**
   * Persiste pedido + líneas + historial y devuelve id y número correlativo.
   * Si las líneas no se pueden guardar, no debe quedar un pedido vivo sin
   * líneas.
   */
  guardar(pedido: NuevoPedido): Promise<PedidoGuardado>;
}
