import type { ProductoPortal } from "./types";

/** Resultados visibles antes de "Ver más": evita que la lista empuje todo el pedido. */
export const RESULTADOS_INICIALES = 8;

/** Minúsculas y sin tildes, para comparar textos escritos a mano. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/**
 * Puntaje de coincidencia: substring (mejor cuanto antes aparezca) o, si no,
 * subsecuencia penalizada por huecos. -1 = no coincide.
 */
export function puntajeCoincidencia(texto: string, consulta: string): number {
  const t = normalizar(texto);
  const q = normalizar(consulta).trim();
  if (!q) return 0;

  const indice = t.indexOf(q);
  if (indice === 0) return 1000;
  if (indice > 0) return 850 - indice;

  let desde = 0;
  let anterior = -1;
  let huecos = 0;
  for (const caracter of q) {
    const encontrado = t.indexOf(caracter, desde);
    if (encontrado === -1) return -1;
    if (anterior !== -1) huecos += encontrado - anterior - 1;
    anterior = encontrado;
    desde = encontrado + 1;
  }
  return 500 - huecos * 6;
}

/** Palabras de un texto ya normalizado: "Café Maya 400g" → ["cafe", "maya", "400g"]. */
const palabrasDe = (texto: string) => normalizar(texto).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Distancia de edición con transposiciones (Damerau-Levenshtein restringida):
 * cuántas letras hay que cambiar, agregar, quitar o intercambiar. "aros" →
 * "arroz" = 2; "cafe" → "acfe" = 1.
 */
export function distanciaEdicion(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Cuánto vale una palabra que solo aparece en la categoría, frente al nombre o el código. */
const PESO_CATEGORIA = 0.5;

/** Errores de tipeo que se perdonan según el largo de lo escrito. */
const toleranciaPara = (largo: number) => (largo >= 7 ? 2 : largo >= 4 ? 1 : 0);

/**
 * Qué tan bien una palabra escrita calza con alguna palabra del producto.
 * Exacta > empieza igual > está adentro > con errores de tipeo. -1 = ninguna.
 */
function puntajePalabra(escrita: string, palabras: readonly string[]): number {
  let mejor = -1;
  const tolerancia = toleranciaPara(escrita.length);
  for (const palabra of palabras) {
    if (palabra === escrita) return 100;
    if (palabra.startsWith(escrita)) mejor = Math.max(mejor, 90);
    else if (palabra.includes(escrita)) mejor = Math.max(mejor, 70);
    else if (tolerancia > 0) {
      // Contra la palabra entera ("aros" ≈ "arroz") o contra su comienzo, por
      // si todavía se está escribiendo ("arrz" ≈ "arro…").
      const distancia = Math.min(
        distanciaEdicion(escrita, palabra),
        distanciaEdicion(escrita, palabra.slice(0, escrita.length)),
      );
      if (distancia <= tolerancia) mejor = Math.max(mejor, 60 - distancia * 15);
    }
  }
  return mejor;
}

/**
 * Puntaje de un producto para una búsqueda, o -1 si no coincide. Cada palabra
 * escrita tiene que aparecer (en cualquier orden) en el nombre, el código o la
 * categoría, aunque sea con errores de tipeo. Si no, vale como abreviatura
 * de una palabra del nombre o el código ("arz" → "arroz").
 */
export function puntajeProducto(producto: ProductoPortal, consulta: string): number {
  const escritas = palabrasDe(consulta);
  if (escritas.length === 0) return 0;

  const propias = palabrasDe(`${producto.nombre} ${producto.sku}`);
  const deCategoria = palabrasDe(producto.categoria);
  let total = 0;
  for (const escrita of escritas) {
    // Coincidir por la categoría vale menos que por el nombre: "cemnto" pone
    // primero los cementos y después el resto de "Cemento y agregados".
    const puntaje = Math.max(
      puntajePalabra(escrita, propias),
      puntajePalabra(escrita, deCategoria) * PESO_CATEGORIA,
    );
    if (puntaje < 0) {
      total = -1;
      break;
    }
    total += puntaje;
  }

  if (total >= 0) {
    const promedio = total / escritas.length;
    // Lo escrito tal cual dentro del nombre o el código va primero.
    const exacta = puntajeCoincidencia(`${producto.nombre} ${producto.sku}`, consulta);
    return 1000 + promedio + (exacta >= 850 ? exacta / 10 : 0);
  }
  // Abreviatura: una sola palabra escrita cuyas letras están en orden dentro
  // de UNA palabra del producto que empieza igual ("cmto" → "cemento"). Si se
  // permitiera repartirlas entre varias palabras, "arena" calzaría con
  // "costillA bRiskEt iNdiAna".
  if (escritas.length > 1) return -1;
  const [escrita] = escritas;
  let abreviatura = -1;
  for (const palabra of propias) {
    if (palabra[0] !== escrita[0]) continue;
    abreviatura = Math.max(abreviatura, puntajeCoincidencia(palabra, escrita));
  }
  return abreviatura >= MINIMO_ABREVIATURA ? abreviatura : -1;
}

/** Con más saltos que esto entre letras, "parece" a todo: "aceite" no es una abreviatura. */
const MINIMO_ABREVIATURA = 440;

/** Productos que coinciden con la consulta (por nombre, código o categoría), del mejor al peor. */
export function buscarProductos(productos: ProductoPortal[], consulta: string): ProductoPortal[] {
  if (!consulta.trim()) return [];

  return productos
    .map((producto) => ({ producto, puntaje: puntajeProducto(producto, consulta) }))
    .filter(({ puntaje }) => puntaje >= 0)
    .sort((a, b) => b.puntaje - a.puntaje || a.producto.nombre.localeCompare(b.producto.nombre))
    .map(({ producto }) => producto);
}
