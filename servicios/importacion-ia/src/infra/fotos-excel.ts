/**
 * CAPA: Adaptador — fotos de un .xlsx, leídas directo del ZIP.
 *
 * exceljs no sirve para esto: se cae con los dibujos que escriben otros
 * programas (openpyxl, con el que exportan muchos sistemas, no usa el prefijo
 * "xdr:" y pone rutas absolutas). Acá se leen los dibujos de cada hoja con
 * expresiones que aceptan cualquier prefijo, y se devuelve una copia del
 * archivo SIN dibujos para que exceljs lea solo las celdas.
 */

import { posix } from "node:path";

import JSZip from "jszip";

/** Una foto anclada en una hoja: la fila (base 1) donde está su centro. */
export type FotoDeHoja = { fila: number; bytes: Uint8Array };

export type ExcelSeparado = {
  /** El .xlsx sin dibujos, listo para exceljs. */
  sinDibujos: Uint8Array;
  /** Nombre de la hoja → sus fotos. */
  fotos: Map<string, FotoDeHoja[]>;
};

/** Relaciones de un archivo del paquete: id → ruta completa dentro del ZIP. */
async function relaciones(zip: JSZip, deArchivo: string): Promise<Map<string, { tipo: string; ruta: string }>> {
  const rels = posix.join(posix.dirname(deArchivo), "_rels", `${posix.basename(deArchivo)}.rels`);
  const xml = await zip.file(rels)?.async("string");
  const mapa = new Map<string, { tipo: string; ruta: string }>();
  if (!xml) return mapa;
  for (const [etiqueta] of xml.matchAll(/<(?:\w+:)?Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(etiqueta)?.[1];
    const destino = /\bTarget="([^"]+)"/.exec(etiqueta)?.[1];
    const tipo = /\bType="([^"]+)"/.exec(etiqueta)?.[1] ?? "";
    if (!id || !destino || /TargetMode="External"/.test(etiqueta)) continue;
    const ruta = destino.startsWith("/")
      ? destino.slice(1)
      : posix.normalize(posix.join(posix.dirname(deArchivo), destino));
    mapa.set(id, { tipo, ruta });
  }
  return mapa;
}

const numeroEn = (xml: string, etiqueta: string) => {
  const valor = new RegExp(`<(?:\\w+:)?${etiqueta}>\\s*(\\d+)\\s*<`).exec(xml)?.[1];
  return valor === undefined ? null : Number(valor);
};

/** Fotos de un dibujo: cada anclaje con su fila y la imagen que muestra. */
async function fotosDelDibujo(zip: JSZip, dibujo: string): Promise<FotoDeHoja[]> {
  const xml = await zip.file(dibujo)?.async("string");
  if (!xml) return [];
  const rels = await relaciones(zip, dibujo);
  const fotos: FotoDeHoja[] = [];

  const anclajes = xml.split(/<(?:\w+:)?(?:oneCellAnchor|twoCellAnchor)\b/).slice(1);
  for (const anclaje of anclajes) {
    const desde = /<(?:\w+:)?from>([\s\S]*?)<\/(?:\w+:)?from>/.exec(anclaje)?.[1];
    const hasta = /<(?:\w+:)?to>([\s\S]*?)<\/(?:\w+:)?to>/.exec(anclaje)?.[1];
    const embed = /\b(?:\w+:)?embed="([^"]+)"/.exec(anclaje)?.[1];
    const arriba = desde ? numeroEn(desde, "row") : null;
    const media = embed ? rels.get(embed)?.ruta : undefined;
    if (arriba === null || !media) continue;
    const abajo = (hasta ? numeroEn(hasta, "row") : null) ?? arriba;
    const bytes = await zip.file(media)?.async("uint8array");
    if (bytes) fotos.push({ fila: Math.floor((arriba + abajo) / 2) + 1, bytes });
  }
  return fotos;
}

export async function separarFotosExcel(bytes: Uint8Array): Promise<ExcelSeparado> {
  const zip = await JSZip.loadAsync(bytes);
  const fotos = new Map<string, FotoDeHoja[]>();

  const libro = await zip.file("xl/workbook.xml")?.async("string");
  const relsLibro = await relaciones(zip, "xl/workbook.xml");
  for (const [etiqueta] of libro?.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g) ?? []) {
    const nombre = /\bname="([^"]+)"/.exec(etiqueta)?.[1];
    const id = /\b(?:\w+:)?id="([^"]+)"/.exec(etiqueta)?.[1];
    const hoja = id ? relsLibro.get(id)?.ruta : undefined;
    if (!nombre || !hoja) continue;

    const deLaHoja: FotoDeHoja[] = [];
    for (const { tipo, ruta } of (await relaciones(zip, hoja)).values()) {
      if (tipo.endsWith("/drawing")) deLaHoja.push(...(await fotosDelDibujo(zip, ruta)));
    }
    if (deLaHoja.length > 0) fotos.set(desescapar(nombre), deLaHoja);
  }

  // Copia sin dibujos: exceljs solo tiene que leer las celdas.
  for (const ruta of Object.keys(zip.files)) {
    if (ruta.startsWith("xl/drawings/")) zip.remove(ruta);
  }
  for (const ruta of Object.keys(zip.files)) {
    if (/^xl\/worksheets\/[^/]+\.xml$/.test(ruta)) {
      const xml = await zip.file(ruta)!.async("string");
      const limpio = xml.replace(/<(?:\w+:)?drawing\b[^>]*\/>/g, "");
      if (limpio !== xml) zip.file(ruta, limpio);
    }
    if (ruta.startsWith("xl/") && ruta.endsWith(".rels")) {
      const xml = await zip.file(ruta)!.async("string");
      // Sin la relación al dibujo, y con rutas relativas: exceljs no entiende
      // las absolutas ("/xl/worksheets/sheet1.xml").
      const carpeta = posix.dirname(posix.dirname(ruta));
      const limpio = xml
        .replace(/<(?:\w+:)?Relationship\b[^>]*Type="[^"]*\/drawing"[^>]*\/>/g, "")
        .replace(/Target="\/([^"]+)"/g, (_, destino: string) => `Target="${posix.relative(carpeta, destino)}"`);
      if (limpio !== xml) zip.file(ruta, limpio);
    }
  }

  return { sinDibujos: await zip.generateAsync({ type: "uint8array" }), fotos };
}

/** Los nombres de hoja vienen escapados como XML ("Precios &amp; ofertas"). */
function desescapar(texto: string): string {
  return texto
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
