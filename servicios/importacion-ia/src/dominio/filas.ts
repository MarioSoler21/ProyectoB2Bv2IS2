/**
 * CAPA: Dominio — reglas puras sobre las filas que devuelve el modelo.
 *
 * Normalizar, completar y convertir a CSV. Sin red, sin archivos, sin SDK:
 * se prueba directo con datos de ejemplo.
 */

import { CARGAS, type Fila, type LecturaModelo, type ResultadoLectura, type TipoImportacion } from "./contrato.ts";

/** Una línea de CSV con comillas solo donde hace falta (mismo formato que la app). */
export function escribirFilaCsv(valores: readonly (string | null | undefined)[]): string {
  return valores
    .map((v) => {
      const s = v ?? "";
      return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(",");
}

/**
 * "Ruta Centro", "zona centro" y "Centro" son la misma zona: sin la palabra
 * genérica y con mayúscula inicial, así reimportar no crea zonas repetidas.
 * Si lo que queda es solo un número ("Ruta 1"), se deja entero.
 */
export function normalizarZona(zona: string): string {
  const limpia = zona.trim().replace(/\s+/g, " ");
  if (!limpia) return "";
  const sinPrefijo = limpia.replace(/^(ruta|zona|sector)\s+/i, "");
  const base = /^\d+$/.test(sinPrefijo) ? limpia : sinPrefijo;
  return base
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_, espacio: string, letra: string) => espacio + letra.toUpperCase());
}

/** Código a partir del nombre, estable: el mismo nombre da el mismo SKU al volver a importar. */
export function skuDesdeNombre(nombre: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.slice(0, 64) || "PRODUCTO";
}

/** El modelo a veces devuelve texto roto (saltos de línea o caracteres de control dentro de un dato). */
export function respuestaRota(filas: readonly Fila[]): boolean {
  return filas.some((f) => Object.values(f).some((v) => /[\u0000-\u001f]/.test(v)));
}

/**
 * De lo que leyó el modelo al resultado final: aplica las reglas por tipo,
 * controla el máximo de filas y arma el CSV con las columnas del contrato.
 */
export function armarResultado(tipo: TipoImportacion, lectura: LecturaModelo): ResultadoLectura {
  const { columnas, maxFilas, plural } = CARGAS[tipo];

  if (lectura.filas.length === 0) return { ok: false, error: `No encontramos ${plural} en el archivo.` };
  if (lectura.filas.length > maxFilas) {
    return {
      ok: false,
      error: `Encontramos ${lectura.filas.length} ${plural}; el máximo por carga es ${maxFilas}. Divide el archivo.`,
    };
  }

  const avisos = [...lectura.avisos];
  let skusGenerados = 0;
  const lineas = [escribirFilaCsv(columnas)];

  for (const original of lectura.filas) {
    const fila: Fila = { ...original };
    if (tipo === "productos" && (fila.sku ?? "").trim() === "" && (fila.nombre ?? "").trim() !== "") {
      fila.sku = skuDesdeNombre(fila.nombre);
      skusGenerados++;
    }
    // Las contraseñas nunca salen de un documento: siempre las genera la app.
    if (tipo === "usuarios") fila.contrasena = "";
    if (tipo === "clientes") fila.zona = normalizarZona(fila.zona ?? "");
    lineas.push(escribirFilaCsv(columnas.map((c) => fila[c] ?? "")));
  }

  if (skusGenerados > 0) {
    const s = skusGenerados === 1 ? "" : "s";
    const n = skusGenerados === 1 ? "" : "n";
    avisos.push(`${skusGenerados} producto${s} no tenía${n} código; les pusimos uno a partir del nombre.`);
  }

  return { ok: true, csv: lineas.join("\r\n"), avisos, total: lectura.filas.length };
}
