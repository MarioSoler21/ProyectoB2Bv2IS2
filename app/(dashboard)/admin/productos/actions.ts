"use server";

import { log } from "@/lib/observabilidad/log";
import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { esTasaIsv } from "@/lib/domain/factura";
import { problemaImagen, subirImagenProducto } from "@/lib/infra/imagenes-productos";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { requireAdmin, parseId, pgErrorState } from "@/lib/admin-action-utils";
import {
  parseForm,
  productoSchema,
  type FormState,
} from "@/lib/validation/admin";

type CambioImagen = { imagen_url?: string | null } | { error: string };

/**
 * Lo que el formulario pide hacer con la foto: subir una nueva (campo
 * "imagen"), quitarla ("quitar_imagen") o dejarla como está.
 */
async function cambioImagen(tenantId: string, formData: FormData): Promise<CambioImagen> {
  const archivo = formData.get("imagen");
  if (archivo instanceof File && archivo.size > 0) {
    const problema = problemaImagen(archivo.type, archivo.size);
    if (problema) return { error: problema };
    try {
      return { imagen_url: await subirImagenProducto(tenantId, archivo, archivo.type) };
    } catch (e) {
      log.error("productos.subir_foto", { error: e });
      return { error: "No pudimos subir la foto. Intenta de nuevo." };
    }
  }
  if (formData.get("quitar_imagen") === "true") return { imagen_url: null };
  return {};
}

/**
 * ISV del producto (15, 18 o 0 = exento). Va aparte: el formulario solo lo
 * manda si la migración de facturación está aplicada.
 */
async function guardarTasaIsv(tenantId: string, id: number, formData: FormData): Promise<FormState | null> {
  const valor = formData.get("tasa_isv");
  if (typeof valor !== "string") return null;
  const tasa = Number(valor);
  if (!esTasaIsv(tasa)) return { ok: false, fieldErrors: { tasa_isv: ["Elige 15 %, 18 % o exento."] } };
  const { error } = await createAdminClient()
    .from("productos")
    .update({ tasa_isv: tasa })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  return error && !faltaMigracion(error) ? pgErrorState(error) : null;
}

function revalidate() {
  revalidatePath("/admin/productos");
  revalidatePath("/pedidos/[token]/cliente", "page");
  revalidatePath("/mis-clientes");
  revalidatePath("/despacho");
}

export async function crearProducto(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const parsed = parseForm(productoSchema, formData);
  if (!parsed.ok) return parsed.state;

  const imagen = await cambioImagen(tenant.id, formData);
  if ("error" in imagen) return { ok: false, fieldErrors: { imagen: [imagen.error] } };

  const supabase = createAdminClient();
  const { data: creado, error } = await supabase
    .from("productos")
    .insert({ ...parsed.data, ...imagen, tenant_id: tenant.id })
    .select("id")
    .single();
  if (error) return pgErrorState(error);
  const errorIsv = await guardarTasaIsv(tenant.id, Number(creado.id), formData);
  if (errorIsv) return errorIsv;

  revalidate();
  return { ok: true };
}

export async function actualizarProducto(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const id = parseId(formData);
  if (!id) return { ok: false, error: "ID inválido." };
  const parsed = parseForm(productoSchema, formData);
  if (!parsed.ok) return parsed.state;
  const imagen = await cambioImagen(tenant.id, formData);
  if ("error" in imagen) return { ok: false, fieldErrors: { imagen: [imagen.error] } };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("productos")
    .update({ ...parsed.data, ...imagen })
    .eq("id", id)
    .eq("tenant_id", tenant.id);
  if (error) return pgErrorState(error);
  const errorIsv = await guardarTasaIsv(tenant.id, id, formData);
  if (errorIsv) return errorIsv;

  revalidate();
  return { ok: true };
}

export async function setActivoProducto(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const id = parseId(formData);
  if (!id) return { ok: false, error: "ID inválido." };
  const activo = formData.get("activo") === "true";

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("productos")
    .update({ activo })
    .eq("id", id)
    .eq("tenant_id", tenant.id);
  if (error) return pgErrorState(error);

  revalidate();
  return { ok: true };
}

export type ResultadoFoto = { ok: true } | { ok: false; error: string };

/**
 * Foto rápida desde la lista (pensada para el celular): toca la miniatura,
 * toma la foto y queda guardada en ese producto, sin abrir el formulario.
 */
export async function cambiarFotoProducto(formData: FormData): Promise<ResultadoFoto> {
  const tenant = await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Producto inválido." };

  const supabase = createAdminClient();
  const { data: producto, error: errorLeer } = await supabase
    .from("productos")
    .select("id")
    .eq("id", id)
    .eq("tenant_id", tenant.id)
    .maybeSingle();
  if (errorLeer) return { ok: false, error: "No pudimos guardar la foto. Intenta de nuevo." };
  if (!producto) return { ok: false, error: "El producto ya no existe." };

  const imagen = await cambioImagen(tenant.id, formData);
  if ("error" in imagen) return { ok: false, error: imagen.error };
  if (imagen.imagen_url === undefined) return { ok: false, error: "No llegó ninguna foto." };

  const { error } = await supabase
    .from("productos")
    .update({ imagen_url: imagen.imagen_url })
    .eq("id", id)
    .eq("tenant_id", tenant.id);
  if (error) return { ok: false, error: "No pudimos guardar la foto. Intenta de nuevo." };

  revalidate();
  return { ok: true };
}
