/**
 * Reglas de la "forma de pedir" (lib/pedido/forma-pedido.ts): qué cantidades
 * acepta cada producto y cómo se mueve el selector + / −.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ajustarCantidad,
  cantidadAnterior,
  cantidadSiguiente,
  errorDeCantidad,
  errorEnLineas,
  FORMA_POR_DEFECTO,
  formaPedidoSchema,
  leerFormaPedido,
  pistaForma,
  plantillaDe,
  resolverForma,
} from "../lib/pedido/forma-pedido";

const unidad = plantillaDe("unidad").valores;
const medida = plantillaDe("medida").valores;
const peso = plantillaDe("peso").valores;
const caja12 = plantillaDe("multiplo").valores;

test("sin configuración rige la forma de siempre (de a 1, hasta 2 decimales)", () => {
  assert.deepEqual(resolverForma(null, null), FORMA_POR_DEFECTO);
  assert.equal(errorDeCantidad(FORMA_POR_DEFECTO, 0.5), null);
  assert.equal(errorDeCantidad(FORMA_POR_DEFECTO, 3), null);
  assert.equal(cantidadSiguiente(FORMA_POR_DEFECTO, 0), 1);
});

test("la forma del producto gana a la de la categoría", () => {
  assert.deepEqual(resolverForma(caja12, medida), caja12);
  assert.deepEqual(resolverForma(null, medida), medida);
});

test("un valor inválido en la base se ignora en vez de romper el pedido", () => {
  assert.equal(leerFormaPedido({ tipo: "raro", paso: 1, minimo: 1, decimales: 0 }), null);
  assert.equal(leerFormaPedido("texto"), null);
  assert.deepEqual(resolverForma({ tipo: "multiplo" }, medida), medida);
});

test("por unidad: solo enteros desde 1", () => {
  assert.equal(errorDeCantidad(unidad, 2), null);
  assert.match(errorDeCantidad(unidad, 1.5)!, /enteras/);
  assert.equal(cantidadAnterior(unidad, 1), null);
  assert.equal(cantidadAnterior(unidad, 3), 2);
});

test("por medida: pasos de 0.5 sin errores de coma flotante", () => {
  assert.equal(cantidadSiguiente(medida, 0), 0.5);
  assert.equal(cantidadSiguiente(medida, 0.5), 1);
  assert.equal(cantidadSiguiente(medida, 2.3), 2.8);
  assert.equal(cantidadAnterior(medida, 0.5), null);
  assert.equal(errorDeCantidad(medida, 2.35), null);
  assert.match(errorDeCantidad(medida, 0.3)!, /mínimo/);
  assert.match(errorDeCantidad(medida, 1.234)!, /decimales/);
});

test("por caja: solo múltiplos del paquete", () => {
  assert.equal(cantidadSiguiente(caja12, 0), 12);
  assert.equal(cantidadSiguiente(caja12, 12), 24);
  assert.equal(cantidadAnterior(caja12, 24), 12);
  assert.equal(cantidadAnterior(caja12, 12), null);
  assert.equal(errorDeCantidad(caja12, 36), null);
  assert.match(errorDeCantidad(caja12, 13)!, /de a 12/);
});

test("ajustar lleva lo escrito a la cantidad válida más cercana", () => {
  assert.equal(ajustarCantidad(caja12, 13), 12);
  assert.equal(ajustarCantidad(caja12, 19), 24);
  assert.equal(ajustarCantidad(caja12, 3), 12);
  assert.equal(ajustarCantidad(unidad, 2.6), 3);
  assert.equal(ajustarCantidad(medida, 0.1), 0.5);
  assert.equal(ajustarCantidad(medida, 1.239), 1.24);
});

test("el esquema rechaza configuraciones contradictorias", () => {
  assert.equal(formaPedidoSchema.safeParse(caja12).success, true);
  assert.equal(formaPedidoSchema.safeParse({ ...caja12, minimo: 18 }).success, false);
  assert.equal(formaPedidoSchema.safeParse({ ...unidad, paso: 0.5 }).success, false);
  assert.equal(formaPedidoSchema.safeParse({ ...medida, paso: 0 }).success, false);
});

test("pistas para el cliente", () => {
  assert.equal(pistaForma(FORMA_POR_DEFECTO, "unidad"), "");
  assert.equal(pistaForma(unidad, "unidad"), "");
  assert.equal(pistaForma(caja12, "unidad"), "De a 12");
  assert.equal(pistaForma({ ...caja12, minimo: 24 }, "unidad"), "De a 12 · mínimo 24");
  assert.equal(pistaForma(medida, "m"), "Mínimo 0.5 m");
  assert.equal(pistaForma(peso, "libra"), "Mínimo 0.5 libra · peso aproximado");
});

test("errorEnLineas nombra el producto con problema", () => {
  const productos = new Map([
    [1, { nombre: "Agua 500 ml", forma: caja12 }],
    [2, { nombre: "Tela lino", forma: medida }],
  ]);
  const de = (id: number) => productos.get(id);
  assert.equal(errorEnLineas([{ productoId: 1, cantidad: 24 }, { productoId: 2, cantidad: 1.5 }], de), null);
  assert.equal(errorEnLineas([{ productoId: 1, cantidad: 18 }], de), "Agua 500 ml: Se pide de a 12.");
  assert.equal(errorEnLineas([{ productoId: 99, cantidad: 1 }], de), null);
});
