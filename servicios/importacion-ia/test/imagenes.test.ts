/**
 * Fotos de productos: qué foto señala el modelo y cómo se resuelve, con
 * dobles en memoria (sin sharp, sin PDF real, sin Gemini).
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { leerArchivoAuto } from "../src/aplicacion/leer-archivo.ts";
import type { ConversorArchivos, ProcesadorImagenes, RespuestaModelo } from "../src/aplicacion/puertos.ts";
import { leerReferencia } from "../src/dominio/imagenes.ts";

test("leerReferencia: marcas de Excel/Word", () => {
  assert.deepEqual(leerReferencia("IMG:3"), { tipo: "incrustada", marca: "IMG:3" });
  assert.deepEqual(leerReferencia(" [img:12] "), { tipo: "incrustada", marca: "IMG:12" });
});

test("leerReferencia: recuadro de una página del PDF", () => {
  assert.deepEqual(leerReferencia("p2:120,40,380,300"), {
    tipo: "pagina",
    pagina: 2,
    caja: { ymin: 120, xmin: 40, ymax: 380, xmax: 300 },
  });
});

test("leerReferencia: descarta lo que no sirve", () => {
  for (const valor of ["", "foto.png", "p0:1,1,500,500", "p1:500,10,400,300", "p1:0,0,5,5", "p1:0,0,1200,300"]) {
    assert.equal(leerReferencia(valor), null, valor);
  }
});

const fila = (sku: string, imagen_url: string) => ({
  sku,
  nombre: `Producto ${sku}`,
  categoria: "",
  unidad_medida: "unidad",
  precio: "10",
  costo: "",
  stock: "",
  stock_minimo: "",
  imagen_url,
});

const respuesta = (productos: ReturnType<typeof fila>[]): RespuestaModelo => ({
  estado: "completa",
  json: JSON.stringify({ productos, clientes: [], usuarios: [], avisos: [] }),
});

/** Procesador falso: devuelve bytes que dicen de dónde salió la foto. */
function procesadorFalso(): ProcesadorImagenes & { llamadas: number } {
  const falso = {
    llamadas: 0,
    async normalizar(bytes: Uint8Array) {
      falso.llamadas++;
      return bytes.length > 0 ? new TextEncoder().encode(`webp:${new TextDecoder().decode(bytes)}`) : null;
    },
    async recortarPagina(_pdf: Uint8Array, pagina: number) {
      falso.llamadas++;
      return new TextEncoder().encode(`recorte:p${pagina}`);
    },
  };
  return falso;
}

const decodificar = (b64: string) => Buffer.from(b64, "base64").toString();
const ultimaColumna = (csv: string) => csv.split("\r\n").slice(1).map((l) => l.split(",").at(-1));

test("Excel/Word: cada producto recibe el id de su foto; la foto repetida se procesa una vez", async () => {
  const conversor: ConversorArchivos = {
    convertir: async () => ({
      tipo: "texto",
      texto: "tabla con [IMG:1] y [IMG:2]",
      imagenes: new Map([
        ["IMG:1", new TextEncoder().encode("arroz")],
        ["IMG:2", new TextEncoder().encode("")],
      ]),
    }),
  };
  const imagenes = procesadorFalso();
  const r = await leerArchivoAuto(
    {
      conversor,
      imagenes,
      modelo: {
        extraer: async () =>
          respuesta([fila("A", "IMG:1"), fila("B", "IMG:1"), fila("C", "IMG:2"), fila("D", "IMG:9"), fila("E", "")]),
      },
    },
    { nombre: "catalogo.xlsx", bytes: new Uint8Array([1]) },
  );

  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(imagenes.llamadas, 2);
  assert.deepEqual(Object.keys(r.imagenes), ["img-1"]);
  assert.equal(decodificar(r.imagenes["img-1"]), "webp:arroz");
  assert.deepEqual(ultimaColumna(r.cargas[0].csv), ["img-1", "img-1", "", "", ""]);
  assert.ok(r.avisos.some((a) => a.includes("2 productos")));
});

test("PDF: el recuadro se recorta de la página; un enlace https queda tal cual", async () => {
  const r = await leerArchivoAuto(
    {
      conversor: { convertir: async () => ({ tipo: "pdf", base64: "" }) },
      imagenes: procesadorFalso(),
      modelo: {
        extraer: async () =>
          respuesta([fila("A", "p3:100,100,400,400"), fila("B", "https://ejemplo.com/b.webp"), fila("C", "IMG:1")]),
      },
    },
    { nombre: "catalogo.pdf", bytes: new Uint8Array([1]) },
  );

  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(decodificar(r.imagenes["img-1"]), "recorte:p3");
  assert.deepEqual(ultimaColumna(r.cargas[0].csv), ["img-1", "https://ejemplo.com/b.webp", ""]);
});

test("sin procesador de fotos, los productos llegan sin foto", async () => {
  const r = await leerArchivoAuto(
    {
      conversor: { convertir: async () => ({ tipo: "pdf", base64: "" }) },
      modelo: { extraer: async () => respuesta([fila("A", "p1:100,100,400,400")]) },
    },
    { nombre: "catalogo.pdf", bytes: new Uint8Array([1]) },
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.imagenes, {});
  assert.deepEqual(ultimaColumna(r.cargas[0].csv), [""]);
});
