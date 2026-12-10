/**
 * CAPA: Adaptador — implementa LectorArchivosIA llamando por HTTP al
 * microservicio de importación (servicios/importacion-ia).
 *
 * La app ya no tiene la clave de Gemini: solo la URL del servicio y el token
 * compartido para que nadie más pueda usarlo. Solo código de servidor.
 */

import { log } from "@/lib/observabilidad/log";
import { z } from "zod";

import {
  MENSAJE_NO_CONFIGURADA,
  type LectorArchivosIA,
  type ResultadoLecturaIA,
} from "@/lib/importacion/lector";

/** La IA puede tardar (archivos grandes, reintentos por saturación). */
const TIEMPO_MAXIMO_MS = 180_000;

const respuestaSchema = z.union([
  z.object({
    ok: z.literal(true),
    cargas: z.array(
      z.object({ tipo: z.enum(["usuarios", "productos", "clientes"]), csv: z.string(), total: z.number() }),
    ),
    avisos: z.array(z.string()),
    /** Fotos de productos: id → WEBP en base64. Un servicio viejo no las manda. */
    imagenes: z.record(z.string(), z.string()).default({}),
  }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);

const NO_RESPONDE = "El servicio de lectura con IA no responde. Intenta de nuevo en un minuto o usa la plantilla CSV.";

export function lectorImportacionHttp(
  url = process.env.IMPORTACION_IA_URL,
  token = process.env.IMPORTACION_IA_TOKEN,
): LectorArchivosIA {
  return {
    async leer(archivo): Promise<ResultadoLecturaIA> {
      if (!url || !token) return { ok: false, error: MENSAJE_NO_CONFIGURADA };

      const datos = new FormData();
      // "auto": el servicio decide si el archivo es catálogo, clientes o equipo.
      datos.set("tipo", "auto");
      datos.set("archivo", archivo, archivo.name);

      let respuesta: Response;
      try {
        respuesta = await fetch(new URL("/v1/lecturas", url), {
          method: "POST",
          headers: { authorization: `Bearer ${token}` },
          body: datos,
          signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
          cache: "no-store",
        });
      } catch (e) {
        log.error("importacion_ia.no_responde", { error: e });
        return { ok: false, error: NO_RESPONDE };
      }

      if (respuesta.status === 401) {
        log.error("importacion_ia.token_rechazado", { ayuda: "revisar IMPORTACION_IA_TOKEN en la app y en el servicio" });
        return { ok: false, error: MENSAJE_NO_CONFIGURADA };
      }

      const cuerpo = respuestaSchema.safeParse(await respuesta.json().catch(() => null));
      if (!cuerpo.success) {
        log.error("importacion_ia.respuesta_inesperada", { status: respuesta.status });
        return { ok: false, error: NO_RESPONDE };
      }
      return cuerpo.data;
    },
  };
}
