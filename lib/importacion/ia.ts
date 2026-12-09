"use server";

import { requireAdmin } from "@/lib/admin-action-utils";
import { SinPermiso } from "@/lib/auth/acceso";
import { lectorImportacionHttp } from "@/lib/infra/lector-importacion-http";
import type { ResultadoLecturaIA } from "./lector";

/**
 * CAPA: Interfaz (server action) de la lectura de archivos con IA.
 *
 * La persona no dice qué sube: el microservicio `servicios/importacion-ia`
 * decide si cada parte del archivo es equipo, catálogo o clientes y devuelve
 * un CSV por tipo. Acá solo se controla quién puede usarla y que llegue un
 * archivo. Los CSV pasan por la misma vista previa y validación que una
 * plantilla: nada se guarda hasta que la persona revisa y confirma.
 */

export type { ResultadoLecturaIA };

const MAX_BYTES = 10 * 1024 * 1024;

export async function leerArchivoConIA(datos: FormData): Promise<ResultadoLecturaIA> {
  try {
    await requireAdmin();

    const archivo = datos.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return { ok: false, error: "Elige un archivo." };
    if (archivo.size > MAX_BYTES) return { ok: false, error: "El archivo pesa más de 10 MB. Divídelo en varios." };

    return await lectorImportacionHttp().leer(archivo);
  } catch (e) {
    if (e instanceof SinPermiso) return { ok: false, error: e.message };
    console.error("[importacion-ia]", e);
    return { ok: false, error: "No pudimos leer el archivo. Intenta de nuevo." };
  }
}
