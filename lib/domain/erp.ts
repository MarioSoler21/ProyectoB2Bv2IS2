/**
 * CAPA: Dominio. Integración de solo lectura con el ERP de cada empresa
 * (SAP Business One, Odoo, Microsoft Dynamics 365 Business Central).
 *
 * Cada ERP se traduce a ProductoErp; estas reglas puras lo convierten en
 * las filas que guarda Pedidly. Sin red ni base: se prueban en memoria.
 */

export const PROVEEDORES_ERP = ["sap_b1", "odoo", "business_central"] as const;
export type ProveedorErp = (typeof PROVEEDORES_ERP)[number];

export const NOMBRE_ERP: Record<ProveedorErp, string> = {
  sap_b1: "SAP Business One",
  odoo: "Odoo",
  business_central: "Microsoft Dynamics 365 Business Central",
};

/** Un artículo tal como lo entrega el ERP, ya traducido. */
export type ProductoErp = {
  sku: string;
  nombre: string;
  categoria?: string | null;
  /** Unidad tal como la nombra el ERP ("UN", "Units", "CAJA"...). */
  unidad?: string | null;
  /** null/undefined = el ERP no informa precio: Pedidly conserva el suyo. */
  precio?: number | null;
  /** Existencias totales; null = el ERP no las informa. */
  stock?: number | null;
  activo: boolean;
};

/** Fila lista para public.sincronizar_productos_erp. */
export type FilaSincronizacion = {
  sku: string;
  nombre: string;
  categoria: string | null;
  unidad_medida: string;
  precio: number | null;
  stock: number | null;
  activo: boolean;
};

/** Unidades de Pedidly (mismas que lib/validation/admin.ts UNIDADES). */
type UnidadPedidly = "unidad" | "caja" | "saco" | "libra" | "kg" | "litro" | "docena";

const SINONIMOS_UNIDAD: Record<string, UnidadPedidly> = {
  un: "unidad", und: "unidad", unid: "unidad", unidad: "unidad", unidades: "unidad", unit: "unidad", units: "unidad",
  pza: "unidad", pieza: "unidad", piezas: "unidad", pcs: "unidad", pc: "unidad", ea: "unidad", each: "unidad",
  cj: "caja", caja: "caja", cajas: "caja", box: "caja", bx: "caja", cs: "caja", case: "caja",
  saco: "saco", sacos: "saco", bolsa: "saco", bag: "saco", qq: "saco", quintal: "saco",
  lb: "libra", lbs: "libra", libra: "libra", libras: "libra", pound: "libra",
  kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg", kilogramo: "kg", kilogramos: "kg",
  l: "litro", lt: "litro", lts: "litro", litro: "litro", litros: "litro", liter: "litro", litre: "litro",
  dz: "docena", doc: "docena", docena: "docena", docenas: "docena", dozen: "docena", dozens: "docena",
};

/** Traduce la unidad del ERP a una de Pedidly; si no se reconoce, "unidad". */
export function unidadPedidly(unidad: string | null | undefined): string {
  const clave = (unidad ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  return SINONIMOS_UNIDAD[clave] ?? "unidad";
}

const redondear = (n: number) => Math.round(n * 100) / 100;

function numeroOpcional(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : null;
}

export type ResultadoNormalizacion = {
  filas: FilaSincronizacion[];
  /** Artículos descartados: sin código, sin nombre o con código repetido. */
  descartados: { sku: string; motivo: "sin_codigo" | "sin_nombre" | "repetido" }[];
};

/**
 * Limpia lo que entrega el ERP: recorta textos, descarta artículos sin código
 * o sin nombre, deja uno por código (el primero), traduce la unidad, redondea
 * precios y no admite precios ni existencias negativas (el ERP puede tener
 * stock negativo; en Pedidly se muestra como 0).
 */
export function normalizarProductos(productos: readonly ProductoErp[]): ResultadoNormalizacion {
  const filas: FilaSincronizacion[] = [];
  const descartados: ResultadoNormalizacion["descartados"] = [];
  const vistos = new Set<string>();

  for (const p of productos) {
    const sku = String(p.sku ?? "").trim().slice(0, 60);
    const nombre = String(p.nombre ?? "").trim().slice(0, 200);
    if (!sku) {
      descartados.push({ sku: "", motivo: "sin_codigo" });
      continue;
    }
    if (!nombre) {
      descartados.push({ sku, motivo: "sin_nombre" });
      continue;
    }
    const clave = sku.toLowerCase();
    if (vistos.has(clave)) {
      descartados.push({ sku, motivo: "repetido" });
      continue;
    }
    vistos.add(clave);

    const precio = numeroOpcional(p.precio);
    const stock = numeroOpcional(p.stock);
    filas.push({
      sku,
      nombre,
      categoria: p.categoria?.trim().slice(0, 80) || null,
      unidad_medida: unidadPedidly(p.unidad),
      precio: precio === null ? null : redondear(Math.max(0, precio)),
      stock: stock === null ? null : redondear(Math.max(0, stock)),
      activo: p.activo,
    });
  }
  return { filas, descartados };
}

/** Parte una lista en lotes (cada lote es una transacción en la base). */
export function enLotes<T>(lista: readonly T[], tamano: number): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) lotes.push(lista.slice(i, i + tamano));
  return lotes;
}
