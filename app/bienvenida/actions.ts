"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { inicioDeRol } from "@/lib/auth/permisos";
import { requireAdmin } from "@/lib/admin-action-utils";
import { createAdminClient } from "@/lib/supabase/admin";

/** Cierra la carga inicial (terminada u omitida) y entra al panel. */
export async function terminarBienvenida() {
  const sesion = await requireAdmin();
  const { error } = await createAdminClient()
    .from("tenants")
    .update({ onboarding_completado_at: new Date().toISOString() })
    .eq("id", sesion.id)
    .is("onboarding_completado_at", null);
  if (error) throw error;

  revalidatePath("/", "layout");
  redirect(inicioDeRol(sesion.rol));
}
