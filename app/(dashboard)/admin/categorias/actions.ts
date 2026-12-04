"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  guardarConFormaPedido,
  parseId,
  pgErrorState,
  requireAdmin,
} from "@/lib/admin-action-utils";
import { parseForm, categoriaSchema, type FormState } from "@/lib/validation/admin";

/** La forma de pedir de una categoría cambia cómo se piden sus productos en todos lados. */
function revalidar() {
  revalidatePath("/admin/categorias");
  revalidatePath("/admin/productos");
  revalidatePath("/mis-clientes");
  revalidatePath("/despacho");
}

export async function crearCategoria(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const parsed = parseForm(categoriaSchema, formData);
  if (!parsed.ok) return parsed.state;

  const supabase = createAdminClient();
  const fallo = await guardarConFormaPedido({ ...parsed.data, tenant_id: tenant.id }, (fila) =>
    supabase.from("categorias_producto").insert(fila),
  );
  revalidar();
  return fallo ?? { ok: true };
}

export async function actualizarCategoria(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const id = parseId(formData);
  if (!id) return { ok: false, error: "ID inválido." };
  const parsed = parseForm(categoriaSchema, formData);
  if (!parsed.ok) return parsed.state;

  const supabase = createAdminClient();
  const fallo = await guardarConFormaPedido(parsed.data, (fila) =>
    supabase.from("categorias_producto").update(fila).eq("id", id).eq("tenant_id", tenant.id),
  );
  revalidar();
  return fallo ?? { ok: true };
}

export async function eliminarCategoria(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const id = parseId(formData);
  if (!id) return { ok: false, error: "ID inválido." };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("categorias_producto")
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenant.id);
  if (error) return pgErrorState(error);

  revalidatePath("/admin/categorias");
  revalidatePath("/admin/productos");
  return { ok: true };
}
