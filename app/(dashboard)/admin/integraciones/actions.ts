"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin, pgErrorState } from "@/lib/admin-action-utils";
import { sincronizarConexion } from "@/lib/aplicacion/sincronizar-erp";
import { PROVEEDORES_ERP, type ProveedorErp } from "@/lib/domain/erp";
import { cifrar, claveDesdeEntorno, contextoTenant, descifrar } from "@/lib/infra/cifrado";
import { abrirConexion, crearConector } from "@/lib/infra/erp";
import { conexionDeEmpresa, repoErpSupabase } from "@/lib/infra/repo-erp-supabase";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { log, medir } from "@/lib/observabilidad/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { ESQUEMAS_ERP } from "@/lib/validation/erp";
import type { FormState } from "@/lib/validation/admin";

const SIN_MIGRACION: FormState = {
  ok: false,
  error: "Falta aplicar la migración de la integración con ERP en la base de datos.",
};

function revalidarCatalogo() {
  for (const ruta of ["/admin/integraciones", "/admin", "/admin/productos", "/bienvenida", "/mis-clientes", "/despacho"]) {
    revalidatePath(ruta);
  }
}

function errorDeCampos(...errores: (z.ZodError | undefined)[]): FormState {
  const fieldErrors: Record<string, string[]> = {};
  for (const e of errores) {
    if (!e) continue;
    for (const [campo, mensajes] of Object.entries(z.flattenError(e).fieldErrors as Record<string, string[]>)) {
      fieldErrors[campo] = mensajes;
    }
  }
  return { ok: false, error: "Revisá los campos marcados.", fieldErrors };
}

/**
 * Conecta (o actualiza) el ERP de la empresa. Antes de guardar prueba la
 * conexión: no se guardan credenciales que no funcionan. Si los campos
 * secretos vienen vacíos y el ERP es el mismo, se conservan los guardados.
 */
export async function guardarConexionErp(_prev: FormState, formData: FormData): Promise<FormState> {
  const sesion = await requireAdmin();
  const tenantId = Number(sesion.id);

  try {
    claveDesdeEntorno();
  } catch {
    return { ok: false, error: "El servidor no tiene configurada la clave de cifrado (ERP_CREDENCIALES_CLAVE)." };
  }

  const proveedor = PROVEEDORES_ERP.find((p) => p === formData.get("proveedor")) as ProveedorErp | undefined;
  if (!proveedor) return { ok: false, error: "Elegí un ERP." };
  const esquemas = ESQUEMAS_ERP[proveedor];
  const datos = Object.fromEntries(formData);

  const config = esquemas.config.safeParse(datos);
  let existente;
  try {
    existente = await conexionDeEmpresa(tenantId);
  } catch (e) {
    return pgErrorState(e);
  }

  const camposSecretos = Object.keys(esquemas.secretos.shape);
  const sinSecretos = camposSecretos.every((k) => !String(datos[k] ?? "").trim());
  let secretos: Record<string, unknown>;
  if (sinSecretos && existente?.proveedor === proveedor) {
    try {
      secretos = JSON.parse(descifrar(existente.credenciales, contextoTenant(tenantId)));
    } catch {
      return { ok: false, error: "No se pudieron leer las credenciales guardadas; volvé a escribirlas." };
    }
    if (!config.success) return errorDeCampos(config.error);
  } else {
    const parsed = esquemas.secretos.safeParse(datos);
    if (!config.success || !parsed.success) return errorDeCampos(config.error, parsed.error);
    secretos = parsed.data;
  }

  try {
    await medir("erp.probar", () => crearConector(proveedor, config.data, secretos).probar(), { empresa: tenantId, proveedor });
  } catch (e) {
    return { ok: false, error: `No se pudo conectar: ${e instanceof Error ? e.message : "error desconocido"}` };
  }

  const { error } = await createAdminClient()
    .from("erp_conexiones")
    .upsert(
      {
        tenant_id: tenantId,
        proveedor,
        // JSON.stringify descarta los opcionales vacíos (undefined).
        config: JSON.parse(JSON.stringify(config.data)),
        credenciales: cifrar(JSON.stringify(secretos), contextoTenant(tenantId)),
        activo: formData.get("activo") !== "false",
        ...(existente?.proveedor === proveedor
          ? {}
          : { ultima_sincronizacion: null, ultimo_estado: null, ultimo_error: null, ultimo_resumen: null }),
      },
      { onConflict: "tenant_id" },
    );
  if (error) return faltaMigracion(error) ? SIN_MIGRACION : pgErrorState(error);

  log.info("erp.conectado", { empresa: tenantId, proveedor });
  revalidatePath("/admin/integraciones");
  return { ok: true };
}

/** Trae ahora el catálogo y las existencias del ERP conectado. */
export async function sincronizarErpAhora(): Promise<FormState> {
  const sesion = await requireAdmin();
  const tenantId = Number(sesion.id);

  let conexion;
  try {
    conexion = await conexionDeEmpresa(tenantId);
  } catch (e) {
    return pgErrorState(e);
  }
  if (!conexion) return { ok: false, error: "Primero conectá un ERP." };

  const r = await medir(
    "erp.sincronizar",
    () => sincronizarConexion(conexion, { repo: repoErpSupabase(), abrir: (c) => abrirConexion(c) }),
    { empresa: tenantId, proveedor: conexion.proveedor, origen: "manual" },
  );
  revalidarCatalogo();
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

/** Borra la conexión y sus credenciales. Los productos ya traídos quedan. */
export async function desconectarErp(): Promise<FormState> {
  const sesion = await requireAdmin();
  const tenantId = Number(sesion.id);
  const { error } = await createAdminClient().from("erp_conexiones").delete().eq("tenant_id", tenantId);
  if (error) return faltaMigracion(error) ? SIN_MIGRACION : pgErrorState(error);
  log.info("erp.desconectado", { empresa: tenantId });
  revalidatePath("/admin/integraciones");
  return { ok: true };
}
