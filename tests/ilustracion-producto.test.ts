import assert from "node:assert/strict";
import { test } from "node:test";

import { ilustracionDeProducto } from "../lib/producto/ilustracion";

const icono = (nombre: string, categoria?: string | null) => ilustracionDeProducto(nombre, categoria).icono;

test("ferretería: cada producto de muestra cae en su ilustración", () => {
  const casos: [string, string][] = [
    ["Cemento gris Argos 42.5 kg", "cemento"],
    ["Arena de río (m³)", "piedra"],
    ['Grava 3/4" (m³)', "piedra"],
    ['Varilla corrugada 3/8" x 6 m grado 40', "acero"],
    ["Malla electrosoldada 6x6 (rollo)", "acero"],
    ["Bloque de concreto 15x20x40", "ladrillo"],
    ['Tubo PVC 1/2" SDR-13.5 x 6 m', "tuberia"],
    ['Codo PVC 1/2" x 90° (caja 50)', "tuberia"],
    ["Cable THHN #12 (rollo 100 m)", "electrico"],
    ["Caja rectangular metálica 2x4", "electrico"],
    ["Breaker 1 polo 20 A", "electrico"],
    ["Pintura látex blanca (cubeta 5 galones)", "pintura"],
    ["Anticorrosivo rojo óxido (galón)", "pintura"],
    ["Carretilla 5.5 pies³ llanta neumática", "herramienta"],
    ["Pala cuadrada mango de madera", "herramienta"],
    ['Clavo de 3" (caja 25 lb)', "tornilleria"],
    ["Lámina de zinc ondulada cal. 26 x 12 pies", "techo"],
  ];
  for (const [nombre, esperado] of casos) assert.equal(icono(nombre), esperado, nombre);
});

test("alimentos y otros rubros", () => {
  assert.equal(icono("COSTILLA BRISKET INDIANA"), "carne");
  assert.equal(icono("Pechuga de pollo 1 lb"), "pollo");
  assert.equal(icono("ARROZ"), "grano");
  assert.equal(icono("Leche entera 1 L"), "lacteo");
  assert.equal(icono("Cerveza lata 355 ml"), "licor");
  assert.equal(icono("Aceite de motor 20W-50"), "auto");
});

test("palabras cortas solo sueltas (con plural), no dentro de otras", () => {
  assert.equal(icono("Fresa"), "fruta"); // no "res"
  assert.equal(icono("Tubos de cobre"), "tuberia");
  assert.notEqual(icono("Rondana plana"), "licor"); // no "ron"
});

test("si el nombre no dice nada, usa la categoría; si tampoco, genérico", () => {
  assert.equal(icono("Producto X-200", "Pintura"), "pintura");
  assert.equal(icono("Producto X-200", null), "generico");
  assert.equal(icono("", ""), "generico");
});
