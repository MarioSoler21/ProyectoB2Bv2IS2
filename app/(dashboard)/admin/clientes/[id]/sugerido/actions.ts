"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin-action-utils";
import { guardarPlantillaDia } from "@/lib/data/sugerencias";
import { CANTIDAD_MAXIMA } from "@/lib/domain/pedido";
import { createAdminClient } from "@/lib/supabase/admin";

const plantillaSchema = z.object({
  clienteId: z.number().int().positive(),
  dia: z.number().int().min(0).max(6),
  lineas: z
    .array(
      z.object({
        productoId: z.number().int().positive(),
        cantidad: z
          .number()
          .positive("La cantidad tiene que ser mayor a 0.")
          .max(CANTIDAD_MAXIMA, `La cantidad máxima es ${CANTIDAD_MAXIMA}.`),
      }),
    )
    .max(300, "Demasiados productos para un día."),
});

export type ResultadoPlantilla = { ok: true } | { ok: false; error: string };

const ERROR_GENERICO = "No pudimos guardar. Intenta de nuevo.";

/**
 * Guarda la plantilla manual de un día de la semana para un cliente. Con
 * `lineas` vacío el día vuelve a la sugerencia automática.
 */
export async function guardarSugeridoDia(payload: unknown): Promise<ResultadoPlantilla> {
  const sesion = await requireAdmin();
  const datos = plantillaSchema.safeParse(payload);
  if (!datos.success) {
    return { ok: false, error: datos.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const { clienteId, dia, lineas } = datos.data;
  const supabase = createAdminClient();

  const { data: cliente, error: errorCliente } = await supabase
    .from("clientes")
    .select("id")
    .eq("id", clienteId)
    .eq("tenant_id", sesion.id)
    .maybeSingle();
  if (errorCliente) return { ok: false, error: ERROR_GENERICO };
  if (!cliente) return { ok: false, error: "El cliente no existe." };

  const ids = [...new Set(lineas.map((l) => l.productoId))];
  if (ids.length !== lineas.length) return { ok: false, error: "Hay un producto repetido." };
  if (ids.length > 0) {
    const { data: productos, error } = await supabase
      .from("productos")
      .select("id")
      .eq("tenant_id", sesion.id)
      .eq("activo", true)
      .in("id", ids);
    if (error) return { ok: false, error: ERROR_GENERICO };
    if (productos.length !== ids.length) {
      return { ok: false, error: "Algún producto ya no está en el catálogo." };
    }
  }

  try {
    await guardarPlantillaDia(sesion.id, clienteId, dia, lineas);
  } catch {
    return { ok: false, error: ERROR_GENERICO };
  }

  revalidatePath(`/admin/clientes/${clienteId}/sugerido`);
  revalidatePath("/pedidos/[token]/cliente", "page");
  return { ok: true };
}
