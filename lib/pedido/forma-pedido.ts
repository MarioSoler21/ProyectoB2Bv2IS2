import { z } from "zod";

/**
 * "Forma de pedir" un producto: qué cantidades acepta y cómo se mueve el
 * selector + / −. Se configura en la categoría y se puede cambiar en un
 * producto puntual (gana la del producto). Sin ninguna, rige
 * FORMA_POR_DEFECTO, que es como se pedía antes de existir esto.
 *
 * Reglas puras: las usan el portal, el panel y el servidor (que vuelve a
 * validar todo lo que llega del navegador).
 */

export const TIPOS_FORMA = ["unidad", "medida", "peso", "multiplo"] as const;
export type TipoForma = (typeof TIPOS_FORMA)[number];

export type FormaPedido = {
  tipo: TipoForma;
  /** Cuánto suma o resta cada toque de + / −. En "multiplo", el tamaño del paquete. */
  paso: number;
  /** Cantidad mínima por línea. */
  minimo: number;
  /** Decimales que se aceptan al escribir la cantidad (0 = solo enteros). */
  decimales: number;
};

/** Lo de siempre: + / − de a uno y hasta 2 decimales tipeados (hay productos por libra). */
export const FORMA_POR_DEFECTO: FormaPedido = {
  tipo: "unidad",
  paso: 1,
  minimo: 0.01,
  decimales: 2,
};

export type PlantillaForma = {
  tipo: TipoForma;
  nombre: string;
  descripcion: string;
  ejemplo: string;
  valores: FormaPedido;
};

/** Plantillas que ofrece el admin; al elegir una se cargan sus valores y se pueden ajustar. */
export const PLANTILLAS_FORMA: readonly PlantillaForma[] = [
  {
    tipo: "unidad",
    nombre: "Por unidad",
    descripcion: "Cantidades enteras, de a una.",
    ejemplo: "Abarrotes, piezas sueltas",
    valores: { tipo: "unidad", paso: 1, minimo: 1, decimales: 0 },
  },
  {
    tipo: "medida",
    nombre: "Por medida",
    descripcion: "Metros, litros, galones; acepta decimales.",
    ejemplo: "Telas, cables, líquidos",
    valores: { tipo: "medida", paso: 0.5, minimo: 0.5, decimales: 2 },
  },
  {
    tipo: "peso",
    nombre: "Por peso",
    descripcion: "Libras o kilos aproximados; el total es estimado.",
    ejemplo: "Carnes, granos",
    valores: { tipo: "peso", paso: 0.5, minimo: 0.5, decimales: 2 },
  },
  {
    tipo: "multiplo",
    nombre: "Por caja o paquete",
    descripcion: "Solo múltiplos de un tamaño fijo.",
    ejemplo: "Bebidas de a 12, huevos de a 30",
    valores: { tipo: "multiplo", paso: 12, minimo: 12, decimales: 0 },
  },
];

export function plantillaDe(tipo: TipoForma): PlantillaForma {
  return PLANTILLAS_FORMA.find((p) => p.tipo === tipo)!;
}

export const PASO_MAXIMO = 10_000;

/** Esquema de lo que se guarda en la base (columna forma_pedido). */
export const formaPedidoSchema = z
  .object({
    tipo: z.enum(TIPOS_FORMA),
    paso: z.number().positive("Tiene que ser mayor que cero").max(PASO_MAXIMO),
    minimo: z.number().positive("Tiene que ser mayor que cero").max(PASO_MAXIMO),
    decimales: z.number().int().min(0).max(2),
  })
  .superRefine((forma, ctx) => {
    if (!tieneDecimalesPermitidos(forma.paso, forma.decimales)) {
      ctx.addIssue({ code: "custom", path: ["paso"], message: "Tiene más decimales de los permitidos" });
    }
    if (!tieneDecimalesPermitidos(forma.minimo, forma.decimales)) {
      ctx.addIssue({ code: "custom", path: ["minimo"], message: "Tiene más decimales de los permitidos" });
    }
    if (forma.tipo === "multiplo" && !esMultiplo(forma.minimo, forma.paso)) {
      ctx.addIssue({
        code: "custom",
        path: ["minimo"],
        message: `Tiene que ser múltiplo de ${formatearNumero(forma.paso)}`,
      });
    }
  });

/** Lee lo que vino de la base. Un valor raro (o null) no rompe el pedido: se ignora. */
export function leerFormaPedido(valor: unknown): FormaPedido | null {
  const leida = formaPedidoSchema.safeParse(valor);
  return leida.success ? leida.data : null;
}

/** La del producto gana a la de la categoría; sin ninguna, la de siempre. */
export function resolverForma(delProducto: unknown, deLaCategoria: unknown): FormaPedido {
  return leerFormaPedido(delProducto) ?? leerFormaPedido(deLaCategoria) ?? FORMA_POR_DEFECTO;
}

// --- Aritmética en centésimos (evita 0.1 + 0.2 = 0.30000000000000004) -------

const aCentesimos = (n: number) => Math.round(n * 100);
const deCentesimos = (n: number) => n / 100;

function esMultiplo(cantidad: number, paso: number): boolean {
  return aCentesimos(cantidad) % aCentesimos(paso) === 0;
}

function tieneDecimalesPermitidos(cantidad: number, decimales: number): boolean {
  const factor = 10 ** decimales;
  return Math.abs(cantidad * factor - Math.round(cantidad * factor)) < 1e-9;
}

// --- Reglas de cantidad ------------------------------------------------------

/** Mensaje para el usuario si la cantidad no respeta la forma; null si está bien. */
export function errorDeCantidad(forma: FormaPedido, cantidad: number): string | null {
  if (!Number.isFinite(cantidad) || cantidad <= 0) return "La cantidad tiene que ser mayor que cero.";
  if (!tieneDecimalesPermitidos(cantidad, forma.decimales)) {
    return forma.decimales === 0
      ? "Solo se aceptan cantidades enteras."
      : `Máximo ${forma.decimales} decimales.`;
  }
  if (aCentesimos(cantidad) < aCentesimos(forma.minimo)) {
    return `El mínimo es ${formatearNumero(forma.minimo)}.`;
  }
  if (forma.tipo === "multiplo" && !esMultiplo(cantidad, forma.paso)) {
    return `Se pide de a ${formatearNumero(forma.paso)}.`;
  }
  return null;
}

/**
 * Lleva una cantidad escrita a la válida más cercana: respeta los decimales,
 * en paquetes redondea al múltiplo más cercano y nunca queda bajo el mínimo.
 */
export function ajustarCantidad(forma: FormaPedido, cantidad: number): number {
  if (!Number.isFinite(cantidad) || cantidad <= 0) return forma.minimo;
  const factor = 10 ** forma.decimales;
  let ajustada = Math.round(cantidad * factor) / factor;
  if (forma.tipo === "multiplo") {
    const paso = aCentesimos(forma.paso);
    ajustada = deCentesimos(Math.round(aCentesimos(ajustada) / paso) * paso);
  }
  return Math.max(ajustada, forma.minimo);
}

/** Lo que deja un toque de +. Desde 0 (producto nuevo) arranca en un paso, o en el mínimo si es mayor. */
export function cantidadSiguiente(forma: FormaPedido, actual: number): number {
  return Math.max(deCentesimos(aCentesimos(actual) + aCentesimos(forma.paso)), forma.minimo);
}

/** Lo que deja un toque de −, o null si bajaría del mínimo (para quitar está el ×). */
export function cantidadAnterior(forma: FormaPedido, actual: number): number | null {
  const anterior = aCentesimos(actual) - aCentesimos(forma.paso);
  return anterior < aCentesimos(forma.minimo) ? null : deCentesimos(anterior);
}

// --- Textos ------------------------------------------------------------------

const numero = new Intl.NumberFormat("es-HN", { maximumFractionDigits: 2 });

function formatearNumero(n: number): string {
  return numero.format(n);
}

/**
 * Pista corta para mostrar junto al producto ("De a 12", "Mínimo 0.5 libra ·
 * peso aproximado"). Vacía cuando la forma no pide nada especial.
 */
export function pistaForma(forma: FormaPedido, unidad: string): string {
  const partes: string[] = [];
  if (forma.tipo === "multiplo") {
    partes.push(`De a ${formatearNumero(forma.paso)}`);
    if (forma.minimo > forma.paso) partes.push(`mínimo ${formatearNumero(forma.minimo)}`);
  } else if (forma.minimo > 1 || forma.tipo === "medida" || forma.tipo === "peso") {
    partes.push(`Mínimo ${formatearNumero(forma.minimo)}${unidad ? ` ${unidad}` : ""}`);
  }
  if (forma.tipo === "peso") partes.push("peso aproximado");
  return partes.join(" · ");
}

/**
 * Revisa las líneas de un pedido contra la forma de pedir de cada producto.
 * Devuelve el primer problema con el nombre del producto, o null si todo
 * está bien. Los productos que no aparecen se ignoran (eso se valida aparte).
 */
export function errorEnLineas(
  lineas: readonly { productoId: number; cantidad: number }[],
  productoDe: (id: number) => { nombre: string; forma: FormaPedido } | undefined,
): string | null {
  for (const linea of lineas) {
    const producto = productoDe(linea.productoId);
    if (!producto) continue;
    const error = errorDeCantidad(producto.forma, linea.cantidad);
    if (error) return `${producto.nombre}: ${error}`;
  }
  return null;
}
