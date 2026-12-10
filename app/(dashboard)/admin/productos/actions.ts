"use server";

import { log } from "@/lib/observabilidad/log";
import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { problemaImagen, subirImagenProducto } from "@/lib/infra/imagenes-productos";
import { requireAdmin, parseId, pgErrorState } from "@/lib/admin-action-utils";
import {
  movimientoStockSchema,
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
  const { error } = await supabase
    .from("productos")
    .insert({ ...parsed.data, ...imagen, tenant_id: tenant.id });
  if (error) return pgErrorState(error);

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

/**
 * Entrada de mercadería o ajuste por conteo. La función de la base bloquea el
 * producto, guarda el movimiento y actualiza el stock en una transacción.
 */
export async function registrarMovimientoStock(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const parsed = parseForm(movimientoStockSchema, formData);
  if (!parsed.ok) return parsed.state;
  const { producto_id, tipo, cantidad, motivo } = parsed.data;
  if (tipo === "entrada" && cantidad <= 0) {
    return { ok: false, fieldErrors: { cantidad: ["Una entrada tiene que ser mayor a cero."] } };
  }

  const { error } = await createAdminClient().rpc("registrar_movimiento_stock", {
    p_tenant_id: Number(tenant.id),
    p_producto_id: producto_id,
    p_tipo: tipo,
    p_cantidad: cantidad,
    p_motivo: motivo ?? (tipo === "entrada" ? "Entrada de mercadería" : "Ajuste por conteo"),
    p_usuario_id: tenant.usuarioId,
  });
  if (error) return pgErrorState(error);

  revalidatePath("/admin/productos");
  revalidatePath("/dashboard");
  return { ok: true };
}
