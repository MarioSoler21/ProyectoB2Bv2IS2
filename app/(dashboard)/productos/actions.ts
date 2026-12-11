"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { sesionConPermiso } from "@/lib/auth/acceso";
import { getCartera } from "@/lib/data/catalogo";
import { guardarCondicionesDeProducto } from "@/lib/data/condiciones-cliente";
import { createAdminClient } from "@/lib/supabase/admin";

const esquema = z.object({
  productoId: z.number().int().positive(),
  filas: z
    .array(
      z.object({
        clienteId: z.number().int().positive(),
        disponible: z.boolean(),
        precioEspecial: z
          .number()
          .min(0, "Un precio no puede ser negativo.")
          .max(99_999_999, "Precio demasiado alto.")
          .nullable(),
      }),
    )
    .max(5000, "Demasiados clientes."),
});

export type ResultadoClientesProducto = { ok: true } | { ok: false; error: string };

const ERROR_GENERICO = "No pudimos guardar. Intenta de nuevo.";

/**
 * Guarda qué clientes ven un producto y a qué precio. Admin: cualquier cliente
 * activo de la empresa. Vendedor: solo los de su cartera (lo verifica aquí).
 */
export async function guardarClientesDeProducto(payload: unknown): Promise<ResultadoClientesProducto> {
  const sesion = await sesionConPermiso("precios_por_cliente");
  const datos = esquema.safeParse(payload);
  if (!datos.success) return { ok: false, error: datos.error.issues[0]?.message ?? "Datos inválidos." };
  const { productoId, filas } = datos.data;

  const { data: producto, error } = await createAdminClient()
    .from("productos")
    .select("id")
    .eq("tenant_id", sesion.id)
    .eq("id", productoId)
    .maybeSingle();
  if (error) return { ok: false, error: ERROR_GENERICO };
  if (!producto) return { ok: false, error: "El producto no existe." };

  const ids = new Set(filas.map((f) => f.clienteId));
  if (ids.size !== filas.length) return { ok: false, error: "Hay un cliente repetido." };
  const cartera = new Set((await getCartera(sesion)).map((c) => Number(c.id)));
  if ([...ids].some((id) => !cartera.has(id))) {
    return { ok: false, error: "Hay clientes que no son de tu cartera." };
  }

  try {
    await guardarCondicionesDeProducto(sesion.id, productoId, filas);
  } catch {
    return {
      ok: false,
      error: "No pudimos guardar. Si es la primera vez, falta aplicar la migración de condiciones por cliente.",
    };
  }

  revalidatePath(`/productos/${productoId}`);
  revalidatePath("/admin/clientes/[id]/condiciones", "page");
  revalidatePath("/pedidos/[token]/cliente", "page");
  return { ok: true };
}
