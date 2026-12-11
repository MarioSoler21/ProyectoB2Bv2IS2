import "server-only";

import type { ResumenSincronizacion } from "@/lib/aplicacion/sincronizar-erp";
import type { ProveedorErp } from "@/lib/domain/erp";
import { claveDesdeEntorno } from "@/lib/infra/cifrado";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Lectura de la integración con ERP para el panel. Nunca devuelve las
 * credenciales (ni cifradas): solo la configuración no secreta y el estado.
 */

export type EstadoIntegracionErp = {
  proveedor: ProveedorErp;
  config: Record<string, string>;
  activo: boolean;
  ultimaSincronizacion: string | null;
  ultimoEstado: "ok" | "error" | null;
  ultimoError: string | null;
  ultimoResumen: ResumenSincronizacion | null;
};

/** null = sin conexión; "sin_migracion" = falta aplicar la migración. */
export async function getIntegracionErp(tenantId: string): Promise<EstadoIntegracionErp | null | "sin_migracion"> {
  const { data, error } = await createAdminClient()
    .from("erp_conexiones")
    .select("proveedor, config, activo, ultima_sincronizacion, ultimo_estado, ultimo_error, ultimo_resumen")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return "sin_migracion";
    throw error;
  }
  if (!data) return null;
  return {
    proveedor: data.proveedor as ProveedorErp,
    config: Object.fromEntries(Object.entries(data.config ?? {}).map(([k, v]) => [k, String(v ?? "")])),
    activo: data.activo,
    ultimaSincronizacion: data.ultima_sincronizacion,
    ultimoEstado: data.ultimo_estado as EstadoIntegracionErp["ultimoEstado"],
    ultimoError: data.ultimo_error,
    ultimoResumen: data.ultimo_resumen as ResumenSincronizacion | null,
  };
}

/** ¿El servidor tiene la clave para cifrar credenciales? */
export function cifradoErpConfigurado(): boolean {
  try {
    claveDesdeEntorno();
    return true;
  } catch {
    return false;
  }
}
