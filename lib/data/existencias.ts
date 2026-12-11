import "server-only";

import { cache } from "react";

import {
  esModoExistencias,
  modoEfectivo,
  type EstadoProducto,
  type ModoExistencias,
} from "@/lib/domain/existencias";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Modo de existencias de la empresa y productos agotados (modo manual).
 * Si la migración 20261215100001 todavía no está aplicada, responde como
 * antes ("cantidades", nada agotado): el catálogo nunca se cae por esto.
 */

export type ModoEmpresa = {
  /** Lo que eligió la empresa en Configuración. */
  configurado: ModoExistencias;
  /** Hay un ERP o Google Sheets conectado: el stock viene de ahí. */
  integracion: "erp" | "sheets" | null;
  /** El que se aplica. */
  efectivo: ModoExistencias;
  /** false = falta la migración (no se puede cambiar el modo todavía). */
  disponibleEnBase: boolean;
};

async function hayFila(tabla: "erp_conexiones" | "sheets_conexiones", tenantId: string): Promise<boolean> {
  const { count, error } = await createAdminClient()
    .from(tabla)
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("activo", true);
  if (error) {
    if (faltaMigracion(error)) return false;
    throw error;
  }
  return (count ?? 0) > 0;
}

export const getModoExistencias = cache(async (tenantId: string): Promise<ModoEmpresa> => {
  const [tenant, erp, sheets] = await Promise.all([
    createAdminClient().from("tenants").select("control_existencias").eq("id", tenantId).maybeSingle(),
    hayFila("erp_conexiones", tenantId),
    hayFila("sheets_conexiones", tenantId),
  ]);

  let configurado: ModoExistencias = "cantidades";
  let disponibleEnBase = true;
  if (tenant.error) {
    if (!faltaMigracion(tenant.error)) throw tenant.error;
    disponibleEnBase = false;
  } else if (esModoExistencias(tenant.data?.control_existencias)) {
    configurado = tenant.data.control_existencias;
  }

  const integracion = erp ? "erp" : sheets ? "sheets" : null;
  return { configurado, integracion, efectivo: modoEfectivo(configurado, integracion !== null), disponibleEnBase };
});

/** Ids de productos marcados agotados por el admin (solo cuentan en modo manual). */
export const getIdsAgotados = cache(async (tenantId: string): Promise<Set<number>> => {
  const { data, error } = await createAdminClient()
    .from("productos")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("disponible", false);
  if (error) {
    if (faltaMigracion(error)) return new Set();
    throw error;
  }
  return new Set(data.map((p) => Number(p.id)));
});

/**
 * Estado de cada producto para una empresa. Decisión 2026-12-11: ya no se
 * controlan existencias en la app; un producto se puede pedir si está activo
 * (los inactivos ni llegan al catálogo). Por eso todo sale "disponible".
 * Se deja la función para no tocar a quienes la usan.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma estable para quienes la llaman
export async function estadosDeEmpresa(_tenantId: string | number): Promise<(producto: { id: number; stock: number }) => EstadoProducto> {
  return () => "disponible";
}
