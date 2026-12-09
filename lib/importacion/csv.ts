/**
 * Lector de CSV sin dependencias. Corre igual en el navegador (vista previa) y
 * en el servidor.
 *
 * Acepta lo que exporta Excel en español: separador ";" o ",", o tabulador;
 * comillas dobles con "" escapadas; saltos de línea dentro de comillas; BOM al
 * inicio; finales de línea \r\n.
 */

/** Separador más probable: el que más aparece fuera de comillas en la primera línea. */
export function detectarSeparador(texto: string): string {
  const candidatos = [";", ",", "\t"];
  const conteo = new Map(candidatos.map((c) => [c, 0]));
  let enComillas = false;
  for (const ch of texto) {
    if (ch === '"') enComillas = !enComillas;
    else if (!enComillas && (ch === "\n" || ch === "\r")) break;
    else if (!enComillas && conteo.has(ch)) conteo.set(ch, conteo.get(ch)! + 1);
  }
  let mejor = ",";
  let max = 0;
  for (const [c, n] of conteo) {
    if (n > max) {
      mejor = c;
      max = n;
    }
  }
  return mejor;
}

/** Filas del CSV como matrices de texto. Omite las filas totalmente vacías. */
export function leerCsv(texto: string): string[][] {
  const limpio = texto.replace(/^﻿/, "");
  const sep = detectarSeparador(limpio);
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let enComillas = false;

  const cerrarFila = () => {
    fila.push(campo);
    if (fila.some((c) => c.trim() !== "")) filas.push(fila);
    fila = [];
    campo = "";
  };

  for (let i = 0; i < limpio.length; i++) {
    const ch = limpio[i];
    if (enComillas) {
      if (ch === '"') {
        if (limpio[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          enComillas = false;
        }
      } else {
        campo += ch;
      }
    } else if (ch === '"') {
      enComillas = true;
    } else if (ch === sep) {
      fila.push(campo);
      campo = "";
    } else if (ch === "\n") {
      cerrarFila();
    } else if (ch === "\r") {
      if (limpio[i + 1] === "\n") i++;
      cerrarFila();
    } else {
      campo += ch;
    }
  }
  if (campo !== "" || fila.length > 0) cerrarFila();
  return filas;
}

/** "Nombre del Negocio " → "nombre_del_negocio" (sin tildes, minúsculas). */
export function normalizarEncabezado(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/** Arma una línea de CSV (separador ","), con comillas donde hace falta. */
export function escribirFilaCsv(valores: (string | number | null | undefined)[]): string {
  return valores
    .map((v) => {
      const s = v == null ? "" : String(v);
      return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(",");
}

/**
 * Número escrito a mano o exportado de Excel: "1,234.50", "1234,5", "L 25",
 * "$ 3.00". Devuelve null si está vacío y NaN si no se entiende.
 */
export function leerNumero(texto: string): number | null {
  let s = texto.trim().replace(/^(L\.?|HNL|USD|\$)\s*/i, "").replace(/\s/g, "");
  if (s === "") return null;
  if (s.includes(",") && s.includes(".")) {
    // El último separador es el decimal.
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (/^-?\d+,\d{1,2}$/.test(s)) {
    s = s.replace(",", ".");
  } else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
    // "4.500" o "1.250.000": punto de miles (un precio no lleva 3 decimales).
    s = s.replace(/\./g, "");
  } else {
    s = s.replace(/,/g, "");
  }
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}
