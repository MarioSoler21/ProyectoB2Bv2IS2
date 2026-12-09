/**
 * Carga de varios archivos a la vez: detección del tipo de un CSV por sus
 * encabezados y combinación de lecturas en una tabla por tipo.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { combinarLecturas, filasParaGuardar } from "../lib/importacion/lote";
import { detectarTipoCsv } from "../lib/importacion/tipos";

test("detectarTipoCsv: reconoce cada plantilla por sus encabezados", () => {
  assert.equal(detectarTipoCsv("Código;Descripción;PVP\nA1;Arroz;10"), "productos");
  assert.equal(detectarTipoCsv("cliente,telefono,ruta\nLa Esperanza,9999,Centro"), "clientes");
  // "nombre" también es alias de clientes, pero rol y correo inclinan a equipo.
  assert.equal(detectarTipoCsv("nombre,correo,rol\nAna,ana@x.com,vendedor"), "usuarios");
});

test("detectarTipoCsv: encabezados desconocidos → null (lo lee la IA)", () => {
  assert.equal(detectarTipoCsv("col1,col2\na,b"), null);
  assert.equal(detectarTipoCsv(""), null);
});

test("combina varios archivos del mismo tipo; si una fila se repite queda la del último", () => {
  const lote = combinarLecturas([
    { archivo: "lista-vieja.csv", tipo: "productos", texto: "sku,nombre,precio\nA1,Arroz,10\nB2,Frijol,20" },
    { archivo: "lista-nueva.pdf", tipo: "productos", texto: "sku,nombre,precio\na1,Arroz,12\nC3,Sal,5" },
  ]);

  const g = lote.productos!;
  assert.equal(g.repetidas, 1);
  assert.deepEqual(
    g.filas.map((f) => [f.fila.sku, f.fila.precio, f.archivo]),
    [
      ["B2", 20, "lista-vieja.csv"],
      ["a1", 12, "lista-nueva.pdf"],
      ["C3", 5, "lista-nueva.pdf"],
    ],
  );
  assert.equal(lote.clientes, undefined);
});

test("separa por tipo y guarda los problemas con su archivo y lo que traía la fila", () => {
  const lote = combinarLecturas([
    { archivo: "todo.xlsx", tipo: "productos", texto: "sku,nombre,precio\nA1,Arroz,abc" },
    { archivo: "todo.xlsx", tipo: "clientes", texto: "nombre_negocio,zona\nLa Esperanza,Centro" },
  ]);

  assert.equal(lote.productos!.filas.length, 0);
  assert.deepEqual(lote.productos!.problemas, [
    {
      archivo: "todo.xlsx",
      linea: 2,
      mensajes: ['Precio: "abc" no es un número'],
      valores: { sku: "A1", nombre: "Arroz", precio: "abc" },
    },
  ]);
  assert.equal(lote.clientes!.filas[0].fila.zona, "Centro");
});

test("un archivo que no se puede leer como tabla queda como problema del archivo entero", () => {
  const lote = combinarLecturas([{ archivo: "raro.csv", tipo: "productos", texto: "sku,nombre\nA1,Arroz" }]);
  assert.equal(lote.productos!.problemas[0].linea, 0);
  assert.match(lote.productos!.problemas[0].mensajes[0], /Faltan columnas obligatorias: Precio/);
});

test("filasParaGuardar deja afuera las que la persona quitó", () => {
  const lote = combinarLecturas([
    { archivo: "a.csv", tipo: "productos", texto: "sku,nombre,precio\nA1,Arroz,10\nB2,Frijol,20" },
  ]);
  const filas = filasParaGuardar(lote.productos!, new Set(["a1"]));
  assert.deepEqual(
    filas.map((f) => f.sku),
    ["B2"],
  );
});
