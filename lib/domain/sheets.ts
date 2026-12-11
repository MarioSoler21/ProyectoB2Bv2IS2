/**
 * CAPA: Dominio (lógica pura). Google Sheets → productos de Pedidly.
 *
 * El Apps Script manda la hoja tal cual: la fila de encabezados y las filas
 * de datos (`getValues()`: números, textos, booleanos o fechas). Acá se
 * reconocen las columnas por nombre (sin importar tildes, mayúsculas ni el
 * orden) y cada fila se traduce al mismo ProductoErp que usan los ERP, así
 * las reglas de guardado son las mismas.
 */

import { leerNumero, normalizarEncabezado } from "@/lib/importacion/csv";
import type { ProductoErp } from "./erp";

/** Columnas que se reconocen y sus nombres alternativos (ya normalizados). */
export const COLUMNAS_SHEETS = {
  sku: ["sku", "codigo", "cod", "codigo_producto", "referencia", "item", "item_code"],
  nombre: ["nombre", "producto", "descripcion", "nombre_producto", "articulo", "name"],
  categoria: ["categoria", "familia", "linea", "grupo", "category"],
  unidad: ["unidad", "unidad_medida", "um", "presentacion", "unit"],
  precio: ["precio", "precio_venta", "pvp", "price"],
  stock: ["existencias", "existencia", "stock", "inventario", "cantidad", "disponible", "qty"],
  activo: ["activo", "estado", "habilitado", "active"],
} as const;

export type ColumnaSheets = keyof typeof COLUMNAS_SHEETS;

/** Para mostrar en el panel qué encabezados poner. */
export const ENCABEZADOS_EJEMPLO = ["Código", "Nombre", "Categoría", "Unidad", "Precio", "Existencias", "Activo"];

export const MAX_FILAS_SHEETS = 10_000;
const MAX_COLUMNAS = 60;

export type ResultadoHoja =
  | { ok: true; productos: ProductoErp[]; columnas: ColumnaSheets[] }
  | { ok: false; error: string };

/** Índice de cada columna conocida en la fila de encabezados (la primera que coincide). */
export function mapearEncabezados(encabezados: readonly unknown[]): Partial<Record<ColumnaSheets, number>> {
  const mapa: Partial<Record<ColumnaSheets, number>> = {};
  encabezados.forEach((valor, indice) => {
    const clave = normalizarEncabezado(String(valor ?? ""));
    if (!clave) return;
    for (const [columna, alias] of Object.entries(COLUMNAS_SHEETS) as [ColumnaSheets, readonly string[]][]) {
      if (mapa[columna] === undefined && alias.includes(clave)) mapa[columna] = indice;
    }
  });
  return mapa;
}

function texto(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  // Un código numérico (1001) llega como número y String() lo deja "1001".
  return String(valor).trim();
}

/** Número de una celda: ya numérico, o escrito ("L 25.50", "1,234"). Vacío o ilegible = null. */
function numero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  const n = leerNumero(texto(valor));
  return n === null || Number.isNaN(n) ? null : n;
}

const NO_ACTIVO = new Set(["no", "false", "falso", "0", "inactivo", "inactiva", "baja", "x"]);

/** Vacío = activo. "No", "Inactivo", FALSE, 0… = inactivo. */
function activo(valor: unknown): boolean {
  if (typeof valor === "boolean") return valor;
  if (typeof valor === "number") return valor !== 0;
  const t = normalizarEncabezado(texto(valor));
  return t === "" || !NO_ACTIVO.has(t);
}

/**
 * Valida lo que mandó el script y lo traduce a productos. Filas totalmente
 * vacías se ignoran. Si falta la columna de código o de nombre, error claro
 * (sin tocar nada en Pedidly).
 */
export function productosDesdeHoja(cuerpo: unknown): ResultadoHoja {
  if (typeof cuerpo !== "object" || cuerpo === null) {
    return { ok: false, error: "Formato inválido: se esperaba { encabezados, filas }." };
  }
  const { encabezados, filas } = cuerpo as { encabezados?: unknown; filas?: unknown };
  if (!Array.isArray(encabezados) || !Array.isArray(filas)) {
    return { ok: false, error: "Formato inválido: se esperaba { encabezados: [...], filas: [[...]] }." };
  }
  if (encabezados.length === 0 || encabezados.length > MAX_COLUMNAS) {
    return { ok: false, error: `La fila de encabezados tiene que tener entre 1 y ${MAX_COLUMNAS} columnas.` };
  }
  if (filas.length > MAX_FILAS_SHEETS) {
    return { ok: false, error: `La hoja tiene más de ${MAX_FILAS_SHEETS.toLocaleString("es")} filas.` };
  }

  const mapa = mapearEncabezados(encabezados);
  const faltan = (["sku", "nombre"] as const).filter((c) => mapa[c] === undefined);
  if (faltan.length > 0) {
    const nombres = faltan.map((c) => (c === "sku" ? '"Código" (o SKU)' : '"Nombre"')).join(" y ");
    return { ok: false, error: `Falta la columna ${nombres} en la primera fila de la hoja.` };
  }

  const celda = (fila: readonly unknown[], columna: ColumnaSheets) => {
    const i = mapa[columna];
    return i === undefined ? undefined : fila[i];
  };

  const productos: ProductoErp[] = [];
  for (const fila of filas) {
    if (!Array.isArray(fila) || fila.every((c) => texto(c) === "")) continue;
    productos.push({
      sku: texto(celda(fila, "sku")),
      nombre: texto(celda(fila, "nombre")),
      categoria: mapa.categoria === undefined ? null : texto(celda(fila, "categoria")) || null,
      unidad: mapa.unidad === undefined ? null : texto(celda(fila, "unidad")) || null,
      // Sin columna de precio o celda vacía: Pedidly conserva el suyo.
      precio: mapa.precio === undefined ? null : numero(celda(fila, "precio")),
      stock: mapa.stock === undefined ? null : numero(celda(fila, "stock")),
      activo: mapa.activo === undefined ? true : activo(celda(fila, "activo")),
    });
  }

  const columnas = (Object.keys(mapa) as ColumnaSheets[]).sort((a, b) => a.localeCompare(b));
  return { ok: true, productos, columnas };
}
