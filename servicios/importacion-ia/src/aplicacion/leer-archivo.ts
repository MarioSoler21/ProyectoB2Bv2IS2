/**
 * CAPA: Caso de uso.
 *
 * Leer un archivo con IA: convertirlo, pedirle las filas al modelo (con un
 * reintento si la respuesta vuelve rota) y armar el CSV. Recibe sus
 * dependencias por parámetro (inyección de dependencias), así se prueba sin
 * Gemini ni archivos reales.
 */

import { z } from "zod";

import { CARGAS, type LecturaModelo, type ResultadoLectura, type TipoImportacion } from "../dominio/contrato.ts";
import { FallaLectura } from "../dominio/errores.ts";
import { armarResultado, respuestaRota } from "../dominio/filas.ts";
import { instruccionesPara } from "../dominio/instrucciones.ts";
import type { ArchivoSubido, ConversorArchivos, ModeloIA } from "./puertos.ts";

export const MAX_BYTES = 10 * 1024 * 1024;
const INTENTOS = 2;

export type Dependencias = { conversor: ConversorArchivos; modelo: ModeloIA };
export type SolicitudLectura = { tipo: TipoImportacion; archivo: ArchivoSubido };

function esquemaDe(tipo: TipoImportacion) {
  const fila = z.object(Object.fromEntries(CARGAS[tipo].columnas.map((c) => [c, z.string()])));
  return z.object({ filas: z.array(fila), avisos: z.array(z.string()) });
}

export async function leerArchivo(
  { conversor, modelo }: Dependencias,
  { tipo, archivo }: SolicitudLectura,
): Promise<ResultadoLectura> {
  if (archivo.bytes.byteLength === 0) throw new FallaLectura("sin_archivo");
  if (archivo.bytes.byteLength > MAX_BYTES) throw new FallaLectura("muy_pesado");

  const contenido = await conversor.convertir(archivo);
  const esquema = esquemaDe(tipo);
  const pedido = {
    instrucciones: instruccionesPara(tipo),
    contenido,
    nombreArchivo: archivo.nombre,
    esquema: z.toJSONSchema(esquema) as Record<string, unknown>,
  };

  let lectura: LecturaModelo | null = null;
  for (let intento = 1; intento <= INTENTOS && !lectura; intento++) {
    const respuesta = await modelo.extraer(pedido);
    if (respuesta.estado === "max_tokens") throw new FallaLectura("demasiadas_filas");
    if (respuesta.estado === "cortada") throw new FallaLectura("respuesta_cortada");

    const parseada = esquema.safeParse(intentarJson(respuesta.json));
    if (parseada.success && !respuestaRota(parseada.data.filas)) {
      lectura = parseada.data;
    } else {
      console.warn(`[importacion-ia] respuesta inválida o rota (intento ${intento})`);
    }
  }
  if (!lectura) throw new FallaLectura("respuesta_invalida");

  return armarResultado(tipo, lectura);
}

function intentarJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}
