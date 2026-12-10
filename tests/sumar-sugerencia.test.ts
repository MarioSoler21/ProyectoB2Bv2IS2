import { test } from "node:test";
import assert from "node:assert/strict";

import { BORRADOR_VACIO, sumarSugerencia } from "../lib/portal/borrador";

test("el borrador arranca vacío: el sugerido no se carga solo", () => {
  assert.deepEqual(BORRADOR_VACIO.lineas, []);
  assert.equal(BORRADOR_VACIO.avisoCerrado, false);
});

test("agregar el sugerido suma lo que falta y respeta lo ya cargado", () => {
  const actuales = [{ productoId: 1, cantidad: 7 }];
  const sugerencia = [
    { productoId: 1, cantidad: 2 },
    { productoId: 2, cantidad: 3 },
    { productoId: 3, cantidad: 0 },
  ];
  assert.deepEqual(sumarSugerencia(actuales, sugerencia), [
    { productoId: 1, cantidad: 7 },
    { productoId: 2, cantidad: 3 },
  ]);
});

test("sin nada cargado, entra el sugerido completo", () => {
  const sugerencia = [{ productoId: 4, cantidad: 1.5 }];
  assert.deepEqual(sumarSugerencia([], sugerencia), sugerencia);
});
