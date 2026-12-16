"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { ErrorFactura, emitirFactura } from "@/lib/aplicacion/emitir-factura";
import { SinPermiso, sesionConPermiso } from "@/lib/auth/acceso";
import { normalizarCai, normalizarCodigo3, normalizarRtn, validarRango } from "@/lib/domain/factura";
import { emisorCaiSupabase, repoFacturacionSupabase } from "@/lib/infra/facturacion-supabase";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { log } from "@/lib/observabilidad/log";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FormState } from "@/lib/validation/admin";

const MIGRACION = "Falta aplicar la migración de facturación en la base de datos.";

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === "" ? null : v));

const hoyHn = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa" }).format(new Date());

async function sesion() {
  return sesionConPermiso("facturar");
}

function fallo(e: unknown, accion: string): FormState {
  if (e instanceof SinPermiso || e instanceof ErrorFactura) return { ok: false, error: e.message };
  log.error(accion, { error: e });
  return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
}

function revalidar() {
  revalidatePath("/facturas", "layout");
}

// --- Datos fiscales de la empresa ------------------------------------------

const datosFiscalesSchema = z.object({
  razon_social: z.string().trim().min(3, "Requerido").max(200),
  rtn: z.string().transform((v, ctx) => {
    const rtn = normalizarRtn(v);
    if (!rtn) ctx.addIssue({ code: "custom", message: "14 dígitos" });
    return rtn ?? "";
  }),
  direccion_fiscal: z.string().trim().min(5, "Requerido").max(300),
  telefono_fiscal: texto(40),
  correo_fiscal: texto(120).refine((v) => v === null || z.email().safeParse(v).success, "Correo inválido"),
  precios_incluyen_isv: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export async function guardarDatosFiscales(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const s = await sesion();
    const parsed = datosFiscalesSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { ok: false, error: "Revisa los campos marcados.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
    }
    const { error } = await createAdminClient().from("tenants").update(parsed.data).eq("id", Number(s.id));
    if (error) return faltaMigracion(error) ? { ok: false, error: MIGRACION } : fallo(error, "facturas.datos_fiscales");
    revalidar();
    return { ok: true };
  } catch (e) {
    return fallo(e, "facturas.datos_fiscales");
  }
}

// --- Rangos CAI --------------------------------------------------------------

const rangoSchema = z.object({
  cai: z.string().transform((v, ctx) => {
    const cai = normalizarCai(v);
    if (!cai) ctx.addIssue({ code: "custom", message: "Formato: XXXXXX-XXXXXX-XXXXXX-XXXXXX-XXXXXX-XX" });
    return cai ?? "";
  }),
  establecimiento: z.string().transform((v, ctx) => {
    const c = normalizarCodigo3(v);
    if (!c) ctx.addIssue({ code: "custom", message: "3 dígitos" });
    return c ?? "";
  }),
  punto_emision: z.string().transform((v, ctx) => {
    const c = normalizarCodigo3(v);
    if (!c) ctx.addIssue({ code: "custom", message: "3 dígitos" });
    return c ?? "";
  }),
  desde: z.coerce.number().int("Entero").min(1, "Desde 1"),
  hasta: z.coerce.number().int("Entero").min(1, "Desde 1"),
  fecha_limite: z.iso.date("Fecha inválida"),
});

export async function crearRango(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const s = await sesion();
    const parsed = rangoSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { ok: false, error: "Revisa los campos marcados.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
    }
    const r = parsed.data;
    const problema = validarRango({ desde: r.desde, hasta: r.hasta, fechaLimite: r.fecha_limite }, hoyHn());
    if (problema) return { ok: false, error: problema };

    const { error } = await createAdminClient()
      .from("rangos_cai")
      .insert({ ...r, siguiente: r.desde, tenant_id: Number(s.id) });
    if (error) return faltaMigracion(error) ? { ok: false, error: MIGRACION } : fallo(error, "facturas.crear_rango");
    revalidar();
    return { ok: true };
  } catch (e) {
    return fallo(e, "facturas.crear_rango");
  }
}

export async function activarRango(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const s = await sesion();
    const id = Number(formData.get("id"));
    if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Rango inválido." };
    const activo = formData.get("activo") === "true";
    const { error } = await createAdminClient()
      .from("rangos_cai")
      .update({ activo })
      .eq("id", id)
      .eq("tenant_id", Number(s.id));
    if (error) return fallo(error, "facturas.activar_rango");
    revalidar();
    return { ok: true };
  } catch (e) {
    return fallo(e, "facturas.activar_rango");
  }
}

// --- Emitir y anular ---------------------------------------------------------

const emitirSchema = z.object({
  pedido_id: z.coerce.number().int().positive(),
  rango_id: z.coerce.number({ error: "Elige un rango" }).int().positive("Elige un rango"),
  cliente_nombre: texto(200),
  cliente_rtn: texto(20),
  constancia_exonerado: texto(60),
  orden_compra_exenta: texto(60),
  registro_sag: texto(60),
});

export async function emitir(_prev: FormState, formData: FormData): Promise<FormState> {
  let id: number;
  try {
    const s = await sesion();
    const parsed = emitirSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { ok: false, error: "Revisa los campos marcados.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
    }
    const d = parsed.data;
    const resultado = await emitirFactura(
      { repo: repoFacturacionSupabase(), emisor: emisorCaiSupabase() },
      {
        tenantId: Number(s.id),
        pedidoId: d.pedido_id,
        rangoId: d.rango_id,
        usuarioId: s.usuarioId,
        clienteNombre: d.cliente_nombre,
        clienteRtn: d.cliente_rtn,
        exoneracion: {
          constancia: d.constancia_exonerado,
          ordenCompra: d.orden_compra_exenta,
          registroSag: d.registro_sag,
        },
      },
    );
    log.info("facturas.emitida", { tenantId: s.id, facturaId: resultado.id, numero: resultado.numeroFiscal });
    id = resultado.id;
  } catch (e) {
    return fallo(e, "facturas.emitir");
  }
  revalidar();
  redirect(`/facturas/${id}?emitida=1`);
}

export async function anularFactura(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const s = await sesion();
    const id = Number(formData.get("id"));
    const motivo = String(formData.get("motivo") ?? "").trim();
    if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Factura inválida." };
    if (motivo.length < 5) return { ok: false, fieldErrors: { motivo: ["Explica el motivo (mínimo 5 caracteres)."] } };
    if (motivo.length > 300) return { ok: false, fieldErrors: { motivo: ["Máximo 300 caracteres."] } };

    const { data, error } = await createAdminClient()
      .from("facturas")
      .update({
        estado: "anulada",
        anulada_por: s.usuarioId,
        anulada_at: new Date().toISOString(),
        motivo_anulacion: motivo,
      })
      .eq("id", id)
      .eq("tenant_id", Number(s.id))
      .neq("estado", "anulada")
      .select("id");
    if (error) return fallo(error, "facturas.anular");
    if (!data?.length) return { ok: false, error: "La factura no existe o ya estaba anulada." };
    log.info("facturas.anulada", { tenantId: s.id, facturaId: id });
    revalidar();
    return { ok: true };
  } catch (e) {
    return fallo(e, "facturas.anular");
  }
}
