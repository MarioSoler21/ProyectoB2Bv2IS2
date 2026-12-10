/**
 * CAPA: Interfaz HTTP.
 *
 * Traduce HTTP ⇄ caso de uso. Trabaja con Request/Response estándar (Web
 * Fetch API), así se prueba llamando a la función sin abrir un puerto.
 *
 *   GET  /salud         → estado del servicio (sin autenticación)
 *   POST /v1/lecturas   → multipart/form-data con `tipo` y `archivo`;
 *                          requiere `Authorization: Bearer <token>`.
 *                          Con tipo "auto" responde { ok, cargas, avisos }:
 *                          el modelo decide qué es cada parte del archivo.
 *                          `imagenes` trae las fotos de productos (id →
 *                          WEBP en base64) que el CSV nombra en imagen_url.
 */

import { timingSafeEqual } from "node:crypto";

import { leerArchivo, leerArchivoAuto, MAX_BYTES, type Dependencias } from "../aplicacion/leer-archivo.ts";
import { esTipoLectura } from "../dominio/contrato.ts";
import { FALLAS, FallaLectura } from "../dominio/errores.ts";

export type ConfigApi = {
  /** Secreto compartido con la app. Solo quien lo tiene puede usar el servicio. */
  token: string;
  /** Si hay un modelo de IA configurado (para /salud). */
  modeloConfigurado: boolean;
};

/** Margen para lo que agrega multipart/form-data alrededor del archivo. */
const MAX_CUERPO = MAX_BYTES + 512 * 1024;

function json(status: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function fallo(codigo: keyof typeof FALLAS | "no_autorizado" | "no_encontrado" | "error_interno"): Response {
  if (codigo === "no_autorizado") return json(401, { ok: false, error: "No autorizado." });
  if (codigo === "no_encontrado") return json(404, { ok: false, error: "Ruta no encontrada." });
  if (codigo === "error_interno") {
    return json(500, { ok: false, error: "No pudimos leer el archivo. Intenta de nuevo o usa la plantilla CSV." });
  }
  return json(FALLAS[codigo].status, { ok: false, error: FALLAS[codigo].mensaje });
}

/** Comparación en tiempo constante, para no filtrar el token por tiempos de respuesta. */
function tokenValido(cabecera: string | null, esperado: string): boolean {
  const recibido = Buffer.from(cabecera?.replace(/^Bearer\s+/i, "") ?? "");
  const correcto = Buffer.from(esperado);
  return recibido.length === correcto.length && timingSafeEqual(recibido, correcto);
}

export function crearApi(dependencias: Dependencias, config: ConfigApi) {
  async function lecturas(request: Request): Promise<Response> {
    if (!tokenValido(request.headers.get("authorization"), config.token)) return fallo("no_autorizado");

    const largo = Number(request.headers.get("content-length") ?? Number.NaN);
    if (!Number.isFinite(largo)) return json(411, { ok: false, error: "Falta Content-Length." });
    if (largo > MAX_CUERPO) return fallo("muy_pesado");

    let datos: FormData;
    try {
      datos = await request.formData();
    } catch {
      return json(400, { ok: false, error: "Se esperaba multipart/form-data con `tipo` y `archivo`." });
    }

    const tipo = datos.get("tipo");
    if (!esTipoLectura(tipo)) return fallo("tipo_invalido");
    const archivo = datos.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return fallo("sin_archivo");

    try {
      const subido = { nombre: archivo.name, bytes: new Uint8Array(await archivo.arrayBuffer()) };
      const resultado =
        tipo === "auto"
          ? await leerArchivoAuto(dependencias, subido)
          : await leerArchivo(dependencias, { tipo, archivo: subido });
      return json(resultado.ok ? 200 : 422, resultado);
    } catch (e) {
      if (e instanceof FallaLectura) return json(e.status, { ok: false, error: e.message });
      console.error("[importacion-ia]", e);
      return fallo("error_interno");
    }
  }

  return async function manejar(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && pathname === "/salud") {
      return json(200, { ok: true, servicio: "importacion-ia", modeloConfigurado: config.modeloConfigurado });
    }
    if (request.method === "POST" && pathname === "/v1/lecturas") return lecturas(request);
    return fallo("no_encontrado");
  };
}
