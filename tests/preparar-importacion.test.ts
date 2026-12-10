/**
 * Characterization tests de prepararImportacion y validarFilas
 * (lib/importacion/tipos.ts): fijan el comportamiento que tenían antes del
 * refactor para comprobar que sigue idéntico después.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { completarConExistentes, prepararImportacion, validarFilas } from "../lib/importacion/tipos";

const ENCABEZADO_PRODUCTOS = "sku;nombre;precio";

test("archivo sin filas de datos devuelve error general", () => {
  const r = prepararImportacion("productos", ENCABEZADO_PRODUCTOS);
  assert.deepEqual(r, {
    filas: [],
    errores: [],
    columnasFaltantes: [],
    columnasIgnoradas: [],
    totalFilas: 0,
    errorGeneral: "El archivo no tiene filas de datos debajo de los encabezados.",
  });
});

test("archivo vacío devuelve el mismo error general", () => {
  const r = prepararImportacion("productos", "");
  assert.equal(r.errorGeneral, "El archivo no tiene filas de datos debajo de los encabezados.");
});

test("reconoce alias de encabezados, con tildes y mayúsculas", () => {
  const csv = "Código;Descripción;PVP;Existencias\nARZ-1;Arroz;25,50;10";
  const r = prepararImportacion("productos", csv);
  assert.equal(r.errorGeneral, null);
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.filas, [
    {
      sku: "ARZ-1",
      nombre: "Arroz",
      categoria: null,
      unidad_medida: "unidad",
      precio: 25.5,
      // Vacíos quedan en null: al guardar se completan con lo que ya había.
      costo: null,
      stock_minimo: null,
      stock: 10,
      imagen_url: null,
    },
  ]);
});

test("informa columnas obligatorias faltantes y las ignoradas", () => {
  const csv = "nombre;color;;precio\nArroz;rojo;;10\nFrijol;negro;;12";
  const r = prepararImportacion("productos", csv);
  assert.deepEqual(r, {
    filas: [],
    errores: [],
    columnasFaltantes: ["SKU"],
    columnasIgnoradas: ["color"],
    totalFilas: 2,
    errorGeneral: null,
  });
});

test("un encabezado repetido usa la primera columna y la segunda queda ignorada", () => {
  const csv = "sku;nombre;precio;pvp\nA1;Arroz;10;99";
  const r = prepararImportacion("productos", csv);
  assert.equal(r.filas[0].precio, 10);
  assert.deepEqual(r.columnasIgnoradas, ["pvp"]);
});

test("supera el máximo de filas", () => {
  const filas = Array.from({ length: 201 }, (_, i) => `Persona ${i};p${i}@x.com;vendedor`);
  const r = prepararImportacion("usuarios", ["nombre;email;rol", ...filas].join("\n"));
  assert.deepEqual(r, {
    filas: [],
    errores: [],
    columnasFaltantes: [],
    columnasIgnoradas: [],
    totalFilas: 201,
    errorGeneral: "El archivo tiene 201 filas; el máximo por carga es 200. Divídelo en varios.",
  });
});

test("exactamente el máximo de filas se acepta", () => {
  const filas = Array.from({ length: 200 }, (_, i) => `Persona ${i};p${i}@x.com;vendedor`);
  const r = prepararImportacion("usuarios", ["nombre;email;rol", ...filas].join("\n"));
  assert.equal(r.errorGeneral, null);
  assert.equal(r.filas.length, 200);
});

test("errores por fila con número de línea como en Excel", () => {
  const csv = [
    "sku;nombre;precio;unidad",
    "A1;Arroz;10;caja",
    "A2;Frijol;abc;",
    "A3;Azúcar;5;barril",
    ";Sal;3;",
  ].join("\n");
  const r = prepararImportacion("productos", csv);
  assert.equal(r.totalFilas, 4);
  assert.equal(r.filas.length, 1);
  assert.equal(r.filas[0].unidad_medida, "caja");
  assert.deepEqual(
    r.errores.map(({ linea, mensajes }) => ({ linea, mensajes })),
    [
      { linea: 3, mensajes: ['Precio: "abc" no es un número'] },
      {
        linea: 4,
        mensajes: ['Unidad "barril" no reconocida. Usa: unidad, caja, saco, libra, kg, litro, docena'],
      },
      { linea: 5, mensajes: ["SKU: Requerido"] },
    ],
  );
  // Cada error trae lo que tenía la fila, para mostrarla en la tabla.
  assert.deepEqual(r.errores[0].valores, { sku: "A2", nombre: "Frijol", precio: "abc", unidad_medida: "" });
});

test("detecta claves repetidas citando la primera fila", () => {
  const csv = "sku;nombre;precio\nA1;Arroz;10\na1;Arroz otro;11\nB2;Frijol;12";
  const r = prepararImportacion("productos", csv);
  assert.deepEqual(
    r.filas.map((f) => f.sku),
    ["A1", "B2"],
  );
  assert.deepEqual(
    r.errores.map(({ linea, mensajes }) => ({ linea, mensajes })),
    [{ linea: 3, mensajes: ["Repite el SKU de la fila 2"] }],
  );
});

test("una fila con error no cuenta para detectar repetidas", () => {
  const csv = "sku;nombre;precio\nA1;Arroz;x\nA1;Arroz;10";
  const r = prepararImportacion("productos", csv);
  assert.equal(r.filas.length, 1);
  assert.deepEqual(
    r.errores.map(({ linea, mensajes }) => ({ linea, mensajes })),
    [{ linea: 2, mensajes: ['Precio: "x" no es un número'] }],
  );
});

test("clientes: normaliza tipo y correo del vendedor", () => {
  const csv = "Negocio;Tipo;Vendedor\nPulpería Uno;Pulpería;ANA@X.COM";
  const r = prepararImportacion("clientes", csv);
  assert.deepEqual(r.errores, []);
  assert.equal(r.filas[0].tipo_cliente, "pulperia");
  assert.equal(r.filas[0].vendedor_email, "ana@x.com");
});

test("usuarios: rol por alias y reglas de acceso", () => {
  const csv = "nombre;correo;puesto;pin\nAna;ana@x.com;Ventas;\nLuis;;bodega;1234\nEva;;bodega;\nJuan;;admin;";
  const r = prepararImportacion("usuarios", csv);
  assert.deepEqual(
    r.filas.map((f) => [f.nombre, f.rol]),
    [
      ["Ana", "vendedor"],
      ["Luis", "operador_bodega"],
    ],
  );
  assert.deepEqual(
    r.errores.map(({ linea, mensajes }) => ({ linea, mensajes })),
    [
      { linea: 4, mensajes: ["PIN: El operador de bodega necesita correo o PIN para entrar"] },
      { linea: 5, mensajes: ["Correo: Este rol entra con correo: escríbelo"] },
    ],
  );
});

test("validarFilas: acepta filas válidas", () => {
  const filas = [{ sku: "A1", nombre: "Arroz", categoria: null, unidad_medida: "unidad", precio: 1, costo: 0, stock_minimo: 0, stock: null }];
  // Una fila sin foto (por ejemplo, de una versión anterior) queda con imagen_url null.
  assert.deepEqual(validarFilas("productos", filas), { ok: true, filas: filas.map((f) => ({ ...f, imagen_url: null })) });
});

test("validarFilas: error con número de fila como en Excel", () => {
  const filas = [
    { sku: "A1", nombre: "Arroz", categoria: null, unidad_medida: "unidad", precio: 1, costo: 0, stock_minimo: 0, stock: null },
    { sku: "A2", nombre: "", categoria: null, unidad_medida: "unidad", precio: 1, costo: 0, stock_minimo: 0, stock: null },
  ];
  assert.deepEqual(validarFilas("productos", filas), { ok: false, error: "Datos inválidos (fila 3): Requerido" });
});

test("validarFilas: lista vacía y repetidas", () => {
  assert.deepEqual(validarFilas("productos", []), { ok: false, error: "Datos inválidos: No hay filas para importar." });
  const fila = { sku: "A1", nombre: "Arroz", categoria: null, unidad_medida: "unidad", precio: 1, costo: 0, stock_minimo: 0, stock: null };
  assert.deepEqual(validarFilas("productos", [fila, { ...fila, sku: "a1" }]), {
    ok: false,
    error: "Hay filas repetidas por SKU.",
  });
});

test("completarConExistentes: costo y stock mínimo vacíos no pisan lo que ya había", () => {
  const base = { nombre: "Cemento", categoria: null, unidad_medida: "saco" as const, precio: 245, stock: null, imagen_url: null };
  const filas = [
    { ...base, sku: "CEM-001", costo: null, stock_minimo: null },
    { ...base, sku: "CEM-002", costo: 300, stock_minimo: null },
    { ...base, sku: "NUEVO-1", costo: null, stock_minimo: null },
  ];
  const existentes = new Map([
    ["CEM-001", { costo: 191.1, stock_minimo: 85 }],
    ["CEM-002", { costo: 319.8, stock_minimo: 6 }],
  ]);
  const r = completarConExistentes(filas, existentes);
  assert.deepEqual(
    r.map((f) => [f.sku, f.costo, f.stock_minimo]),
    [
      ["CEM-001", 191.1, 85],
      ["CEM-002", 300, 6],
      ["NUEVO-1", 0, 0],
    ],
  );
});

test("'null', 'N/A' y '-' en un campo opcional cuentan como vacío", () => {
  const r = prepararImportacion(
    "clientes",
    "nombre_negocio;telefono;zona;direccion\nTienda Uno;null;NULL;-\nTienda Dos;N/A;Centro;Col. Las Flores",
  );
  assert.equal(r.errorGeneral, null);
  const [uno, dos] = r.filas;
  assert.equal(uno.telefono, null);
  assert.equal(uno.zona, null);
  assert.equal(uno.direccion, null);
  assert.equal(dos.telefono, null);
  assert.equal(dos.zona, "Centro");
  assert.equal(dos.direccion, "Col. Las Flores");
});
