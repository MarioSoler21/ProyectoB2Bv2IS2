/**
 * CAPA: Dominio — de qué foto habla el modelo en cada producto.
 *
 * El modelo no puede devolver la foto, solo señalarla, y hay dos formas según
 * el archivo:
 *   - Excel y Word: las fotos vienen adentro del archivo. Al convertirlo se
 *     marcan en su lugar como "IMG:3" y el modelo copia la marca del producto.
 *   - PDF: el modelo ve las páginas y dice dónde está la foto, como
 *     "p2:120,40,380,300" = página 2, recuadro ymin,xmin,ymax,xmax en una
 *     escala de 0 a 1000 del alto y el ancho de la página.
 * Código puro: se prueba sin archivos.
 */

/** Tope de fotos por archivo: cuida la memoria del servicio y el tamaño de la respuesta. */
export const MAX_IMAGENES = 300;

/** Un recuadro más chico que esto (en la escala 0–1000) no es una foto de producto. */
const LADO_MINIMO = 15;

export type Caja = { ymin: number; xmin: number; ymax: number; xmax: number };

export type ReferenciaImagen =
  | { tipo: "incrustada"; marca: string }
  | { tipo: "pagina"; pagina: number; caja: Caja };

export const marcaImagen = (n: number) => `IMG:${n}`;

/** Lo que el modelo escribió en imagen_url → a qué foto se refiere, o null si no sirve. */
export function leerReferencia(valor: string): ReferenciaImagen | null {
  const texto = valor.trim().replace(/^\[|\]$/g, "");

  const marca = /^IMG:(\d{1,4})$/i.exec(texto);
  if (marca) return { tipo: "incrustada", marca: marcaImagen(Number(marca[1])) };

  const caja = /^p(\d{1,4})\s*:\s*(\d{1,4})\s*,\s*(\d{1,4})\s*,\s*(\d{1,4})\s*,\s*(\d{1,4})$/i.exec(texto);
  if (caja) {
    const [pagina, ymin, xmin, ymax, xmax] = caja.slice(1).map(Number);
    const dentro = [ymin, xmin, ymax, xmax].every((v) => v <= 1000);
    if (pagina >= 1 && dentro && ymax - ymin >= LADO_MINIMO && xmax - xmin >= LADO_MINIMO) {
      return { tipo: "pagina", pagina, caja: { ymin, xmin, ymax, xmax } };
    }
  }
  return null;
}

/** Clave para no procesar dos veces la misma foto (varias presentaciones con una sola foto). */
export function claveReferencia(ref: ReferenciaImagen): string {
  if (ref.tipo === "incrustada") return ref.marca;
  const { ymin, xmin, ymax, xmax } = ref.caja;
  return `p${ref.pagina}:${ymin},${xmin},${ymax},${xmax}`;
}
