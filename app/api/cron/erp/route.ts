/**
 * GET /api/cron/erp — trae catálogo y existencias de los ERP conectados.
 *
 * Lo llama cada hora .github/workflows/erp.yml con
 * `Authorization: Bearer <CRON_SECRET>` (el mismo secreto que los
 * recordatorios). Sin ese secreto responde 401. Va empresa por empresa; si
 * se acaba el tiempo, las que faltan van primero en la próxima corrida.
 */

import { timingSafeEqual } from "node:crypto";

import { sincronizarTodas } from "@/lib/aplicacion/sincronizar-erp";
import { abrirConexion } from "@/lib/infra/erp";
import { repoErpSupabase } from "@/lib/infra/repo-erp-supabase";
import { log, medir } from "@/lib/observabilidad/log";

export const maxDuration = 60;

/** No se empieza otra empresa pasado este tiempo (deja margen al límite de 60 s). */
const PRESUPUESTO_MS = 35_000;

function autorizado(cabecera: string | null, secreto: string): boolean {
  const recibido = Buffer.from(cabecera?.replace(/^Bearer\s+/i, "") ?? "");
  const esperado = Buffer.from(secreto);
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET ?? "";
  if (secreto.length < 16) {
    log.error("erp.sin_cron_secret");
    return Response.json({ ok: false, error: "Falta CRON_SECRET en el servidor." }, { status: 503 });
  }
  if (!autorizado(request.headers.get("authorization"), secreto)) {
    return Response.json({ ok: false, error: "No autorizado." }, { status: 401 });
  }

  try {
    const resumen = await medir("erp.corrida", () =>
      sincronizarTodas({ repo: repoErpSupabase(), abrir: (c) => abrirConexion(c) }, PRESUPUESTO_MS),
    );
    log.info("erp.resumen", resumen);
    return Response.json({ ok: true, ...resumen }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "Falló la sincronización con los ERP." }, { status: 500 });
  }
}
