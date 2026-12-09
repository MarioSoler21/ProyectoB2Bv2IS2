/**
 * CAPA: Puerto — lectura de archivos con IA.
 *
 * La app no sabe quién lee el archivo ni con qué modelo: solo que le pasa
 * un archivo y un tipo de carga y recibe un CSV con las columnas de la
 * plantilla. Hoy lo implementa el microservicio `servicios/importacion-ia`
 * (adaptador en lib/infra/lector-importacion-http.ts).
 */

import type { TipoImportacion } from "./tipos";

export type ResultadoLecturaIA =
  | { ok: true; csv: string; avisos: string[]; total: number }
  | { ok: false; error: string };

export interface LectorArchivosIA {
  leer(tipo: TipoImportacion, archivo: File): Promise<ResultadoLecturaIA>;
}

export const MENSAJE_NO_CONFIGURADA =
  "La lectura con IA no está configurada en el servidor. Avísale al equipo de Pedidly.";
