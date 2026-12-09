/**
 * CAPA: Adaptador — implementa ProcesadorImagenes con sharp (achicar,
 * recortar, WEBP) y unpdf + @napi-rs/canvas (dibujar páginas de PDF).
 *
 * Cada página se dibuja una sola vez por archivo aunque tenga varias fotos:
 * se guarda mientras dure la lectura de ese PDF (WeakMap por archivo).
 */

import sharp, { type Sharp } from "sharp";
import { getDocumentProxy, renderPageAsImage } from "unpdf";

import type { ProcesadorImagenes } from "../aplicacion/puertos.ts";

/** Lado máximo de la foto final: suficiente para una tarjeta del catálogo, liviana en el celular. */
const LADO_MAXIMO = 800;
/** Menos que esto no es una foto que se pueda ver. */
const LADO_MINIMO = 24;
/** Las páginas se dibujan a ~180 ppp para que el recorte se vea nítido. */
const ESCALA_PAGINA = 2.5;
/** Cuánto se agranda el recuadro del modelo de cada lado (8 % de su tamaño). */
const MARGEN_RECORTE = 0.08;

type PaginasPdf = Map<number, Promise<{ png: Buffer; ancho: number; alto: number }>>;

async function aWebp(entrada: Sharp): Promise<Uint8Array | null> {
  const { data, info } = await entrada
    .resize({ width: LADO_MAXIMO, height: LADO_MAXIMO, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  if (info.width < LADO_MINIMO || info.height < LADO_MINIMO) return null;
  return new Uint8Array(data);
}

/** Quita el margen liso alrededor (blanco del papel); si la foto es lisa entera, la deja. */
async function sinMargen(bytes: Buffer): Promise<Buffer> {
  try {
    return await sharp(bytes).trim({ threshold: 12 }).toBuffer();
  } catch {
    return bytes;
  }
}

export function procesadorImagenes(): ProcesadorImagenes {
  const paginasPorPdf = new WeakMap<Uint8Array, PaginasPdf>();

  function pagina(pdf: Uint8Array, numero: number) {
    let paginas = paginasPorPdf.get(pdf);
    if (!paginas) {
      paginas = new Map();
      paginasPorPdf.set(pdf, paginas);
    }
    let dibujo = paginas.get(numero);
    if (!dibujo) {
      dibujo = (async () => {
        // Copia: PDF.js se queda con el buffer que recibe.
        const documento = await getDocumentProxy(new Uint8Array(pdf));
        try {
          if (numero > documento.numPages) throw new Error(`El PDF no tiene página ${numero}`);
          const png = Buffer.from(
            await renderPageAsImage(documento, numero, {
              canvasImport: () => import("@napi-rs/canvas"),
              scale: ESCALA_PAGINA,
            }),
          );
          const { width = 0, height = 0 } = await sharp(png).metadata();
          return { png, ancho: width, alto: height };
        } finally {
          await documento.loadingTask.destroy();
        }
      })();
      paginas.set(numero, dibujo);
    }
    return dibujo;
  }

  return {
    async normalizar(bytes) {
      // rotate() aplica la orientación EXIF de las fotos tomadas con el celular.
      return aWebp(sharp(bytes, { animated: false }).rotate());
    },

    async recortarPagina(pdf, numero, caja) {
      const { png, ancho, alto } = await pagina(pdf, numero);
      // El recuadro del modelo suele quedar un poco corto: se agranda y
      // después sinMargen quita el blanco del papel que sobre.
      const margenX = (caja.xmax - caja.xmin) * MARGEN_RECORTE;
      const margenY = (caja.ymax - caja.ymin) * MARGEN_RECORTE;
      const x0 = Math.max(0, ((caja.xmin - margenX) / 1000) * ancho);
      const y0 = Math.max(0, ((caja.ymin - margenY) / 1000) * alto);
      const x1 = Math.min(ancho, ((caja.xmax + margenX) / 1000) * ancho);
      const y1 = Math.min(alto, ((caja.ymax + margenY) / 1000) * alto);
      const left = Math.floor(x0);
      const top = Math.floor(y0);
      const width = Math.floor(x1) - left;
      const height = Math.floor(y1) - top;
      if (width < LADO_MINIMO || height < LADO_MINIMO) return null;

      const recorte = await sharp(png).extract({ left, top, width, height }).toBuffer();
      return aWebp(sharp(await sinMargen(recorte)));
    },
  };
}
