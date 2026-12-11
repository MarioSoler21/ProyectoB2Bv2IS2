/**
 * CAPA: Adaptador (infraestructura). Integración con Google Sheets en
 * Supabase (service_role): tokens, recepción de la hoja y su estado.
 */

import { createHash, randomBytes } from "node:crypto";

import type { IntegracionSheetsRepository, ResultadoRecepcion } from "@/lib/aplicacion/recibir-sheets";
import type { ResumenLote } from "@/lib/aplicacion/sincronizar-erp";
import type { FilaSincronizacion } from "@/lib/domain/erp";
import { log } from "@/lib/observabilidad/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { cifrar, contextoTenant } from "./cifrado";

/** Token nuevo: "pds_" + 32 bytes al azar (base64url). */
export function generarTokenSheets(): string {
  return `pds_${randomBytes(32).toString("base64url")}`;
}

export function hashTokenSheets(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Token del encabezado Authorization: Bearer …, o null si no tiene la forma esperada. */
export function tokenDeCabecera(cabecera: string | null): string | null {
  const token = cabecera?.replace(/^Bearer\s+/i, "").trim() ?? "";
  return /^pds_[A-Za-z0-9_-]{40,60}$/.test(token) ? token : null;
}

export function repoSheetsSupabase(): IntegracionSheetsRepository {
  const supabase = createAdminClient();
  return {
    async tenantDelToken(tokenHash: string) {
      const { data, error } = await supabase
        .from("sheets_conexiones")
        .select("tenant_id, tenants!inner(activo)")
        .eq("token_hash", tokenHash)
        .eq("activo", true)
        .eq("tenants.activo", true)
        .maybeSingle();
      if (error) throw new Error(`No se pudo validar el token: ${error.message}`);
      return data ? Number(data.tenant_id) : null;
    },

    async guardarLote(tenantId: number, filas: FilaSincronizacion[], motivo: string): Promise<ResumenLote> {
      const { data, error } = await supabase.rpc("sincronizar_productos_erp", {
        p_tenant_id: tenantId,
        p_filas: filas,
        p_motivo: motivo,
      });
      if (error) throw new Error(`No se pudieron guardar los productos: ${error.message}`);
      return data as ResumenLote;
    },

    async registrarResultado(tenantId: number, resultado: ResultadoRecepcion, momento: Date) {
      const { error } = await supabase
        .from("sheets_conexiones")
        .update({
          ultima_recepcion: momento.toISOString(),
          ultimo_estado: resultado.ok ? "ok" : "error",
          ultimo_error: resultado.ok ? null : resultado.error,
          ...(resultado.ok ? { ultimo_resumen: resultado.resumen } : {}),
        })
        .eq("tenant_id", tenantId);
      if (error) log.error("sheets.registrar_resultado", { tenant: tenantId, codigo: error.code });
    },
  };
}

/**
 * Activa la integración (o cambia el token): guarda el hash para validar y
 * el token cifrado para volver a mostrar el script. El token anterior deja
 * de servir en el acto.
 */
export async function guardarTokenSheets(tenantId: number, token: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("sheets_conexiones")
    .upsert(
      {
        tenant_id: tenantId,
        token_hash: hashTokenSheets(token),
        token_cifrado: cifrar(token, contextoTenant(tenantId)),
        activo: true,
      },
      { onConflict: "tenant_id" },
    );
  if (error) throw new Error(`No se pudo activar Google Sheets: ${error.message}`);
}

export async function desactivarSheets(tenantId: number): Promise<void> {
  const { error } = await createAdminClient().from("sheets_conexiones").delete().eq("tenant_id", tenantId);
  if (error) throw new Error(`No se pudo desconectar Google Sheets: ${error.message}`);
}
