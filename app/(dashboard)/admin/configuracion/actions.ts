"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, pgErrorState } from "@/lib/admin-action-utils";
import { getConfigRecordatorios } from "@/lib/data/recordatorios";
import { getTenant } from "@/lib/data/admin";
import { armarMensaje, normalizarTelefono, type DatosRecordatorio } from "@/lib/domain/recordatorio";
import { mensajeroDesdeEntorno } from "@/lib/infra/mensajeria-twilio";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { log } from "@/lib/observabilidad/log";
import { URL_SITIO } from "@/lib/sitio";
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

export type EstadoPrueba = { ok: boolean; error?: string; aviso?: string };

/**
 * Manda el recordatorio de la empresa a un número, para probar el canal
 * (WhatsApp o SMS) sin esperar al cron. No queda en el historial de envíos.
 */
export async function enviarPruebaRecordatorio(
  _prev: EstadoPrueba,
  formData: FormData,
): Promise<EstadoPrueba> {
  const tenant = await requireAdmin();
  const telefono = normalizarTelefono(String(formData.get("telefono") ?? ""));
  if (!telefono) {
    return { ok: false, error: "Escribe un celular válido (8 dígitos, o con + y código de país)." };
  }

  const [row, config] = await Promise.all([getTenant(tenant.id), getConfigRecordatorios(tenant.id)]);
  const mensajero = mensajeroDesdeEntorno();
  const datos: DatosRecordatorio = {
    negocio: "Cliente de prueba",
    empresa: row?.nombre_app?.trim() || row?.nombre_empresa || "Pedidly",
    enlace: URL_SITIO.toString(),
  };
  const texto = armarMensaje(config?.mensaje, datos, mensajero.canal);

  const resultado = await mensajero.enviar(telefono, texto, datos);
  const canal = mensajero.canal === "whatsapp" ? "WhatsApp" : "SMS";
  if (!resultado.ok) {
    log.warn("recordatorios.prueba_fallida", { canal: mensajero.canal });
    return { ok: false, error: `No salió el ${canal}: ${resultado.error}` };
  }
  if (mensajero.simulado) {
    return { ok: true, aviso: `Simulado: falta configurar Twilio, así que no salió ningún ${canal}.` };
  }
  return { ok: true, aviso: `${canal} enviado a ${telefono}.` };
}
