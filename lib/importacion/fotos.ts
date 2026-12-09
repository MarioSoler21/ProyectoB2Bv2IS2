import { escribirFilaCsv, leerCsv } from "./csv";

/**
 * Fotos que sacó la IA del catálogo. El servicio devuelve cada foto aparte
 * (id → WEBP en base64) y en el CSV de productos, la columna imagen_url trae
 * ese id ("img-1"). Una vez subidas, el id se cambia por la URL definitiva.
 * Código puro: se prueba sin red.
 */

const COLUMNA = "imagen_url";

const esEnlace = (valor: string) => valor.startsWith("https://");

/** Ids de foto que usa el CSV (los que hay que subir). */
export function idsDeFotos(csv: string): Set<string> {
  const [encabezados, ...filas] = leerCsv(csv);
  const col = encabezados?.indexOf(COLUMNA) ?? -1;
  const ids = new Set<string>();
  if (col === -1) return ids;
  for (const fila of filas) {
    const valor = (fila[col] ?? "").trim();
    if (valor && !esEnlace(valor)) ids.add(valor);
  }
  return ids;
}

/**
 * Cambia cada id por su URL. Un id sin URL (la foto no se pudo subir) queda
 * vacío: el producto se carga igual, sin foto. Los enlaces https se respetan.
 */
export function ponerUrlsDeFotos(csv: string, urlPorId: ReadonlyMap<string, string>): string {
  const matriz = leerCsv(csv);
  const col = matriz[0]?.indexOf(COLUMNA) ?? -1;
  if (col === -1) return csv;
  return matriz
    .map((fila, i) => {
      const valor = (fila[col] ?? "").trim();
      if (i === 0 || !valor || esEnlace(valor)) return escribirFilaCsv(fila);
      const nueva = [...fila];
      nueva[col] = urlPorId.get(valor) ?? "";
      return escribirFilaCsv(nueva);
    })
    .join("\r\n");
}
