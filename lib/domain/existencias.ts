/**
 * CAPA: Dominio (lógica pura). Cómo se decide si un producto se puede pedir.
 *
 * Dos formas de llevar las existencias, por empresa:
 *  - "manual": el admin marca cada producto disponible o agotado. Agotado se
 *    ve en el catálogo pero no se puede pedir (solo despacho lo agrega).
 *  - "cantidades": manda el stock en números (baja al despachar). En 0 o
 *    menos se puede pedir igual, "bajo pedido" (decisión 2026-12-01).
 * Con un ERP o Google Sheets conectado el stock viene del sistema: siempre
 * "cantidades", elija lo que elija la empresa.
 */

export const MODOS_EXISTENCIAS = ["manual", "cantidades"] as const;
export type ModoExistencias = (typeof MODOS_EXISTENCIAS)[number];

export type EstadoProducto = "disponible" | "bajo_pedido" | "agotado";

export function esModoExistencias(valor: unknown): valor is ModoExistencias {
  return MODOS_EXISTENCIAS.includes(valor as ModoExistencias);
}

/** El modo que de verdad se aplica. */
export function modoEfectivo(configurado: ModoExistencias, integracionActiva: boolean): ModoExistencias {
  return integracionActiva ? "cantidades" : configurado;
}

export function estadoProducto(
  modo: ModoExistencias,
  producto: { disponible: boolean; stock: number },
): EstadoProducto {
  if (modo === "manual") return producto.disponible ? "disponible" : "agotado";
  return producto.stock > 0 ? "disponible" : "bajo_pedido";
}

export const sePuedePedir = (estado: EstadoProducto) => estado !== "agotado";

/** Mensaje cuando un pedido trae productos agotados (el servidor no lo acepta). */
export function errorAgotados(nombres: readonly string[]): string {
  if (nombres.length === 1) return `${nombres[0]} está agotado. Quítalo del pedido para enviarlo.`;
  const lista = nombres.slice(0, 3).join(", ") + (nombres.length > 3 ? ` y ${nombres.length - 3} más` : "");
  return `Hay productos agotados en el pedido (${lista}). Quítalos para enviarlo.`;
}
