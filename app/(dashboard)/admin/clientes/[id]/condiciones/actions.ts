"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin-action-utils";
import { guardarCondiciones } from "@/lib/data/condiciones-cliente";
import { createAdminClient } from "@/lib/supabase/admin";

const condicionesSchema = z.object({
  clienteId: z.number().int().positive(),
  descuentoPct: z
    .number()
    .min(0, "El descuento no puede ser negativo.")
    .max(100, "El descuento máximo es 100 %."),
  filas: z
    .array(
      z.object({
        productoId: z.number().int().positive(),
        disponible: z.boolean(),
        precioEspecial: z
          .number()
          .min(0, "Un precio especial no puede ser negativo.")
          .max(99_999_999, "Precio especial demasiado alto.")
          .nullable(),
      }),
    )
    .max(5000, "Demasiados productos."),
});

export type ResultadoCondiciones = { ok: true } | { ok: false; error: string };

const ERROR_GENERICO = "No pudimos guardar. Intenta de nuevo.";

/** Guarda el descuento general del cliente y sus excepciones por producto. */
export async function guardarCondicionesCliente(payload: unknown): Promise<ResultadoCondiciones> {
  const sesion = await requireAdmin();
  const datos = condicionesSchema.safeParse(payload);
  if (!datos.success) {
    return { ok: false, error: datos.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const { clienteId, descuentoPct, filas } = datos.data;
  const supabase = createAdminClient();

  const { data: cliente, error: errorCliente } = await supabase
    .from("clientes")
    .select("id")
    .eq("id", clienteId)
    .eq("tenant_id", sesion.id)
    .maybeSingle();
  if (errorCliente) return { ok: false, error: ERROR_GENERICO };
  if (!cliente) return { ok: false, error: "El cliente no existe." };

  // Solo se guardan excepciones; tienen que ser productos de esta empresa.
  const excepciones = filas.filter((f) => !f.disponible || f.precioEspecial !== null);
  const ids = [...new Set(excepciones.map((f) => f.productoId))];
  if (ids.length !== excepciones.length) return { ok: false, error: "Hay un producto repetido." };
  if (ids.length > 0) {
    const { data: productos, error } = await supabase
      .from("productos")
      .select("id")
      .eq("tenant_id", sesion.id)
      .in("id", ids);
    if (error) return { ok: false, error: ERROR_GENERICO };
    if (productos.length !== ids.length) return { ok: false, error: "Algún producto ya no existe." };
  }

  try {
    await guardarCondiciones(sesion.id, clienteId, Math.round(descuentoPct * 100) / 100, excepciones);
  } catch {
    return {
      ok: false,
      error: "No pudimos guardar. Si es la primera vez, falta aplicar la migración de condiciones por cliente.",
    };
  }

  revalidatePath(`/admin/clientes/${clienteId}/condiciones`);
  revalidatePath("/admin/clientes");
  revalidatePath("/pedidos/[token]/cliente", "page");
  return { ok: true };
}
