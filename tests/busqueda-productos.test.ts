import assert from "node:assert/strict";
import { test } from "node:test";

import { buscarProductos, distanciaEdicion } from "../lib/portal/busqueda";
import type { ProductoPortal } from "../lib/portal/types";

const producto = (id: number, sku: string, nombre: string, categoria: string): ProductoPortal => ({
  id,
  sku,
  nombre,
  categoria,
  unidad: "unidad",
  precio: 10,
  stock: 5,
  estado: "disponible",
  imagenUrl: null,
});

const CATALOGO = [
  producto(1, "ARZ-001", "Arroz Progreso 1 lb", "Granos"),
  producto(2, "FRJ-002", "Frijol rojo 2 lb", "Granos"),
  producto(3, "ACE-003", "Aceite Mazola 1 L", "Aceites"),
  producto(4, "AZU-004", "Azúcar Caña Real 5 lb", "Abarrotes"),
  producto(5, "CAF-005", "Café Maya 400 g", "Bebidas"),
  producto(6, "JAB-006", "Jabón Xtra 400 g", "Limpieza"),
];

const nombres = (consulta: string) => buscarProductos(CATALOGO, consulta).map((p) => p.nombre);

test("distanciaEdicion: cambios, faltantes y letras intercambiadas", () => {
  assert.equal(distanciaEdicion("arroz", "arroz"), 0);
  assert.equal(distanciaEdicion("aros", "arroz"), 2);
  assert.equal(distanciaEdicion("acfe", "cafe"), 1);
  assert.equal(distanciaEdicion("", "cafe"), 4);
});

test("perdona errores de tipeo", () => {
  assert.equal(nombres("aroz")[0], "Arroz Progreso 1 lb");
  assert.equal(nombres("frijl")[0], "Frijol rojo 2 lb");
  // "acfe" está a un error de "cafe" y también del código "ACE": salen los dos.
  assert.ok(nombres("acfe").includes("Café Maya 400 g"));
  assert.equal(nombres("mazolla")[0], "Aceite Mazola 1 L");
});

test("sin tildes, en cualquier orden y por categoría", () => {
  assert.deepEqual(nombres("azucar"), ["Azúcar Caña Real 5 lb"]);
  assert.deepEqual(nombres("mazola aceite"), ["Aceite Mazola 1 L"]);
  assert.deepEqual(nombres("granos").sort(), ["Arroz Progreso 1 lb", "Frijol rojo 2 lb"]);
});

test("código y abreviaturas siguen funcionando", () => {
  assert.equal(nombres("jab-006")[0], "Jabón Xtra 400 g");
  assert.equal(nombres("arz")[0], "Arroz Progreso 1 lb");
});

test("lo escrito tal cual va primero", () => {
  assert.equal(nombres("400 g")[0], "Café Maya 400 g");
  assert.deepEqual(nombres("400").sort(), ["Café Maya 400 g", "Jabón Xtra 400 g"]);
});

test("no inventa coincidencias", () => {
  assert.deepEqual(nombres("leche"), []);
  assert.deepEqual(nombres("aceite de coco"), []);
  assert.deepEqual(nombres("   "), []);
});

test("lo que coincide en el nombre va antes que lo que coincide solo por la categoría", () => {
  const catalogo = [
    producto(1, "AGR-010", "Arena de río (m³)", "Cemento y agregados"),
    producto(2, "CAL-005", "Cal hidratada 20 kg", "Cemento y agregados"),
    producto(3, "CEM-002", "Cemento blanco 25 kg", "Cemento y agregados"),
    producto(4, "CEM-001", "Cemento gris Argos 42.5 kg", "Cemento y agregados"),
  ];
  const r = buscarProductos(catalogo, "cemnto").map((p) => p.sku);
  assert.deepEqual(r.slice(0, 2).sort(), ["CEM-001", "CEM-002"]);
  assert.equal(r.length, 4);
});

test("una abreviatura tiene que estar dentro de una sola palabra, no repartida entre varias", () => {
  const catalogo = [
    producto(1, "ARENA-DE-RIO", "Arena de río", "Agregados"),
    producto(2, "5526", "COSTILLA BRISKET INDIANA", "Carnes"),
    producto(3, "CEM-001", "Cemento gris por quintal", "Cemento"),
    producto(4, "PIN-001", "Pintura látex blanca", "Pinturas"),
  ];
  const skus = (consulta: string) => buscarProductos(catalogo, consulta).map((p) => p.sku);
  assert.deepEqual(skus("arena"), ["ARENA-DE-RIO"]);
  assert.deepEqual(skus("cmto"), ["CEM-001"]); // abreviatura dentro de "cemento"
  assert.deepEqual(skus("pntra"), ["PIN-001"]);
  assert.deepEqual(skus("ctlla"), ["5526"]); // "costilla"
});
