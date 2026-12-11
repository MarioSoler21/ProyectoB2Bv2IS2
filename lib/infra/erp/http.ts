/**
 * CAPA: Adaptador. Utilidades HTTP comunes a los conectores de ERP: tiempo
 * máximo por pedido, reintento ante 429/503 y errores legibles que nunca
 * incluyen credenciales.
 */

export type Fetch = typeof fetch;

export class ErrorErp extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ErrorErp";
  }
}

const TIEMPO_MAXIMO_MS = 30_000;
const REINTENTOS = 2;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Recorta el cuerpo de una respuesta de error para mostrarlo sin inundar la pantalla. */
export function resumenCuerpo(texto: string): string {
  return texto.replace(/\s+/g, " ").trim().slice(0, 200);
}

/**
 * fetch con tiempo máximo y reintento ante 429 (demasiados pedidos) o 503,
 * esperando lo que diga Retry-After (máx. 10 s) o 1 s, 2 s...
 */
export async function pedir(fetcher: Fetch, url: string, init: RequestInit, erp: string): Promise<Response> {
  for (let intento = 0; ; intento++) {
    let res: Response;
    try {
      res = await fetcher(url, { ...init, redirect: "error", signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) });
    } catch (e) {
      const motivo = e instanceof Error && e.name === "TimeoutError" ? "no respondió a tiempo" : "no se pudo contactar";
      throw new ErrorErp(`${erp} ${motivo} (${new URL(url).host}).`);
    }
    if ((res.status === 429 || res.status === 503) && intento < REINTENTOS) {
      const segundos = Number(res.headers.get("retry-after"));
      await esperar(Number.isFinite(segundos) && segundos > 0 ? Math.min(segundos, 10) * 1000 : 1000 * 2 ** intento);
      continue;
    }
    return res;
  }
}

/** Lee JSON de una respuesta; si no es 2xx lanza ErrorErp con el detalle. */
export async function leerJson<T>(res: Response, erp: string, que: string): Promise<T> {
  const texto = await res.text();
  if (!res.ok) {
    const detalle = resumenCuerpo(texto);
    const credenciales = res.status === 401 || res.status === 403 ? " Revisá las credenciales y los permisos." : "";
    throw new ErrorErp(`${erp} respondió ${res.status} al ${que}.${credenciales}${detalle ? ` Detalle: ${detalle}` : ""}`, res.status);
  }
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw new ErrorErp(`${erp} devolvió algo que no es JSON al ${que}. ¿La dirección es la correcta?`);
  }
}

/** Tope de artículos por empresa, para no quedarse en un bucle si el ERP pagina mal. */
export const MAXIMO_ARTICULOS = 50_000;

export function texto(v: unknown): string {
  return typeof v === "string" ? v : v === null || v === undefined ? "" : String(v);
}
