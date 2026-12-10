import { log } from "@/lib/observabilidad/log";
import "server-only";

import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Estado comercial de la empresa: si pagó la mensualidad, si ya hizo la carga
 * inicial de datos y si ya tiene catálogo. Lo usan la sesión y las guardas de acceso.
 */
export type EstadoSuscripcion = "activa" | "pendiente" | "vencida" | "cancelada";

export type EstadoCuenta = {
  suscripcion: EstadoSuscripcion;
  plan: string;
  venceEl: string | null;
  onboardingCompleto: boolean;
  /** Si la empresa tiene al menos un producto cargado (activo o no). */
  tieneCatalogo: boolean;
};

/**
 * El pago de la mensualidad es simulado (no se cobra) mientras no haya
 * pasarela real. Está encendido por defecto (también en producción) para que
 * se pueda entrar; se apaga con PAGO_SIMULADO_ENABLED=false.
 */
export const PAGO_SIMULADO_ENABLED = process.env.PAGO_SIMULADO_ENABLED !== "false";

/** Sin la migración 20261130100001 no hay tabla de suscripciones: no bloquear. */
const SIN_MIGRAR: EstadoCuenta = {
  suscripcion: "activa",
  plan: "basico",
  venceEl: null,
  onboardingCompleto: true,
  tieneCatalogo: true,
};

function faltaLaTabla(error: { code?: string }) {
  // 42P01: tabla inexistente; 42703: columna inexistente; PGRST20x: PostgREST no la ve.
  return ["42P01", "42703", "PGRST200", "PGRST204", "PGRST205"].includes(error.code ?? "");
}

/** Memorizada por render: la sesión la precarga y después la reutiliza. */
export const getEstadoCuenta = cache(async (tenantId: string): Promise<EstadoCuenta> => {
  const admin = createAdminClient();
  const [tenant, suscripcion, producto] = await Promise.all([
    admin.from("tenants").select("plan, onboarding_completado_at").eq("id", tenantId).maybeSingle(),
    admin.from("suscripciones").select("plan, estado, vence_el").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("productos").select("id").eq("tenant_id", tenantId).limit(1),
  ]);

  for (const r of [tenant, suscripcion]) {
    if (r.error) {
      if (faltaLaTabla(r.error)) {
        log.warn("cuenta.falta_migracion_suscripciones");
        return SIN_MIGRAR;
      }
      throw r.error;
    }
  }

  const s = suscripcion.data;
  let estado: EstadoSuscripcion = "pendiente";
  if (s?.estado === "cancelada") estado = "cancelada";
  else if (s?.estado === "activa") {
    estado = s.vence_el && new Date(s.vence_el) > new Date() ? "activa" : "vencida";
  }

  return {
    suscripcion: estado,
    plan: s?.plan ?? tenant.data?.plan ?? "basico",
    venceEl: s?.vence_el ?? null,
    onboardingCompleto: tenant.data?.onboarding_completado_at != null,
    // Si la consulta falla no se manda a nadie a importar por error.
    tieneCatalogo: producto.error ? true : producto.data.length > 0,
  };
});
