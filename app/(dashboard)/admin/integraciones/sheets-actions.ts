"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin-action-utils";
import { claveDesdeEntorno } from "@/lib/infra/cifrado";
import { desactivarSheets, generarTokenSheets, guardarTokenSheets } from "@/lib/infra/repo-sheets-supabase";
import { log } from "@/lib/observabilidad/log";
import type { FormState } from "@/lib/validation/admin";

/**
 * Google Sheets en Admin → Integraciones. Activar y "token nuevo" hacen lo
 * mismo: generan un token, guardan su hash (y una copia cifrada para volver
 * a mostrar el script). El token anterior deja de funcionar al instante.
 */
export async function activarSheets(): Promise<FormState> {
  const sesion = await requireAdmin();
  try {
    claveDesdeEntorno();
  } catch {
    return { ok: false, error: "El servidor no tiene configurada la clave de cifrado (ERP_CREDENCIALES_CLAVE)." };
  }
  try {
    await guardarTokenSheets(Number(sesion.id), generarTokenSheets());
  } catch (e) {
    log.error("sheets.activar", { error: e instanceof Error ? e.message : String(e) });
    return { ok: false, error: "No pudimos activar Google Sheets. Inténtalo de nuevo." };
  }
  revalidatePath("/admin/integraciones");
  return { ok: true };
}

export async function desconectarSheets(): Promise<FormState> {
  const sesion = await requireAdmin();
  try {
    await desactivarSheets(Number(sesion.id));
  } catch (e) {
    log.error("sheets.desconectar", { error: e instanceof Error ? e.message : String(e) });
    return { ok: false, error: "No pudimos desconectar Google Sheets. Inténtalo de nuevo." };
  }
  revalidatePath("/admin/integraciones");
  return { ok: true };
}
