/**
 * Tests del lector de CSV sin dependencias (lib/importacion/csv.ts), que usan
 * la vista previa en el navegador y las acciones del servidor al importar
 * equipo, productos y clientes.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  detectarSeparador,
  escribirFilaCsv,
  leerCsv,
  leerNumero,
  normalizarEncabezado,
} from "../lib/importacion/csv";

describe("leerNumero", () => {
  test("vacío o solo espacios devuelve null", () => {
    assert.equal(leerNumero(""), null);
    assert.equal(leerNumero("   "), null);
  });

  test("enteros, decimales y negativos", () => {
    assert.equal(leerNumero("25"), 25);
    assert.equal(leerNumero("25.50"), 25.5);
    assert.equal(leerNumero("-5"), -5);
  });

  test("con los dos separadores, el último es el decimal", () => {
    assert.equal(leerNumero("1,234.50"), 1234.5);
    assert.equal(leerNumero("1.234,50"), 1234.5);
  });

  test("coma con 1 o 2 decimales es decimal; con 3 dígitos es de miles", () => {
    assert.equal(leerNumero("1234,5"), 1234.5);
    assert.equal(leerNumero("12,50"), 12.5);
    assert.equal(leerNumero("1,234"), 1234);
  });

  test("ignora símbolo de moneda y espacios", () => {
    assert.equal(leerNumero("L 25"), 25);
    assert.equal(leerNumero("L. 25"), 25);
    assert.equal(leerNumero("HNL 1,000"), 1000);
    assert.equal(leerNumero("$ 3.00"), 3);
    assert.equal(leerNumero("usd 10"), 10);
  });

  test("punto con grupos de 3 dígitos es de miles: \"4.500\" es 4500", () => {
    // Gemini y algunos Excel exportan así; un precio en lempiras no lleva 3 decimales.
    assert.equal(leerNumero("4.500"), 4500);
    assert.equal(leerNumero("L 1.250.000"), 1250000);
  });

  test("punto con 1, 2 o más de 3 decimales, o empezando en 0, sigue siendo decimal", () => {
    assert.equal(leerNumero("4.5"), 4.5);
    assert.equal(leerNumero("191.10"), 191.1);
    assert.equal(leerNumero("0.500"), 0.5);
    assert.equal(leerNumero("1.2345"), 1.2345);
  });

  test("texto que no es número devuelve NaN", () => {
    assert.ok(Number.isNaN(leerNumero("abc")));
    assert.ok(Number.isNaN(leerNumero("12 cajas")));
  });
});

describe("detectarSeparador", () => {
  test("elige el que más aparece en la primera línea", () => {
    assert.equal(detectarSeparador("a;b;c,d"), ";");
    assert.equal(detectarSeparador("a,b"), ",");
    assert.equal(detectarSeparador("a\tb\tc"), "\t");
  });

  test("ignora lo que está entre comillas y las líneas siguientes", () => {
    assert.equal(detectarSeparador('x;"a,b,c"'), ";");
    assert.equal(detectarSeparador("a;b\n1,2,3,4"), ";");
  });

  test("sin separadores usa coma; en empate gana el primero (;)", () => {
    assert.equal(detectarSeparador(""), ",");
    assert.equal(detectarSeparador("a;b,c"), ";");
  });
});

describe("leerCsv", () => {
  test("separador ; como exporta Excel en español", () => {
    assert.deepEqual(leerCsv("a;b\n1;2"), [
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("quita el BOM del inicio", () => {
    assert.deepEqual(leerCsv("﻿a,b\n1,2"), [
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("comillas con separador adentro y comillas escapadas", () => {
    assert.deepEqual(leerCsv('nombre,nota\n"Pérez, Ana","dice ""hola"""'), [
      ["nombre", "nota"],
      ["Pérez, Ana", 'dice "hola"'],
    ]);
  });

  test("salto de línea dentro de comillas", () => {
    assert.deepEqual(leerCsv('a,b\n"x\ny",z'), [
      ["a", "b"],
      ["x\ny", "z"],
    ]);
  });

  test("finales \\r\\n y omite filas vacías", () => {
    assert.deepEqual(leerCsv("a,b\r\n\r\n1,2\r\n,\n"), [
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("tabulador", () => {
    assert.deepEqual(leerCsv("a\tb\n1\t2"), [
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("texto vacío no devuelve filas", () => {
    assert.deepEqual(leerCsv(""), []);
  });
});

describe("normalizarEncabezado", () => {
  test("minúsculas, sin tildes y con _ entre palabras", () => {
    assert.equal(normalizarEncabezado(" Nombre del Negocio "), "nombre_del_negocio");
    assert.equal(normalizarEncabezado("Código"), "codigo");
    assert.equal(normalizarEncabezado("E-mail"), "e_mail");
    assert.equal(normalizarEncabezado("__Teléfono (cel)__"), "telefono_cel");
  });
});

describe("escribirFilaCsv", () => {
  test("vacíos para null/undefined y comillas solo donde hace falta", () => {
    assert.equal(
      escribirFilaCsv(["a", 1, null, undefined, "x,y", 'di "hola"', "p;q"]),
      'a,1,,,"x,y","di ""hola""","p;q"',
    );
  });

  test("lo que escribe se vuelve a leer igual", () => {
    const fila = ["Pulpería, La Esperanza", 'Dice "fiado"', "línea\nnueva", "25.50"];
    assert.deepEqual(leerCsv(escribirFilaCsv(fila)), [fila]);
  });
});
