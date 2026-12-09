import { diaSemana } from "./fechas";
import type { FechaISO, LineaPedido } from "./types";

/**
 * Pedido sugerido por día de la semana. Reglas puras (sin base de datos),
 * las usan el portal del cliente y la pantalla del admin.
 *
 * Prioridad para cada día:
 *   1. Plantilla manual del admin para ese día de la semana.
 *   2. Automática: lo que el cliente pide habitualmente ese día de la semana.
 *   3. El último pedido del cliente (cualquier día).
 */

/** Un pedido pasado del cliente. El historial va del más nuevo al más viejo. */
export type PedidoHistorial = {
  fechaEntrega: FechaISO;
  lineas: LineaPedido[];
};

/** De dónde salió la sugerencia de un día. */
export type OrigenSugerencia = "plantilla" | "historial" | "ultimo" | "ninguno";

/** Cuántos pedidos del mismo día de la semana se miran (los más recientes). */
export const PEDIDOS_POR_DIA = 4;

/** Pedidos que se traen de la base para calcular las sugerencias. */
export const LIMITE_HISTORIAL = 60;

export const NOMBRES_DIA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

/** Lunes primero, como se lee una semana de trabajo. */
export const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0] as const;

/** Une las líneas repetidas de un mismo producto (sumando) y descarta cantidades ≤ 0. */
export function unirLineas(lineas: LineaPedido[]): LineaPedido[] {
  const total = new Map<number, number>();
  for (const l of lineas) {
    if (l.cantidad > 0) total.set(l.productoId, (total.get(l.productoId) ?? 0) + l.cantidad);
  }
  return [...total].map(([productoId, cantidad]) => ({ productoId, cantidad }));
}

/** Mediana; con cantidad par de valores, el mayor de los dos del medio (no deja medios sacos). */
export function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  return orden[Math.floor(orden.length / 2)];
}

/**
 * Lo que el cliente pide habitualmente el día `dia` (0 = domingo): mira sus
 * últimos PEDIDOS_POR_DIA pedidos con entrega ese día de la semana y sugiere
 * los productos que aparecen en al menos la mitad de ellos, con la cantidad
 * típica (mediana). null si nunca pidió para ese día.
 */
export function sugerenciaDelHistorial(
  historial: PedidoHistorial[],
  dia: number,
): LineaPedido[] | null {
  const pedidos = historial
    .filter((p) => diaSemana(p.fechaEntrega) === dia)
    .map((p) => unirLineas(p.lineas))
    .filter((lineas) => lineas.length > 0)
    .slice(0, PEDIDOS_POR_DIA);
  if (pedidos.length === 0) return null;

  // Cantidades de cada producto, en el orden en que aparecen (el pedido más nuevo primero).
  const cantidades = new Map<number, number[]>();
  for (const pedido of pedidos) {
    for (const { productoId, cantidad } of pedido) {
      cantidades.set(productoId, [...(cantidades.get(productoId) ?? []), cantidad]);
    }
  }

  const sugerencia: LineaPedido[] = [];
  for (const [productoId, valores] of cantidades) {
    if (valores.length * 2 >= pedidos.length) {
      sugerencia.push({ productoId, cantidad: mediana(valores) });
    }
  }
  return sugerencia;
}

/** Sugerencia de un día de la semana con su origen. Solo productos que siguen en el catálogo. */
export function sugerenciaDelDia(
  dia: number,
  plantillas: ReadonlyMap<number, LineaPedido[]>,
  historial: PedidoHistorial[],
  enCatalogo: (productoId: number) => boolean,
): { lineas: LineaPedido[]; origen: OrigenSugerencia } {
  const vigentes = (lineas: LineaPedido[]) =>
    unirLineas(lineas).filter((l) => enCatalogo(l.productoId));

  const plantilla = vigentes(plantillas.get(dia) ?? []);
  if (plantilla.length > 0) return { lineas: plantilla, origen: "plantilla" };

  const habitual = vigentes(sugerenciaDelHistorial(historial, dia) ?? []);
  if (habitual.length > 0) return { lineas: habitual, origen: "historial" };

  const ultimo = vigentes(historial[0]?.lineas ?? []);
  if (ultimo.length > 0) return { lineas: ultimo, origen: "ultimo" };

  return { lineas: [], origen: "ninguno" };
}
