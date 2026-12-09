/**
 * CAPA: Caso de uso.
 *
 * Leer un archivo con IA: convertirlo, pedirle las filas al modelo (con un
 * reintento si la respuesta vuelve rota) y armar el CSV. Recibe sus
 * dependencias por parámetro (inyección de dependencias), así se prueba sin
 * Gemini ni archivos reales.
 *
 * Dos modos: con tipo (la persona dijo qué sube) o "auto" (el modelo decide
 * si cada parte del archivo es catálogo, clientes o equipo).
 */

import { z } from "zod";

import {
  CARGAS,
  TIPOS_IMPORTACION,
  type Fila,
  type ResultadoLectura,
  type ResultadoLecturaAuto,
  type TipoImportacion,
} from "../dominio/contrato.ts";
import { FallaLectura } from "../dominio/errores.ts";
import { armarResultado, armarResultadoAuto, respuestaRota } from "../dominio/filas.ts";
import { instruccionesAuto, instruccionesPara } from "../dominio/instrucciones.ts";
import type { ArchivoSubido, ConversorArchivos, ModeloIA } from "./puertos.ts";

export const MAX_BYTES = 10 * 1024 * 1024;
const INTENTOS = 2;

export type Dependencias = { conversor: ConversorArchivos; modelo: ModeloIA };
export type SolicitudLectura = { tipo: TipoImportacion; archivo: ArchivoSubido };

function esquemaFila(tipo: TipoImportacion) {
  return z.object(Object.fromEntries(CARGAS[tipo].columnas.map((c) => [c, z.string()])));
}

function esquemaDe(tipo: TipoImportacion) {
  return z.object({ filas: z.array(esquemaFila(tipo)), avisos: z.array(z.string()) });
}

const esquemaAuto = z.object({
  productos: z.array(esquemaFila("productos")),
  clientes: z.array(esquemaFila("clientes")),
  usuarios: z.array(esquemaFila("usuarios")),
  avisos: z.array(z.string()),
});

/**
 * Convierte el archivo, le pide al modelo un JSON con el esquema dado y lo
 * valida. Reintenta una vez si vuelve inválido o con texto roto.
 */
async function extraer<T>(
  { conversor, modelo }: Dependencias,
  archivo: ArchivoSubido,
  instrucciones: string,
  esquema: z.ZodType<T>,
  filasDe: (lectura: T) => readonly Fila[],
): Promise<T> {
  if (archivo.bytes.byteLength === 0) throw new FallaLectura("sin_archivo");
  if (archivo.bytes.byteLength > MAX_BYTES) throw new FallaLectura("muy_pesado");

  const contenido = await conversor.convertir(archivo);
  const pedido = {
    instrucciones,
    contenido,
    nombreArchivo: archivo.nombre,
    esquema: z.toJSONSchema(esquema) as Record<string, unknown>,
  };

  for (let intento = 1; intento <= INTENTOS; intento++) {
    const respuesta = await modelo.extraer(pedido);
    if (respuesta.estado === "max_tokens") throw new FallaLectura("demasiadas_filas");
    if (respuesta.estado === "cortada") throw new FallaLectura("respuesta_cortada");

    const parseada = esquema.safeParse(intentarJson(respuesta.json));
    if (parseada.success && !respuestaRota(filasDe(parseada.data))) return parseada.data;
    console.warn(`[importacion-ia] respuesta inválida o rota (intento ${intento})`);
  }
  throw new FallaLectura("respuesta_invalida");
}

export async function leerArchivo(dependencias: Dependencias, { tipo, archivo }: SolicitudLectura): Promise<ResultadoLectura> {
  const lectura = await extraer(dependencias, archivo, instruccionesPara(tipo), esquemaDe(tipo), (l) => l.filas);
  return armarResultado(tipo, lectura);
}

export async function leerArchivoAuto(dependencias: Dependencias, archivo: ArchivoSubido): Promise<ResultadoLecturaAuto> {
  const lectura = await extraer(dependencias, archivo, instruccionesAuto(), esquemaAuto, (l) =>
    TIPOS_IMPORTACION.flatMap((t) => l[t]),
  );
  return armarResultadoAuto(lectura);
}

function intentarJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}
