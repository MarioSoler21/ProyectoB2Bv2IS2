/**
 * CAPA: Dominio (reglas puras, sin base ni React).
 *
 * Condiciones comerciales de un cliente: qué productos del catálogo ve y a
 * qué precio. Orden de precedencia del precio:
 *   1. precio especial del producto para ese cliente;
 *   2. precio de lista con el descuento general del cliente;
 *   3. precio de lista.
 * Un producto marcado como no disponible no aparece ni se puede pedir.
 */

export type CondicionProducto = {
  disponible: boolean;
  /** null = sin precio especial (aplica el descuento general, si hay). */
  precioEspecial: number | null;
};

export type CondicionesCliente = {
  /** 0–100. */
  descuentoPct: number;
  porProducto: ReadonlyMap<number, CondicionProducto>;
};

/** Cliente sin ajustes: ve el catálogo normal a precio de lista. */
export const SIN_CONDICIONES: CondicionesCliente = { descuentoPct: 0, porProducto: new Map() };

const redondear = (valor: number) => Math.round(valor * 100) / 100;

export function precioParaCliente(
  productoId: number,
  precioLista: number,
  condiciones: CondicionesCliente,
): number {
  const especial = condiciones.porProducto.get(productoId)?.precioEspecial;
  if (especial !== null && especial !== undefined) return redondear(especial);
  const descuento = Math.min(Math.max(condiciones.descuentoPct, 0), 100);
  return redondear(precioLista * (1 - descuento / 100));
}

export function disponibleParaCliente(productoId: number, condiciones: CondicionesCliente): boolean {
  return condiciones.porProducto.get(productoId)?.disponible !== false;
}

/**
 * Catálogo tal como lo ve el cliente: sin los productos ocultos y con su
 * precio. Sirve para cualquier forma de producto que tenga `id` y `precio`.
 */
export function aplicarCondiciones<T extends { id: number; precio: number }>(
  catalogo: readonly T[],
  condiciones: CondicionesCliente,
): T[] {
  return catalogo
    .filter((p) => disponibleParaCliente(p.id, condiciones))
    .map((p) => ({ ...p, precio: precioParaCliente(p.id, p.precio, condiciones) }));
}

/** Para mostrar: si el cliente tiene algún ajuste (descuento u excepciones). */
export function tieneCondiciones(condiciones: CondicionesCliente): boolean {
  return condiciones.descuentoPct > 0 || condiciones.porProducto.size > 0;
}

/**
 * Solo se guarda lo que se aparta de lo normal: un cliente que ve el producto
 * a precio normal no necesita fila (se borra si la había).
 */
export function esExcepcion(condicion: CondicionProducto): boolean {
  return !condicion.disponible || condicion.precioEspecial !== null;
}
