import { test } from "node:test";
import assert from "node:assert/strict";

import {
  aplicarCondiciones,
  precioParaCliente,
  esExcepcion,
  SIN_CONDICIONES,
  tieneCondiciones,
  type CondicionesCliente,
} from "../lib/domain/condiciones-cliente";

const catalogo = [
  { id: 1, nombre: "Cemento", precio: 200 },
  { id: 2, nombre: "Arena", precio: 1000 },
  { id: 3, nombre: "Varilla", precio: 150 },
];

test("sin condiciones, catálogo y precios de lista", () => {
  assert.deepEqual(aplicarCondiciones(catalogo, SIN_CONDICIONES), catalogo);
  assert.equal(tieneCondiciones(SIN_CONDICIONES), false);
});

test("descuento general sobre el precio de lista, redondeado a centavos", () => {
  const c: CondicionesCliente = { descuentoPct: 7.5, porProducto: new Map() };
  assert.equal(precioParaCliente(1, 200, c), 185);
  assert.equal(precioParaCliente(3, 149.99, c), 138.74);
});

test("el precio especial gana sobre el descuento", () => {
  const c: CondicionesCliente = {
    descuentoPct: 10,
    porProducto: new Map([[2, { disponible: true, precioEspecial: 850 }]]),
  };
  assert.equal(precioParaCliente(2, 1000, c), 850);
  assert.equal(precioParaCliente(1, 200, c), 180);
});

test("un producto no disponible desaparece del catálogo del cliente", () => {
  const c: CondicionesCliente = {
    descuentoPct: 0,
    porProducto: new Map([[3, { disponible: false, precioEspecial: null }]]),
  };
  assert.deepEqual(
    aplicarCondiciones(catalogo, c).map((p) => p.id),
    [1, 2],
  );
});

test("descuento fuera de rango se acota a 0–100", () => {
  assert.equal(precioParaCliente(1, 200, { descuentoPct: 150, porProducto: new Map() }), 0);
  assert.equal(precioParaCliente(1, 200, { descuentoPct: -5, porProducto: new Map() }), 200);
});

test("solo es excepción lo que se aparta de lo normal", () => {
  assert.equal(esExcepcion({ disponible: true, precioEspecial: null }), false);
  assert.equal(esExcepcion({ disponible: false, precioEspecial: null }), true);
  assert.equal(esExcepcion({ disponible: true, precioEspecial: 0 }), true);
});
