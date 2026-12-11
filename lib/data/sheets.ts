import "server-only";

import type { ResumenSincronizacion } from "@/lib/aplicacion/sincronizar-erp";
import { scriptAppsScript } from "@/lib/integraciones/apps-script";
import { contextoTenant, descifrar } from "@/lib/infra/cifrado";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { URL_SITIO } from "@/lib/sitio";
import { createAdminClient } from "@/lib/supabase/admin";

/** Adónde manda el Apps Script: siempre el dominio público (Google no llega a localhost). */
export const URL_RECEPCION_SHEETS = new URL("/api/integraciones/sheets", URL_SITIO).toString();

export type EstadoIntegracionSheets = {
  /** Script listo para pegar, con el token de la empresa. null si no se pudo descifrar. */
  script: string | null;
  ultimaRecepcion: string | null;
  ultimoEstado: "ok" | "error" | null;
  ultimoError: string | null;
  ultimoResumen: ResumenSincronizacion | null;
};

/** null = sin activar; "sin_migracion" = falta aplicar la migración. */
export async function getIntegracionSheets(
  tenantId: string,
): Promise<EstadoIntegracionSheets | null | "sin_migracion"> {
  const { data, error } = await createAdminClient()
    .from("sheets_conexiones")
    .select("token_cifrado, ultima_recepcion, ultimo_estado, ultimo_error, ultimo_resumen")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return "sin_migracion";
    throw error;
  }
  if (!data) return null;

  let script: string | null = null;
  try {
    const token = descifrar(data.token_cifrado, contextoTenant(tenantId));
    script = scriptAppsScript(URL_RECEPCION_SHEETS, token);
  } catch {
    // Clave cambiada o ausente: el panel ofrece generar un token nuevo.
  }
  return {
    script,
    ultimaRecepcion: data.ultima_recepcion,
    ultimoEstado: data.ultimo_estado as EstadoIntegracionSheets["ultimoEstado"],
    ultimoError: data.ultimo_error,
    ultimoResumen: data.ultimo_resumen as ResumenSincronizacion | null,
  };
}
