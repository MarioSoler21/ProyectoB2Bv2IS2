/**
 * Logs estructurados: una línea JSON por evento, con hora, nivel, nombre del
 * evento y campos. Vercel (y Render en el microservicio) guardan la salida
 * estándar, así que se puede filtrar por `evento` o `nivel` en vez de buscar
 * texto libre.
 *
 * Nunca se registran datos sensibles: cualquier campo cuyo nombre parezca
 * contraseña, token, clave, correo o teléfono se reemplaza por "[oculto]".
 */

export type Nivel = "info" | "warn" | "error";
export type Campos = Record<string, unknown>;

const SENSIBLE = /pass|contrase|token|secret|clave|key|auth|cookie|correo|email|tel[eé]fono|phone/i;
const PROFUNDIDAD_MAX = 4;

/** Copia los campos ocultando los sensibles y convirtiendo errores en texto. */
export function limpiarCampos(valor: unknown, profundidad = 0): unknown {
  if (valor instanceof Error) {
    const conCodigo = valor as Error & { code?: unknown };
    return { mensaje: valor.message, tipo: valor.name, ...(conCodigo.code ? { codigo: conCodigo.code } : {}) };
  }
  if (valor === null || typeof valor !== "object") return valor;
  if (profundidad >= PROFUNDIDAD_MAX) return "[...]";
  if (Array.isArray(valor)) return valor.map((v) => limpiarCampos(v, profundidad + 1));

  const salida: Campos = {};
  for (const [clave, v] of Object.entries(valor)) {
    salida[clave] = SENSIBLE.test(clave) ? "[oculto]" : limpiarCampos(v, profundidad + 1);
  }
  return salida;
}

/** Arma la línea JSON (separado de `registrar` para poder probarlo). */
export function lineaDeLog(nivel: Nivel, evento: string, campos: Campos = {}, ahora = new Date()): string {
  return JSON.stringify({
    hora: ahora.toISOString(),
    nivel,
    evento,
    ...(limpiarCampos(campos) as Campos),
  });
}

export function registrar(nivel: Nivel, evento: string, campos: Campos = {}): void {
  const linea = lineaDeLog(nivel, evento, campos);
  if (nivel === "error") console.error(linea);
  else if (nivel === "warn") console.warn(linea);
  else console.log(linea);
}

export const log = {
  info: (evento: string, campos?: Campos) => registrar("info", evento, campos),
  warn: (evento: string, campos?: Campos) => registrar("warn", evento, campos),
  error: (evento: string, campos?: Campos) => registrar("error", evento, campos),
};

/**
 * Mide cuánto tarda una operación y deja un log con `duracion_ms` y `ok`.
 * Es la métrica de latencia de las operaciones importantes (pedidos,
 * importaciones); si falla, registra el error y lo vuelve a lanzar.
 */
export async function medir<T>(evento: string, fn: () => Promise<T>, campos: Campos = {}): Promise<T> {
  const inicio = performance.now();
  try {
    const resultado = await fn();
    log.info(evento, { ...campos, ok: true, duracion_ms: Math.round(performance.now() - inicio) });
    return resultado;
  } catch (error) {
    log.error(evento, { ...campos, ok: false, duracion_ms: Math.round(performance.now() - inicio), error });
    throw error;
  }
}
