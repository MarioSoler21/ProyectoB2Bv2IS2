"use server";

import { z } from "zod";

import { requireAdmin } from "@/lib/admin-action-utils";
import { SinPermiso } from "@/lib/auth/acceso";
import { lectorImportacionHttp } from "@/lib/infra/lector-importacion-http";
import type { ResultadoLecturaIA } from "./lector";
import type { TipoImportacion } from "./tipos";

/**
 * CAPA: Interfaz (server action) de la lectura de archivos con IA para las
 * tres cargas: equipo, catálogo y clientes.
 *
 * Acá solo se controla quién puede usarla y que llegue un archivo. La
 * lectura en sí (convertir el archivo, hablar con Gemini, armar el CSV) la
 * hace el microservicio `servicios/importacion-ia`, detrás del puerto
 * LectorArchivosIA. El CSV que vuelve pasa por la misma vista previa y
 * validación que un CSV normal: nada se guarda hasta que la persona revisa y
 * confirma.
 */

export type { ResultadoLecturaIA };

const tipoSchema = z.enum(["usuarios", "productos", "clientes"]);
const MAX_BYTES = 10 * 1024 * 1024;

export async function leerArchivoConIA(tipoRecibido: TipoImportacion, datos: FormData): Promise<ResultadoLecturaIA> {
  try {
    await requireAdmin();

    const tipo = tipoSchema.safeParse(tipoRecibido);
    if (!tipo.success) return { ok: false, error: "Tipo de carga inválido." };

    const archivo = datos.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return { ok: false, error: "Elige un archivo." };
    if (archivo.size > MAX_BYTES) return { ok: false, error: "El archivo pesa más de 10 MB. Divídelo en varios." };

    return await lectorImportacionHttp().leer(tipo.data, archivo);
  } catch (e) {
    if (e instanceof SinPermiso) return { ok: false, error: e.message };
    console.error("[importacion-ia]", e);
    return { ok: false, error: "No pudimos leer el archivo. Intenta de nuevo o usa la plantilla CSV." };
  }
}
