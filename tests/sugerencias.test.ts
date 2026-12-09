import assert from "node:assert/strict";
import { test } from "node:test";

import {
  mediana,
  sugerenciaDelDia,
  sugerenciaDelHistorial,
  unirLineas,
  type PedidoHistorial,
} from "../lib/portal/sugerencias";

// 2026-12-07 es lunes, 2026-12-11 viernes.
const LUNES = ["2026-12-07", "2026-11-30", "2026-11-23", "2026-11-16", "2026-11-09"];
const VIERNES = "2026-12-11";
const pedido = (fechaEntrega: string, ...lineas: [number, number][]): PedidoHistorial => ({
  fechaEntrega,
  lineas: lineas.map(([productoId, cantidad]) => ({ productoId, cantidad })),
});
const todos = () => true;

test("mediana: impar toma el del medio; par, el mayor de los dos del medio", () => {
  assert.equal(mediana([5, 1, 3]), 3);
  assert.equal(mediana([2, 4]), 4);
  assert.equal(mediana([1, 2, 3, 10]), 3);
});

test("unirLineas suma productos repetidos y descarta cantidades en 0", () => {
  assert.deepEqual(
    unirLineas([
      { productoId: 1, cantidad: 2 },
      { productoId: 2, cantidad: 0 },
      { productoId: 1, cantidad: 3 },
    ]),
    [{ productoId: 1, cantidad: 5 }],
  );
});

test("sugiere lo que aparece en al menos la mitad de los últimos 4 pedidos de ese día", () => {
  const historial = [
    pedido(VIERNES, [9, 1]), // otro día: no cuenta para el lunes
    pedido(LUNES[0], [1, 10], [2, 5]),
    pedido(LUNES[1], [1, 12], [3, 1]),
    pedido(LUNES[2], [1, 10], [2, 6]),
    pedido(LUNES[3], [1, 8]),
    pedido(LUNES[4], [4, 99]), // quinto lunes: fuera de la ventana
  ];
  assert.deepEqual(sugerenciaDelHistorial(historial, 1), [
    { productoId: 1, cantidad: 10 }, // en 4 de 4, mediana de 10,12,10,8 → 10
    { productoId: 2, cantidad: 6 }, // en 2 de 4
  ]);
});

test("null si nunca pidió para ese día de la semana", () => {
  assert.equal(sugerenciaDelHistorial([pedido(LUNES[0], [1, 1])], 5), null);
});

test("la plantilla manual gana sobre el historial", () => {
  const plantillas = new Map([[1, [{ productoId: 7, cantidad: 3 }]]]);
  const r = sugerenciaDelDia(1, plantillas, [pedido(LUNES[0], [1, 10])], todos);
  assert.deepEqual(r, { lineas: [{ productoId: 7, cantidad: 3 }], origen: "plantilla" });
});

test("sin plantilla usa el historial de ese día; sin historial del día, el último pedido", () => {
  const historial = [pedido(VIERNES, [5, 2]), pedido(LUNES[0], [1, 10])];
  assert.equal(sugerenciaDelDia(1, new Map(), historial, todos).origen, "historial");

  const martes = sugerenciaDelDia(2, new Map(), historial, todos);
  assert.deepEqual(martes, { lineas: [{ productoId: 5, cantidad: 2 }], origen: "ultimo" });

  assert.deepEqual(sugerenciaDelDia(2, new Map(), [], todos), { lineas: [], origen: "ninguno" });
});

test("descarta productos que ya no están en el catálogo y pasa a la siguiente fuente si no queda nada", () => {
  const plantillas = new Map([[1, [{ productoId: 99, cantidad: 1 }]]]);
  const historial = [pedido(LUNES[0], [1, 4], [99, 2])];
  const r = sugerenciaDelDia(1, plantillas, historial, (id) => id !== 99);
  assert.deepEqual(r, { lineas: [{ productoId: 1, cantidad: 4 }], origen: "historial" });
});
