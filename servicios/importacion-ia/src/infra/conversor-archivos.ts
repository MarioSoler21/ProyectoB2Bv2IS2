/**
 * CAPA: Adaptador — de archivo a texto que el modelo pueda leer.
 *
 * PDF va tal cual (el modelo lo lee nativo); Word pasa a HTML para conservar
 * las tablas; Excel a CSV por hoja; CSV/TXT se decodifica. Las fotos de Word
 * y Excel salen aparte y en el texto queda una marca ("IMG:1") en su lugar.
 */

import ExcelJS from "exceljs";
import mammoth from "mammoth";

import { FallaLectura } from "../dominio/errores.ts";
import { escribirFilaCsv } from "../dominio/filas.ts";
import { marcaImagen } from "../dominio/imagenes.ts";
import { separarFotosExcel } from "./fotos-excel.ts";
import type { ArchivoSubido, ContenidoDocumento, ConversorArchivos } from "../aplicacion/puertos.ts";

/** Tope de texto que se manda al modelo (~250k tokens). */
const MAX_CARACTERES = 900_000;

type Formato = "pdf" | "docx" | "xlsx" | "texto";

function formatoDe(nombre: string): Formato | null {
  const ext = nombre.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "pdf";
  if (ext === "docx") return "docx";
  if (ext === "xlsx") return "xlsx";
  if (ext === "csv" || ext === "txt" || ext === "tsv") return "texto";
  return null;
}

function decodificarTexto(bytes: Uint8Array): string {
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(bytes) : utf8;
}

/** Texto para el modelo y las fotos que había en el archivo, por marca ("IMG:1"). */
type Extraido = { texto: string; imagenes: Map<string, Uint8Array> };

/** La fila escrita más cercana (hasta 2 de distancia), por si la foto cae en una fila vacía. */
function filaCercana(fila: number, escritas: readonly number[]): number | null {
  let mejor: number | null = null;
  for (const n of escritas) {
    const d = Math.abs(n - fila);
    if (d <= 2 && (mejor === null || d < Math.abs(mejor - fila))) mejor = n;
  }
  return mejor;
}

async function excelATexto(bytes: Uint8Array): Promise<Extraido> {
  const { sinDibujos, fotos } = await separarFotosExcel(bytes);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(Buffer.from(sinDibujos) as unknown as ArrayBuffer);
  const imagenes = new Map<string, Uint8Array>();
  const partes: string[] = [];

  libro.eachSheet((hoja) => {
    const filas = new Map<number, string[]>();
    hoja.eachRow({ includeEmpty: false }, (fila, numero) => {
      const celdas: string[] = [];
      for (let c = 1; c <= fila.cellCount; c++) celdas.push(fila.getCell(c).text ?? "");
      if (celdas.some((v) => v.trim() !== "")) filas.set(numero, celdas);
    });

    // Cada foto queda como marca al final de la fila donde está.
    const escritas = [...filas.keys()];
    for (const foto of fotos.get(hoja.name) ?? []) {
      const destino = filaCercana(foto.fila, escritas);
      if (destino === null) continue;
      const marca = marcaImagen(imagenes.size + 1);
      imagenes.set(marca, foto.bytes);
      filas.get(destino)!.push(`[${marca}]`);
    }

    if (filas.size > 0) {
      const lineas = [...filas.values()].map((celdas) => escribirFilaCsv(celdas));
      partes.push(`### Hoja: ${hoja.name}\n${lineas.join("\n")}`);
    }
  });
  return { texto: partes.join("\n\n"), imagenes };
}

async function wordATexto(bytes: Uint8Array): Promise<Extraido> {
  const imagenes = new Map<string, Uint8Array>();
  let contador = 0;
  const { value } = await mammoth.convertToHtml(
    { buffer: Buffer.from(bytes) },
    {
      // La foto queda en su lugar del documento como <img src="IMG:n" />.
      convertImage: mammoth.images.imgElement(async (imagen) => {
        // La marca se reserva antes de leer: mammoth puede convertir varias a la vez.
        const marca = marcaImagen(++contador);
        imagenes.set(marca, new Uint8Array(await imagen.readAsBuffer()));
        return { src: marca };
      }),
    },
  );
  return { texto: value, imagenes };
}

async function extraerTexto(formato: Exclude<Formato, "pdf">, bytes: Uint8Array): Promise<Extraido> {
  if (formato === "docx") return wordATexto(bytes);
  if (formato === "xlsx") return excelATexto(bytes);
  return { texto: decodificarTexto(bytes), imagenes: new Map() };
}

export function conversorArchivos(): ConversorArchivos {
  return {
    async convertir({ nombre, bytes }: ArchivoSubido): Promise<ContenidoDocumento> {
      const formato = formatoDe(nombre);
      if (!formato) throw new FallaLectura("formato_no_soportado");
      if (formato === "pdf") return { tipo: "pdf", base64: Buffer.from(bytes).toString("base64") };

      let extraido: Extraido;
      try {
        extraido = await extraerTexto(formato, bytes);
      } catch (e) {
        console.error("[importacion-ia] lectura del archivo", e);
        throw new FallaLectura("archivo_ilegible");
      }
      const { texto, imagenes } = extraido;
      if (texto.trim() === "") throw new FallaLectura("sin_texto");
      if (texto.length > MAX_CARACTERES) throw new FallaLectura("muy_largo");
      return { tipo: "texto", texto, imagenes };
    },
  };
}
