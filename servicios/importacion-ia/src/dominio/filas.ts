/**
 * CAPA: Dominio — reglas puras sobre las filas que devuelve el modelo.
 *
 * Normalizar, completar y convertir a CSV. Sin red, sin archivos, sin SDK:
 * se prueba directo con datos de ejemplo.
 */

import {
  CARGAS,
  TIPOS_IMPORTACION,
  type CargaLeida,
  type Fila,
  type LecturaModelo,
  type LecturaModeloAuto,
  type ResultadoLectura,
  type ResultadoLecturaAuto,
  type TipoImportacion,
} from "./contrato.ts";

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
    .replace(/^-|-$/g, "");
  return base.slice(0, 64) || "PRODUCTO";
}

/** El modelo a veces devuelve texto roto (saltos de línea o caracteres de control dentro de un dato). */
export function respuestaRota(filas: readonly Fila[]): boolean {
  return filas.some((f) => Object.values(f).some((v) => /[\u0000-\u001f]/.test(v)));
}

/** Aplica las reglas por tipo a cada fila y arma el CSV con las columnas del contrato. */
function armarCsv(tipo: TipoImportacion, filas: readonly Fila[]): { csv: string; avisos: string[] } {
  const { columnas } = CARGAS[tipo];
  const avisos: string[] = [];
  let skusGenerados = 0;
  const lineas = [escribirFilaCsv(columnas)];

  for (const original of filas) {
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

  return { csv: lineas.join("\r\n"), avisos };
}

function demasiadas(tipo: TipoImportacion, n: number): string | null {
  const { maxFilas, plural } = CARGAS[tipo];
  return n > maxFilas ? `Encontramos ${n} ${plural}; el máximo por carga es ${maxFilas}. Divide el archivo.` : null;
}

/**
 * De lo que leyó el modelo al resultado final: aplica las reglas por tipo,
 * controla el máximo de filas y arma el CSV con las columnas del contrato.
 */
export function armarResultado(tipo: TipoImportacion, lectura: LecturaModelo): ResultadoLectura {
  if (lectura.filas.length === 0) return { ok: false, error: `No encontramos ${CARGAS[tipo].plural} en el archivo.` };
  const exceso = demasiadas(tipo, lectura.filas.length);
  if (exceso) return { ok: false, error: exceso };

  const { csv, avisos } = armarCsv(tipo, lectura.filas);
  return { ok: true, csv, avisos: [...lectura.avisos, ...avisos], total: lectura.filas.length, imagenes: {} };
}

/** Modo auto: un CSV por cada tipo que trajo filas. */
export function armarResultadoAuto(lectura: LecturaModeloAuto): ResultadoLecturaAuto {
  const avisos = [...lectura.avisos];
  const cargas: CargaLeida[] = [];

  for (const tipo of TIPOS_IMPORTACION) {
    const filas = lectura[tipo];
    if (filas.length === 0) continue;
    const exceso = demasiadas(tipo, filas.length);
    if (exceso) return { ok: false, error: exceso };
    const armado = armarCsv(tipo, filas);
    cargas.push({ tipo, csv: armado.csv, total: filas.length });
    avisos.push(...armado.avisos);
  }

  if (cargas.length === 0) {
    return {
      ok: false,
      error: avisos[0] ?? "No encontramos productos, clientes ni personas del equipo en el archivo.",
    };
  }
  return { ok: true, cargas, avisos, imagenes: {} };
}
