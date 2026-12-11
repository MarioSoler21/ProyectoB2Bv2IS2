"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, pgErrorState } from "@/lib/admin-action-utils";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { esModoExistencias } from "@/lib/domain/existencias";
import {
  parseForm,
  recordatoriosSchema,
  tenantConfigSchema,
  type FormState,
} from "@/lib/validation/admin";

const EXT_POR_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

function revalidarMarca() {
  revalidatePath("/admin/configuracion");
  revalidatePath("/", "layout");
}

export async function actualizarConfiguracion(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const parsed = parseForm(tenantConfigSchema, formData);
  if (!parsed.ok) return parsed.state;

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("tenants")
    .update(parsed.data)
    .eq("id", tenant.id);
  if (error) return pgErrorState(error);

  revalidarMarca();
  return { ok: true };
}

export async function subirLogoTenant(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const file = formData.get("logo");

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Elegí un archivo de imagen." };
  }
  if (!EXT_POR_MIME[file.type]) {
    return { ok: false, error: "Formato no soportado (PNG, JPG, WEBP o SVG)." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { ok: false, error: "El archivo supera los 2 MB." };
  }

  const supabase = createAdminClient();
  const path = `tenant-${tenant.id}/logo-${Date.now()}.${EXT_POR_MIME[file.type]}`;

  const { error: upErr } = await supabase.storage
    .from("branding")
    .upload(path, file, { contentType: file.type, upsert: true });
  if (upErr) return { ok: false, error: upErr.message };

  const {
    data: { publicUrl },
  } = supabase.storage.from("branding").getPublicUrl(path);

  const { error } = await supabase
    .from("tenants")
    .update({ logo_url: publicUrl })
    .eq("id", tenant.id);
  if (error) return pgErrorState(error);

  revalidarMarca();
  return { ok: true };
}

export async function quitarLogoTenant(): Promise<FormState> {
  const tenant = await requireAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("tenants")
    .update({ logo_url: null })
    .eq("id", tenant.id);
  if (error) return pgErrorState(error);

  revalidarMarca();
  return { ok: true };
}

export async function actualizarRecordatorios(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const parsed = parseForm(recordatoriosSchema, formData);
  if (!parsed.ok) return parsed.state;

  const { error } = await createAdminClient()
    .from("tenants")
    .update(parsed.data)
    .eq("id", tenant.id);
  if (error) {
    if (faltaMigracion(error)) {
      return { ok: false, error: "Falta aplicar la migración de recordatorios en la base." };
    }
    return pgErrorState(error);
  }

  revalidatePath("/admin/configuracion");
  return { ok: true };
}

/** Manual (disponible/agotado) o por cantidades. Ver lib/domain/existencias. */
export async function actualizarControlExistencias(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const modo = formData.get("control_existencias");
  if (!esModoExistencias(modo)) return { ok: false, error: "Elige una de las dos opciones." };

  const { error } = await createAdminClient()
    .from("tenants")
    .update({ control_existencias: modo })
    .eq("id", tenant.id);
  if (error) {
    if (faltaMigracion(error)) {
      return { ok: false, error: "Falta aplicar la migración de control de existencias en la base." };
    }
    return pgErrorState(error);
  }

  revalidatePath("/admin/configuracion");
  revalidatePath("/admin/productos");
  revalidatePath("/dashboard");
  revalidatePath("/mis-clientes");
  revalidatePath("/despacho");
  revalidatePath("/pedidos/[token]/cliente", "page");
  return { ok: true };
}
