import { test } from "node:test";
import assert from "node:assert/strict";

import {
  MOTIVO_SHEETS,
  recibirHoja,
  type IntegracionSheetsRepository,
  type ResultadoRecepcion,
} from "../lib/aplicacion/recibir-sheets";
import type { FilaSincronizacion } from "../lib/domain/erp";
import { mapearEncabezados, productosDesdeHoja } from "../lib/domain/sheets";
import { scriptAppsScript } from "../lib/integraciones/apps-script";

test("encabezados: sin tildes, mayúsculas ni orden; alias reconocidos", () => {
  const mapa = mapearEncabezados(["Existencias", " CÓDIGO ", "Descripción", "Precio venta", "Otra cosa"]);
  assert.deepEqual(mapa, { stock: 0, sku: 1, nombre: 2, precio: 3 });
});

test("hoja: convierte filas, ignora las vacías y respeta precio vacío", () => {
  const r = productosDesdeHoja({
    encabezados: ["Código", "Nombre", "Categoría", "Unidad", "Precio", "Existencias", "Activo"],
    filas: [
      [1001, "Arroz 1 lb", "Granos", "UN", 25.5, 120, ""],
      ["", "", "", "", "", "", ""],
      ["ACE-1", "Aceite", "", "caja", "L 1,250.00", "", "No"],
      ["FRJ-1", "Frijol", "Granos", "", "", -3, false],
    ],
  });
  assert.ok(r.ok);
  assert.equal(r.productos.length, 3);
  assert.deepEqual(r.productos[0], {
    sku: "1001",
    nombre: "Arroz 1 lb",
    categoria: "Granos",
    unidad: "UN",
    precio: 25.5,
    stock: 120,
    activo: true,
  });
  assert.equal(r.productos[1].precio, 1250);
  assert.equal(r.productos[1].stock, null);
  assert.equal(r.productos[1].activo, false);
  assert.equal(r.productos[2].precio, null);
  assert.equal(r.productos[2].activo, false);
});

test("hoja: sin columnas opcionales, todo activo y sin precio ni stock", () => {
  const r = productosDesdeHoja({ encabezados: ["SKU", "Producto"], filas: [["A", "Uno"]] });
  assert.ok(r.ok);
  assert.deepEqual(r.productos[0], {
    sku: "A",
    nombre: "Uno",
    categoria: null,
    unidad: null,
    precio: null,
    stock: null,
    activo: true,
  });
});

test("hoja: errores claros de formato y columnas obligatorias", () => {
  assert.equal(productosDesdeHoja(null).ok, false);
  assert.equal(productosDesdeHoja({ encabezados: "x", filas: [] }).ok, false);
  const sinNombre = productosDesdeHoja({ encabezados: ["Código", "Precio"], filas: [] });
  assert.ok(!sinNombre.ok && /Nombre/.test(sinNombre.error));
  const sinNada = productosDesdeHoja({ encabezados: ["Precio"], filas: [] });
  assert.ok(!sinNada.ok && /Código/.test(sinNada.error) && /Nombre/.test(sinNada.error));
});

function repoEnMemoria() {
  const lotes: FilaSincronizacion[][] = [];
  const resultados: ResultadoRecepcion[] = [];
  const repo: IntegracionSheetsRepository = {
    tenantDelToken: async () => 1,
    async guardarLote(_t, filas, motivo) {
      assert.equal(motivo, MOTIVO_SHEETS);
      lotes.push(filas);
      return { creados: filas.length, actualizados: 0, categorias_creadas: 0, stock_ajustados: 0 };
    },
    async registrarResultado(_t, resultado) {
      resultados.push(resultado);
    },
  };
  return { repo, lotes, resultados };
}

test("recibir: guarda por lotes y registra el resumen", async () => {
  const { repo, lotes, resultados } = repoEnMemoria();
  const filas = Array.from({ length: 1201 }, (_, i) => [`S-${i}`, `Producto ${i}`]);
  filas.push(["S-0", "Repetido"]);
  const r = await recibirHoja(1, { encabezados: ["Código", "Nombre"], filas }, repo);
  assert.ok(r.ok);
  assert.deepEqual(lotes.map((l) => l.length), [500, 500, 201]);
  assert.equal(r.resumen.recibidos, 1202);
  assert.equal(r.resumen.descartados, 1);
  assert.equal(r.resumen.creados, 1201);
  assert.equal(resultados.length, 1);
});

test("recibir: hoja inválida no toca productos y queda el error registrado", async () => {
  const { repo, lotes, resultados } = repoEnMemoria();
  const r = await recibirHoja(1, { encabezados: ["Precio"], filas: [[1]] }, repo);
  assert.equal(r.ok, false);
  assert.equal(lotes.length, 0);
  assert.equal(resultados[0].ok, false);

  const vacia = await recibirHoja(1, { encabezados: ["Código", "Nombre"], filas: [["", "Sin código"]] }, repo);
  assert.ok(!vacia.ok && /código y nombre/.test(vacia.error));
});

test("script de Apps Script: lleva URL y token, y solo lee la hoja", () => {
  const s = scriptAppsScript("https://www.pedidly.app/api/integraciones/sheets", 'pds_abc"def');
  assert.match(s, /const PEDIDLY_URL = "https:\/\/www\.pedidly\.app\/api\/integraciones\/sheets";/);
  // El token va escapado: no puede romper el código.
  assert.match(s, /const PEDIDLY_TOKEN = "pds_abc\\"def";/);
  assert.doesNotMatch(s, /setValue|setValues|appendRow|clear\(|deleteRow/);
  for (const fn of ["enviarAPedidly", "marcarCambios", "revisarCambios", "instalar", "onOpen"]) {
    assert.match(s, new RegExp(`function ${fn}\\(`));
  }
});
