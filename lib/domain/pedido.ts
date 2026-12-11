/**
 * CAPA: Dominio.
 *
 * Reglas de negocio puras del pedido. Este archivo NO puede importar nada de
 * Next, Supabase ni React: solo TypeScript, para poder testearlo sin
 * infraestructura.
 */

export const FLUJO_ESTADOS = [
  "pendiente",
  "confirmado",
  "en_preparacion",
  "despachado",
  "entregado",
] as const;

export type EstadoPedido = (typeof FLUJO_ESTADOS)[number] | "anulado";

export function siguienteEstado(estado: EstadoPedido): EstadoPedido | null {
  const idx = FLUJO_ESTADOS.indexOf(estado as (typeof FLUJO_ESTADOS)[number]);
  if (idx === -1 || idx === FLUJO_ESTADOS.length - 1) return null;
  return FLUJO_ESTADOS[idx + 1];
}

/** Quién cargó el pedido. */
export type OrigenPedido = "vendedor" | "admin" | "cliente_portal";

/**
 * Un pedido cargado desde dentro de la app (vendedor o admin) nace
 * confirmado; uno del portal del cliente, pendiente (lo confirma la empresa).
 */
export function estadoInicial(origen: OrigenPedido): EstadoPedido {
  return origen === "cliente_portal" ? "pendiente" : "confirmado";
}

/** Tope por producto en un pedido (el mismo que usa el portal). */
export const CANTIDAD_MAXIMA = 9999;

export type ProductoCatalogo = {
  id: number;
  precio: number;
  /** Marcado agotado (control manual): está en el catálogo pero no se puede pedir. */
  agotado?: boolean;
  nombre?: string;
};

export type LineaPedido = {
  productoId: number;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
};

/**
 * Arma las líneas del pedido usando SIEMPRE el precio del catálogo (nunca el
 * que pueda venir de un formulario). Ignora cantidades 0, negativas o NaN y
 * productos que no estén en el catálogo recibido.
 */
export function armarLineas(
  catalogo: ProductoCatalogo[],
  cantidades: Map<number, number>,
): LineaPedido[] {
  const lineas: LineaPedido[] = [];
  for (const producto of catalogo) {
    const cantidad = cantidades.get(producto.id);
    if (cantidad === undefined || !Number.isFinite(cantidad) || cantidad <= 0) {
      continue;
    }
    const precioUnitario = Number(producto.precio);
    lineas.push({
      productoId: producto.id,
      cantidad,
      precioUnitario,
      subtotal: cantidad * precioUnitario,
    });
  }
  return lineas;
}

export function excedeCantidadMaxima(lineas: LineaPedido[]): boolean {
  return lineas.some((linea) => linea.cantidad > CANTIDAD_MAXIMA);
}

export type TotalesPedido = { subtotal: number; descuento: number; total: number };

export function calcularTotales(lineas: LineaPedido[]): TotalesPedido {
  const subtotal = lineas.reduce((acc, linea) => acc + linea.subtotal, 0);
  const descuento = 0;
  return { subtotal, descuento, total: subtotal - descuento };
}

/** Texto de la primera entrada del historial del pedido. */
export function comentarioInicial(origen: OrigenPedido): string {
  if (origen === "vendedor") return "Tomado por el vendedor";
  if (origen === "admin") return "Cargado por un administrador";
  return "Enviado desde el portal del cliente";
}
