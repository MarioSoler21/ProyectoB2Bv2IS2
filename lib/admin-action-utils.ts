import { sesionConPermiso } from "@/lib/auth/acceso";
import { faltaEnLaBase } from "@/lib/data/sin-migrar";
import type { FormState } from "@/lib/validation/admin";

/** Módulo de helpers para las server actions de /admin (no es "use server"). */

/**
 * Sesión de un usuario con permiso de administrar. Lanza si no hay sesión o
 * si el rol no alcanza: la UI no ofrece estas acciones a otros roles, así que
 * llegar acá sin permiso es un pedido armado a mano.
 */
export async function requireAdmin() {
  return sesionConPermiso("administrar");
}

export function parseId(formData: FormData): number | null {
  const id = Number(formData.get("id"));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function pgErrorState(err: unknown): FormState {
  const e = err as { code?: string; message?: string };
  if (e?.code === "23505") {
    return {
      ok: false,
      error: "Ya existe un registro con ese valor único (ej. SKU repetido).",
    };
  }
  if (e?.code === "23503") {
    return {
      ok: false,
      error: "No se puede eliminar porque otros datos lo usan.",
    };
  }
  return { ok: false, error: e?.message ?? "Ocurrió un error inesperado." };
}

type ResultadoBase = { error: { code?: string; message?: string } | null };

/**
 * Inserta o actualiza una fila que trae forma_pedido. Si la base todavía no
 * tiene esa columna (falta la migración 20261204100001), guarda el resto y
 * avisa solo si se había elegido una forma. Devuelve null si salió bien.
 */
export async function guardarConFormaPedido<T extends { forma_pedido?: unknown }>(
  datos: T,
  guardar: (fila: Partial<T>) => PromiseLike<ResultadoBase>,
): Promise<FormState | null> {
  const { error } = await guardar(datos);
  if (!error) return null;
  if (!faltaEnLaBase(error) || datos.forma_pedido === undefined) return pgErrorState(error);

  const { forma_pedido, ...resto } = datos;
  const reintento = await guardar(resto as Partial<T>);
  if (reintento.error) return pgErrorState(reintento.error);
  return forma_pedido === null
    ? null
    : {
        ok: false,
        error:
          "Se guardó todo menos la forma de pedir: falta aplicar la migración 20261204100001_forma_pedido.sql en Supabase.",
      };
}
