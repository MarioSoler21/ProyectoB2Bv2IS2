/**
 * CAPA: Adaptador — de archivo a texto que el modelo pueda leer.
 *
 * PDF va tal cual (el modelo lo lee nativo); Word pasa a HTML para conservar
 * las tablas; Excel a CSV por hoja; CSV/TXT se decodifica.
 */

import ExcelJS from "exceljs";
import mammoth from "mammoth";

import { FallaLectura } from "../dominio/errores.ts";
import { escribirFilaCsv } from "../dominio/filas.ts";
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

async function excelATexto(bytes: Uint8Array): Promise<string> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(Buffer.from(bytes) as unknown as ArrayBuffer);
  const partes: string[] = [];
  libro.eachSheet((hoja) => {
    const filas: string[] = [];
    hoja.eachRow({ includeEmpty: false }, (fila) => {
      const celdas: string[] = [];
      for (let c = 1; c <= fila.cellCount; c++) celdas.push(fila.getCell(c).text ?? "");
      if (celdas.some((v) => v.trim() !== "")) filas.push(escribirFilaCsv(celdas));
    });
    if (filas.length > 0) partes.push(`### Hoja: ${hoja.name}\n${filas.join("\n")}`);
  });
  return partes.join("\n\n");
}

async function extraerTexto(formato: Exclude<Formato, "pdf">, bytes: Uint8Array): Promise<string> {
  if (formato === "docx") return (await mammoth.convertToHtml({ buffer: Buffer.from(bytes) })).value;
  if (formato === "xlsx") return excelATexto(bytes);
  return decodificarTexto(bytes);
}

export function conversorArchivos(): ConversorArchivos {
  return {
    async convertir({ nombre, bytes }: ArchivoSubido): Promise<ContenidoDocumento> {
      const formato = formatoDe(nombre);
      if (!formato) throw new FallaLectura("formato_no_soportado");
      if (formato === "pdf") return { tipo: "pdf", base64: Buffer.from(bytes).toString("base64") };

      let texto: string;
      try {
        texto = await extraerTexto(formato, bytes);
      } catch (e) {
        console.error("[importacion-ia] lectura del archivo", e);
        throw new FallaLectura("archivo_ilegible");
      }
      if (texto.trim() === "") throw new FallaLectura("sin_texto");
      if (texto.length > MAX_CARACTERES) throw new FallaLectura("muy_largo");
      return { tipo: "texto", texto };
    },
  };
}
