"use server";

import { log } from "@/lib/observabilidad/log";
import { requireAdmin } from "@/lib/admin-action-utils";
import { SinPermiso } from "@/lib/auth/acceso";
import { subirImagenProducto } from "@/lib/infra/imagenes-productos";
import { lectorImportacionHttp } from "@/lib/infra/lector-importacion-http";
import { idsDeFotos, ponerUrlsDeFotos } from "./fotos";
import type { CargaLeida, ResultadoLecturaIA } from "./lector";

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
/** Fotos que se suben a la vez a Storage. */
const SUBIDAS_EN_PARALELO = 6;

/**
 * Sube las fotos que usan los productos y cambia cada id del CSV por su URL.
 * Una foto que no se pudo subir deja al producto sin foto (no frena la carga).
 * Si la persona cancela la importación, las fotos quedan en Storage sin uso.
 */
async function subirFotos(
  tenantId: string,
  cargas: CargaLeida[],
  imagenes: Record<string, string>,
): Promise<{ cargas: CargaLeida[]; fallidas: number }> {
  const productos = cargas.find((c) => c.tipo === "productos");
  if (!productos) return { cargas, fallidas: 0 };

  const pendientes = [...idsDeFotos(productos.csv)].filter((id) => imagenes[id]);
  const urlPorId = new Map<string, string>();
  let fallidas = 0;

  async function trabajar() {
    for (let id = pendientes.shift(); id; id = pendientes.shift()) {
      try {
        const bytes = new Uint8Array(Buffer.from(imagenes[id], "base64"));
        urlPorId.set(id, await subirImagenProducto(tenantId, bytes, "image/webp"));
      } catch (e) {
        fallidas++;
        log.error("importacion_ia.subir_foto", { foto: id, error: e });
      }
    }
  }
  await Promise.all(Array.from({ length: SUBIDAS_EN_PARALELO }, trabajar));

  return {
    cargas: cargas.map((c) => (c === productos ? { ...c, csv: ponerUrlsDeFotos(c.csv, urlPorId) } : c)),
    fallidas,
  };
}

export async function leerArchivoConIA(datos: FormData): Promise<ResultadoLecturaIA> {
  try {
    const sesion = await requireAdmin();

    const archivo = datos.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return { ok: false, error: "Elige un archivo." };
    if (archivo.size > MAX_BYTES) return { ok: false, error: "El archivo pesa más de 10 MB. Divídelo en varios." };

    const lectura = await lectorImportacionHttp().leer(archivo);
    if (!lectura.ok) return lectura;

    const { imagenes = {}, ...resto } = lectura;
    if (Object.keys(imagenes).length === 0) return resto;
    const { cargas, fallidas } = await subirFotos(sesion.id, resto.cargas, imagenes);
    const avisos =
      fallidas > 0
        ? [...resto.avisos, `No pudimos guardar ${fallidas} foto${fallidas === 1 ? "" : "s"}; esos productos quedan sin foto.`]
        : resto.avisos;
    return { ...resto, cargas, avisos };
  } catch (e) {
    if (e instanceof SinPermiso) return { ok: false, error: e.message };
    log.error("importacion_ia.lectura", { error: e });
    return { ok: false, error: "No pudimos leer el archivo. Intenta de nuevo." };
  }
}
