/**
 * CAPA: Puerto — lectura de archivos con IA.
 *
 * La app no sabe quién lee el archivo ni con qué modelo: solo que le pasa
 * un archivo y recibe, por cada tipo de carga que encontró adentro
 * (equipo, catálogo, clientes), un CSV con las columnas de la plantilla. Hoy
 * lo implementa el microservicio `servicios/importacion-ia` en modo "auto"
 * (adaptador en lib/infra/lector-importacion-http.ts).
 */

import type { TipoImportacion } from "./tipos";

export type CargaLeida = { tipo: TipoImportacion; csv: string; total: number };

export type ResultadoLecturaIA =
  | {
      ok: true;
      cargas: CargaLeida[];
      avisos: string[];
      /**
       * Fotos de productos sacadas del archivo: id → WEBP en base64. El CSV de
       * productos nombra el id en imagen_url. No llega al navegador: la acción
       * las sube y cambia cada id por su URL.
       */
      imagenes?: Record<string, string>;
    }
  | { ok: false; error: string };

export interface LectorArchivosIA {
  leer(archivo: File): Promise<ResultadoLecturaIA>;
}

export const MENSAJE_NO_CONFIGURADA =
  "La lectura con IA no está configurada en el servidor. Avísale al equipo de Pedidly.";
