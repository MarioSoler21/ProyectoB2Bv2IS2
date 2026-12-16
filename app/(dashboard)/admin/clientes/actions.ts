"use server";

import { revalidatePath } from "next/cache";

import { normalizarRtn } from "@/lib/domain/factura";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, parseId, pgErrorState } from "@/lib/admin-action-utils";
import { parseForm, clienteSchema, type FormState } from "@/lib/validation/admin";

/**
 * La FK clientes.vendedor_id no impide asignar un usuario de otra empresa ni
 * uno que no es vendedor (y el admin usa service_role, que se salta RLS).
 */
async function validarVendedor(tenantId: string, vendedorId: number | null): Promise<FormState | null> {
  if (vendedorId === null) return null;
  const { data, error } = await createAdminClient()
    .from("usuarios")
    .select("id")
    .eq("id", vendedorId)
    .eq("tenant_id", tenantId)
    .eq("rol", "vendedor")
    .eq("activo", true)
    .maybeSingle();
  if (error) return pgErrorState(error);
  if (!data) {
    return { ok: false, fieldErrors: { vendedor_id: ["Elige un vendedor activo de tu empresa."] } };
  }
  return null;
}

/**
 * RTN y razón social para la factura. Va aparte: el formulario solo manda
 * estos campos si la migración de facturación está aplicada.
 */
function leerFiscal(formData: FormData): { rtn: string | null; razon_social: string | null } | FormState | null {
  const rtnTexto = formData.get("rtn");
  if (typeof rtnTexto !== "string") return null;
  const rtn = rtnTexto.trim() ? normalizarRtn(rtnTexto) : null;
  if (rtnTexto.trim() && !rtn) return { ok: false, fieldErrors: { rtn: ["El RTN tiene 14 dígitos."] } };
  const razon = String(formData.get("razon_social") ?? "").trim();
  if (razon.length > 200) return { ok: false, fieldErrors: { razon_social: ["Máximo 200 caracteres."] } };
  return { rtn, razon_social: razon || null };
}

async function guardarFiscal(
  tenantId: string,
  id: number,
  fiscal: { rtn: string | null; razon_social: string | null } | null,
): Promise<FormState | null> {
  if (!fiscal) return null;
  const { error } = await createAdminClient()
    .from("clientes")
    .update(fiscal)
    .eq("id", id)
    .eq("tenant_id", tenantId);
  return error && !faltaMigracion(error) ? pgErrorState(error) : null;
}

export async function crearCliente(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const parsed = parseForm(clienteSchema, formData);
  if (!parsed.ok) return parsed.state;
  const vendedorInvalido = await validarVendedor(tenant.id, parsed.data.vendedor_id);
  if (vendedorInvalido) return vendedorInvalido;
  const fiscal = leerFiscal(formData);
  if (fiscal && "ok" in fiscal) return fiscal;

  const supabase = createAdminClient();
  const { data: creado, error } = await supabase
    .from("clientes")
    .insert({ ...parsed.data, tenant_id: tenant.id })
    .select("id")
    .single();
  if (error) return pgErrorState(error);
  const errorFiscal = await guardarFiscal(tenant.id, Number(creado.id), fiscal);
  if (errorFiscal) return errorFiscal;

  revalidatePath("/admin/clientes");
  revalidatePath("/mis-clientes");
  return { ok: true };
}

export async function actualizarCliente(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const id = parseId(formData);
  if (!id) return { ok: false, error: "ID inválido." };
  const parsed = parseForm(clienteSchema, formData);
  if (!parsed.ok) return parsed.state;
  const vendedorInvalido = await validarVendedor(tenant.id, parsed.data.vendedor_id);
  if (vendedorInvalido) return vendedorInvalido;
  const fiscal = leerFiscal(formData);
  if (fiscal && "ok" in fiscal) return fiscal;

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("clientes")
    .update(parsed.data)
    .eq("id", id)
    .eq("tenant_id", tenant.id);
  if (error) return pgErrorState(error);

  // Va aparte: si la migración de recordatorios no está aplicada, el resto se guarda igual.
  const recordatorios = formData.get("recibir_recordatorios");
  if (recordatorios === "true" || recordatorios === "false") {
    const { error: errorRec } = await supabase
      .from("clientes")
      .update({ recibir_recordatorios: recordatorios === "true" })
      .eq("id", id)
      .eq("tenant_id", tenant.id);
    if (errorRec && !faltaMigracion(errorRec)) return pgErrorState(errorRec);
  }
  const errorFiscal = await guardarFiscal(tenant.id, id, fiscal);
  if (errorFiscal) return errorFiscal;

  revalidatePath("/admin/clientes");
  revalidatePath("/mis-clientes");
  return { ok: true };
}

export async function setActivoCliente(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const id = parseId(formData);
  if (!id) return { ok: false, error: "ID inválido." };
  const activo = formData.get("activo") === "true";

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("clientes")
    .update({ activo })
    .eq("id", id)
    .eq("tenant_id", tenant.id);
  if (error) return pgErrorState(error);

  revalidatePath("/admin/clientes");
  revalidatePath("/mis-clientes");
  return { ok: true };
}

export async function regenerarTokenCliente(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const tenant = await requireAdmin();
  const id = parseId(formData);
  if (!id) return { ok: false, error: "ID inválido." };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("clientes")
    .update({ token_unico: crypto.randomUUID() })
    .eq("id", id)
    .eq("tenant_id", tenant.id);
  if (error) return pgErrorState(error);

  revalidatePath("/admin/clientes");
  return { ok: true };
}
