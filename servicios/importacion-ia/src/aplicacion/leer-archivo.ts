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
  type ImagenesLeidas,
  type ResultadoLectura,
  type ResultadoLecturaAuto,
  type TipoImportacion,
} from "../dominio/contrato.ts";
import { FallaLectura } from "../dominio/errores.ts";
import { armarResultado, armarResultadoAuto, respuestaRota } from "../dominio/filas.ts";
import { claveReferencia, leerReferencia, MAX_IMAGENES, type ReferenciaImagen } from "../dominio/imagenes.ts";
import { instruccionesAuto, instruccionesPara } from "../dominio/instrucciones.ts";
import type {
  ArchivoSubido,
  ContenidoDocumento,
  ConversorArchivos,
  ModeloIA,
  ProcesadorImagenes,
} from "./puertos.ts";

export const MAX_BYTES = 10 * 1024 * 1024;
const INTENTOS = 2;

export type Dependencias = {
  conversor: ConversorArchivos;
  modelo: ModeloIA;
  /** Sin procesador, los productos llegan sin foto (por ejemplo en los tests). */
  imagenes?: ProcesadorImagenes;
};

/** Fotos que se procesan a la vez: cuida la memoria (Render gratis tiene 512 MB). */
const FOTOS_EN_PARALELO = 4;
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
): Promise<{ lectura: T; contenido: ContenidoDocumento }> {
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
    if (parseada.success && !respuestaRota(filasDe(parseada.data))) return { lectura: parseada.data, contenido };
    console.warn(`[importacion-ia] respuesta inválida o rota (intento ${intento})`);
  }
  throw new FallaLectura("respuesta_invalida");
}

export async function leerArchivo(dependencias: Dependencias, { tipo, archivo }: SolicitudLectura): Promise<ResultadoLectura> {
  const { lectura, contenido } = await extraer(
    dependencias,
    archivo,
    instruccionesPara(tipo),
    esquemaDe(tipo),
    (l) => l.filas,
  );
  const fotos =
    tipo === "productos"
      ? await resolverImagenes(dependencias.imagenes, archivo, contenido, lectura.filas)
      : SIN_FOTOS;
  const resultado = armarResultado(tipo, lectura);
  return resultado.ok
    ? { ...resultado, imagenes: fotos.imagenes, avisos: [...resultado.avisos, ...fotos.avisos] }
    : resultado;
}

export async function leerArchivoAuto(dependencias: Dependencias, archivo: ArchivoSubido): Promise<ResultadoLecturaAuto> {
  const { lectura, contenido } = await extraer(dependencias, archivo, instruccionesAuto(), esquemaAuto, (l) =>
    TIPOS_IMPORTACION.flatMap((t) => l[t]),
  );
  const fotos = await resolverImagenes(dependencias.imagenes, archivo, contenido, lectura.productos);
  const resultado = armarResultadoAuto(lectura);
  return resultado.ok
    ? { ...resultado, imagenes: fotos.imagenes, avisos: [...resultado.avisos, ...fotos.avisos] }
    : resultado;
}

const SIN_FOTOS = { imagenes: {}, avisos: [] } as const;

/**
 * Cambia lo que el modelo escribió en imagen_url de cada producto (una marca
 * o un recuadro del PDF) por el id de la foto ya procesada ("img-1"), o lo
 * deja vacío si no hay foto que sirva. Un enlace https se deja tal cual. La
 * misma foto usada por varios productos se procesa una sola vez.
 */
async function resolverImagenes(
  procesador: ProcesadorImagenes | undefined,
  archivo: ArchivoSubido,
  contenido: ContenidoDocumento,
  filas: Fila[],
): Promise<{ imagenes: ImagenesLeidas; avisos: string[] }> {
  const incrustadas = contenido.tipo === "texto" ? contenido.imagenes : undefined;
  const pendientes = new Map<string, ReferenciaImagen>();
  let sinLugar = 0;

  for (const fila of filas) {
    const valor = (fila.imagen_url ?? "").trim();
    if (/^https:\/\/\S+$/i.test(valor)) continue;
    const ref = procesador ? leerReferencia(valor) : null;
    const existe =
      ref !== null && (ref.tipo === "incrustada" ? incrustadas?.has(ref.marca) === true : contenido.tipo === "pdf");
    if (!ref || !existe) {
      fila.imagen_url = "";
      continue;
    }
    const clave = claveReferencia(ref);
    if (!pendientes.has(clave) && pendientes.size >= MAX_IMAGENES) {
      sinLugar++;
      fila.imagen_url = "";
      continue;
    }
    pendientes.set(clave, ref);
    fila.imagen_url = clave;
  }
  if (!procesador || pendientes.size === 0) return { imagenes: {}, avisos: [] };

  const idPorClave = new Map<string, string>();
  const imagenes: ImagenesLeidas = {};
  const cola = [...pendientes];
  async function trabajar() {
    for (let siguiente = cola.shift(); siguiente; siguiente = cola.shift()) {
      const [clave, ref] = siguiente;
      try {
        const webp =
          ref.tipo === "incrustada"
            ? await procesador!.normalizar(incrustadas!.get(ref.marca)!)
            : await procesador!.recortarPagina(archivo.bytes, ref.pagina, ref.caja);
        if (!webp) continue;
        const id = `img-${idPorClave.size + 1}`;
        idPorClave.set(clave, id);
        imagenes[id] = Buffer.from(webp).toString("base64");
      } catch (e) {
        console.warn("[importacion-ia] foto descartada", clave, e);
      }
    }
  }
  await Promise.all(Array.from({ length: FOTOS_EN_PARALELO }, trabajar));

  let conFoto = 0;
  for (const fila of filas) {
    if (!fila.imagen_url || /^https:/i.test(fila.imagen_url)) continue;
    fila.imagen_url = idPorClave.get(fila.imagen_url) ?? "";
    if (fila.imagen_url) conFoto++;
  }

  const avisos: string[] = [];
  if (conFoto > 0) {
    avisos.push(`Sacamos la foto de ${conFoto} producto${conFoto === 1 ? "" : "s"} del archivo. Revísalas en la vista previa.`);
  }
  if (sinLugar > 0) {
    avisos.push(`Había más de ${MAX_IMAGENES} fotos: ${sinLugar} productos quedaron sin foto. Súbelas desde Productos.`);
  }
  return { imagenes, avisos };
}

function intentarJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}
