import { test } from "node:test";
import assert from "node:assert/strict";

import { cambiosDeAsignacion, idsDeClientes } from "../lib/domain/asignacion-clientes";
import { errorDeContrasenaNueva } from "../lib/domain/contrasena";

test("ids: solo enteros positivos, sin repetir y en orden", () => {
  assert.deepEqual(idsDeClientes(["3", "1", "3", "abc", "", "0", "-2", "2.5", 7]), [1, 3, 7]);
  assert.deepEqual(idsDeClientes([]), []);
});

test("vendedor nuevo: todo lo marcado se asigna, nada se quita", () => {
  assert.deepEqual(cambiosDeAsignacion([], [4, 2]), { asignar: [2, 4], quitar: [] });
});

test("editar: asigna los nuevos y quita los desmarcados", () => {
  assert.deepEqual(cambiosDeAsignacion([1, 2, 3], [2, 3, 5]), { asignar: [5], quitar: [1] });
});

test("sin cambios no toca nada", () => {
  assert.deepEqual(cambiosDeAsignacion([1, 2], [2, 1]), { asignar: [], quitar: [] });
});

test("desmarcar todos deja la cartera vacía", () => {
  assert.deepEqual(cambiosDeAsignacion([1, 2], []), { asignar: [], quitar: [1, 2] });
});

test("contraseña nueva: largo mínimo, máximo y confirmación", () => {
  assert.match(errorDeContrasenaNueva("corta", "corta") ?? "", /al menos 8/);
  assert.match(errorDeContrasenaNueva("x".repeat(73), "x".repeat(73)) ?? "", /larga/);
  assert.match(errorDeContrasenaNueva("contrasena1", "contrasena2") ?? "", /no coinciden/);
  assert.equal(errorDeContrasenaNueva("contrasena1", "contrasena1"), null);
});
