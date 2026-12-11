/**
 * CAPA: Adaptador (infraestructura).
 *
 * Implementa IntegracionErpRepository contra Supabase con el cliente admin
 * (service_role, salta RLS): cada consulta filtra por tenant a mano. La
 * tabla erp_conexiones no es visible para anon ni authenticated.
 */

import type {
  ConexionGuardada,
  IntegracionErpRepository,
  ResultadoSincronizacion,
  ResumenLote,
} from "@/lib/aplicacion/sincronizar-erp";
import type { FilaSincronizacion, ProveedorErp } from "@/lib/domain/erp";
import { log } from "@/lib/observabilidad/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { faltaMigracion } from "./repo-recordatorios-supabase";

export function repoErpSupabase(): IntegracionErpRepository {
  const supabase = createAdminClient();

  return {
    async conexionesActivas(): Promise<ConexionGuardada[]> {
      const { data, error } = await supabase
        .from("erp_conexiones")
        .select("tenant_id, proveedor, config, credenciales, tenants!inner(activo)")
        .eq("activo", true)
        .eq("tenants.activo", true)
        .order("ultima_sincronizacion", { ascending: true, nullsFirst: true });
      if (error) {
        if (faltaMigracion(error)) {
          log.warn("erp.falta_migracion");
          return [];
        }
        throw error;
      }
      return (data ?? []).map((r) => ({
        tenantId: Number(r.tenant_id),
        proveedor: r.proveedor as ProveedorErp,
        config: (r.config ?? {}) as Record<string, unknown>,
        credenciales: r.credenciales as string,
      }));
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

    async registrarResultado(tenantId: number, resultado: ResultadoSincronizacion, momento: Date) {
      const { error } = await supabase
        .from("erp_conexiones")
        .update({
          ultima_sincronizacion: momento.toISOString(),
          ultimo_estado: resultado.ok ? "ok" : "error",
          ultimo_error: resultado.ok ? null : resultado.error,
          ...(resultado.ok ? { ultimo_resumen: resultado.resumen } : {}),
        })
        .eq("tenant_id", tenantId);
      if (error) log.error("erp.registrar_resultado", { tenant: tenantId, codigo: error.code });
    },
  };
}

/** Conexión guardada de una empresa (credenciales cifradas), o null. */
export async function conexionDeEmpresa(tenantId: number): Promise<ConexionGuardada | null> {
  const { data, error } = await createAdminClient()
    .from("erp_conexiones")
    .select("tenant_id, proveedor, config, credenciales")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  if (!data) return null;
  return {
    tenantId: Number(data.tenant_id),
    proveedor: data.proveedor as ProveedorErp,
    config: (data.config ?? {}) as Record<string, unknown>,
    credenciales: data.credenciales as string,
  };
}
