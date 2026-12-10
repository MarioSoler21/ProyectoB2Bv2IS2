"use server";

import { log } from "@/lib/observabilidad/log";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { inicioDeRol, puede } from "@/lib/auth/permisos";
import { PAGO_SIMULADO_ENABLED } from "@/lib/cuenta";
import { getPlan } from "@/lib/planes";
import { getSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export type PagoState = { error?: string };

/**
 * Paga un mes del plan elegido. Por ahora el cobro es simulado: no hay
 * pasarela, se registra el pago con proveedor "simulado". Para conectar una
 * pasarela real, este es el lugar: cobrar primero y solo con el cobro
 * confirmado llamar a activar_suscripcion con su referencia.
 *
 * No usa sesionConPermiso porque esa guarda exige la mensualidad al día, que
 * es justo lo que se está pagando.
 */
export async function pagarSuscripcion(_prev: PagoState, formData: FormData): Promise<PagoState> {
  const sesion = await getSession();
  if (!sesion) redirect("/login");
  if (!puede(sesion.rol, "administrar")) {
    return { error: "Solo un administrador de la empresa puede pagar la mensualidad." };
  }
  if (!PAGO_SIMULADO_ENABLED) {
    return { error: "El pago en línea todavía no está disponible. Escríbenos para activar tu cuenta." };
  }

  const plan = getPlan(String(formData.get("plan") ?? ""));
  if (!plan) return { error: "Elige un plan." };

  const { error } = await createAdminClient().rpc("activar_suscripcion", {
    p_tenant_id: Number(sesion.id),
    p_plan: plan.id,
    p_monto: plan.precio,
    p_proveedor: "simulado",
    p_referencia: `SIM-${randomUUID().slice(0, 8).toUpperCase()}`,
    p_usuario_id: sesion.usuarioId,
  });
  if (error) {
    log.error("suscripcion.pago", { error });
    return { error: "No pudimos registrar el pago. Intenta de nuevo." };
  }

  revalidatePath("/", "layout");
  redirect(sesion.cuenta.onboardingCompleto ? inicioDeRol(sesion.rol) : "/bienvenida");
}
