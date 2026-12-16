"use server";

/**
 * CAPA: Interfaz (server actions) de cuentas por cobrar.
 *
 * Quién puede: registrar abonos, admin y vendedor (solo su cartera); anular
 * abonos y cambiar la condición de un pedido, solo el admin. Las reglas del
 * saldo viven en lib/domain/cuentas.ts.
 */

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { SinPermiso, sesionConPermiso } from "@/lib/auth/acceso";
import { puede } from "@/lib/auth/permisos";
import { cuentaDeCliente } from "@/lib/data/cuentas";
import { CONDICIONES_PAGO, METODOS_ABONO, resumenCuenta, validarAbono } from "@/lib/domain/cuentas";
import { log } from "@/lib/observabilidad/log";
import { hoyISO } from "@/lib/portal/fechas";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FormState } from "@/lib/validation/admin";

const abonoSchema = z.object({
  clienteId: z.coerce.number().int().positive(),
  monto: z.coerce.number({ message: "Escribe el monto" }),
  metodo: z.enum(METODOS_ABONO, { message: "Elige cómo pagó" }),
  fecha: z.iso.date({ message: "Fecha inválida" }),
  referencia: z.string().trim().max(80, "Máximo 80 caracteres").optional().transform((v) => v || null),
  notas: z.string().trim().max(300, "Máximo 300 caracteres").optional().transform((v) => v || null),
});

function errorDe(e: unknown): FormState {
  if (e instanceof SinPermiso) return { ok: false, error: e.message };
  log.error("cuentas.accion_fallo", { error: e instanceof Error ? e.message : String(e) });
  return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
}

function revalidar(clienteId: number) {
  revalidatePath("/cuentas");
  revalidatePath(`/cuentas/${clienteId}`);
  revalidatePath("/mis-clientes");
}

export async function registrarAbono(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const sesion = await sesionConPermiso("cuentas_por_cobrar");
    const parsed = abonoSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      const campos = z.flattenError(parsed.error).fieldErrors;
      return { ok: false, error: "Revisa los datos del abono.", fieldErrors: campos as Record<string, string[]> };
    }
    const datos = parsed.data;
    if (datos.fecha > hoyISO()) return { ok: false, fieldErrors: { fecha: ["No puede ser una fecha futura"] } };

    const cuenta = await cuentaDeCliente(sesion, datos.clienteId);
    if (cuenta === null) return { ok: false, error: "Falta aplicar la migración de crédito en la base." };
    if (!cuenta) return { ok: false, error: "Ese cliente no está en tu cartera." };

    const { saldo } = resumenCuenta(cuenta.cargos, cuenta.abonos.filter((a) => !a.anulado));
    const error = validarAbono(datos.monto, saldo);
    if (error) return { ok: false, fieldErrors: { monto: [error] } };

    const { error: errorDb } = await createAdminClient().from("abonos_cliente").insert({
      tenant_id: sesion.id,
      cliente_id: datos.clienteId,
      monto: datos.monto,
      metodo: datos.metodo,
      fecha: datos.fecha,
      referencia: datos.referencia,
      notas: datos.notas,
      registrado_por: sesion.usuarioId,
    });
    if (errorDb) throw errorDb;

    log.info("cuentas.abono", { empresa: sesion.id, cliente: datos.clienteId, metodo: datos.metodo });
    revalidar(datos.clienteId);
    return { ok: true };
  } catch (e) {
    return errorDe(e);
  }
}

export async function anularAbono(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const sesion = await sesionConPermiso("cuentas_por_cobrar");
    if (!puede(sesion.rol, "administrar")) throw new SinPermiso("Solo un administrador puede anular abonos.");
    const id = Number(formData.get("id"));
    const clienteId = Number(formData.get("clienteId"));
    if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Abono inválido." };

    const { data, error } = await createAdminClient()
      .from("abonos_cliente")
      .update({ anulado: true, anulado_por: sesion.usuarioId, anulado_at: new Date().toISOString() })
      .eq("id", id)
      .eq("tenant_id", sesion.id)
      .eq("anulado", false)
      .select("id");
    if (error) throw error;
    if (!data?.length) return { ok: false, error: "Ese abono ya estaba anulado." };

    revalidar(clienteId);
    return { ok: true };
  } catch (e) {
    return errorDe(e);
  }
}

export async function cambiarCondicionPedido(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const sesion = await sesionConPermiso("cuentas_por_cobrar");
    if (!puede(sesion.rol, "administrar")) {
      throw new SinPermiso("Solo un administrador puede cambiar la condición de un pedido.");
    }
    const pedidoId = Number(formData.get("pedidoId"));
    const clienteId = Number(formData.get("clienteId"));
    const condicion = formData.get("condicion");
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) return { ok: false, error: "Pedido inválido." };
    if (!(CONDICIONES_PAGO as readonly unknown[]).includes(condicion)) return { ok: false, error: "Condición inválida." };

    const { error } = await createAdminClient()
      .from("pedidos")
      .update({ condicion_pago: condicion })
      .eq("id", pedidoId)
      .eq("tenant_id", sesion.id)
      .eq("cliente_id", clienteId);
    if (error) throw error;

    revalidar(clienteId);
    return { ok: true };
  } catch (e) {
    return errorDe(e);
  }
}
