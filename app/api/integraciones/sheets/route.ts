import { recibirHoja } from "@/lib/aplicacion/recibir-sheets";
import { log, medir } from "@/lib/observabilidad/log";
import { hashTokenSheets, repoSheetsSupabase, tokenDeCabecera } from "@/lib/infra/repo-sheets-supabase";

/**
 * Recepción de Google Sheets: el Apps Script de la distribuidora manda acá
 * su hoja ({ encabezados, filas }) con su token en Authorization: Bearer.
 * El token identifica a la empresa; no hace falta sesión. Pedidly no
 * responde con datos propios, solo con el resumen de lo guardado.
 */

// Catálogos grandes: varios lotes contra la base.
export const maxDuration = 60;

/** Tope del cuerpo: ~10.000 filas de productos entran holgadas. */
const MAX_BYTES = 5 * 1024 * 1024;

const respuesta = (status: number, cuerpo: Record<string, unknown>) =>
  Response.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const token = tokenDeCabecera(request.headers.get("authorization"));
  if (!token) return respuesta(401, { ok: false, error: "Falta el token de Pedidly o no es válido." });

  const largo = Number(request.headers.get("content-length") ?? 0);
  if (largo > MAX_BYTES) return respuesta(413, { ok: false, error: "La hoja es demasiado grande (máximo 5 MB)." });

  const repo = repoSheetsSupabase();
  let tenantId: number | null;
  try {
    tenantId = await repo.tenantDelToken(hashTokenSheets(token));
  } catch (e) {
    log.error("sheets.token", { error: e instanceof Error ? e.message : String(e) });
    return respuesta(503, { ok: false, error: "Pedidly no está disponible ahora. Se reintentará solo." });
  }
  if (tenantId === null) {
    return respuesta(401, {
      ok: false,
      error: "Token no reconocido. Copia de nuevo el script desde Pedidly (Admin → Integraciones).",
    });
  }

  let cuerpo: unknown;
  try {
    const textoCuerpo = await request.text();
    if (textoCuerpo.length > MAX_BYTES) {
      return respuesta(413, { ok: false, error: "La hoja es demasiado grande (máximo 5 MB)." });
    }
    cuerpo = JSON.parse(textoCuerpo);
  } catch {
    return respuesta(400, { ok: false, error: "El cuerpo no es JSON válido." });
  }

  const resultado = await medir("sheets.recepcion", () => recibirHoja(tenantId, cuerpo, repo));
  if (!resultado.ok) {
    log.warn("sheets.rechazada", { tenant: tenantId, error: resultado.error });
    return respuesta(422, { ok: false, error: resultado.error });
  }
  log.info("sheets.recibida", { tenant: tenantId, ...resultado.resumen });
  return respuesta(200, { ok: true, ...resultado.resumen });
}
