import { test, mock } from "node:test";
import assert from "node:assert/strict";

import { limpiarCampos, lineaDeLog, medir } from "../lib/observabilidad/log";

const HORA = new Date("2026-12-10T12:00:00.000Z");

test("cada log es una línea JSON con hora, nivel y evento", () => {
  const linea = lineaDeLog("info", "pedido.crear", { origen: "vendedor", duracion_ms: 120 }, HORA);
  assert.deepEqual(JSON.parse(linea), {
    hora: "2026-12-10T12:00:00.000Z",
    nivel: "info",
    evento: "pedido.crear",
    origen: "vendedor",
    duracion_ms: 120,
  });
  assert.equal(linea.includes("\n"), false);
});

test("oculta contraseñas, tokens, correos y teléfonos, también anidados", () => {
  const limpio = limpiarCampos({
    contrasena: "x",
    token: "abc",
    email: "a@b.c",
    telefono: "9999",
    cliente: { nombre: "Ferretería Uno", apiKey: "k" },
  });
  assert.deepEqual(limpio, {
    contrasena: "[oculto]",
    token: "[oculto]",
    email: "[oculto]",
    telefono: "[oculto]",
    cliente: { nombre: "Ferretería Uno", apiKey: "[oculto]" },
  });
});

test("los errores se guardan como mensaje, tipo y código", () => {
  const error = Object.assign(new Error("duplicado"), { code: "23505" });
  assert.deepEqual(limpiarCampos({ error }), {
    error: { mensaje: "duplicado", tipo: "Error", codigo: "23505" },
  });
});

test("medir registra la duración y si salió bien o mal", async () => {
  const info = mock.method(console, "log", () => {});
  const error = mock.method(console, "error", () => {});
  try {
    assert.equal(await medir("prueba.ok", async () => 42), 42);
    const ok = JSON.parse(info.mock.calls[0].arguments[0] as string);
    assert.equal(ok.evento, "prueba.ok");
    assert.equal(ok.ok, true);
    assert.equal(typeof ok.duracion_ms, "number");

    await assert.rejects(medir("prueba.falla", async () => { throw new Error("se cayó"); }), /se cayó/);
    const falla = JSON.parse(error.mock.calls[0].arguments[0] as string);
    assert.equal(falla.nivel, "error");
    assert.equal(falla.ok, false);
    assert.equal(falla.error.mensaje, "se cayó");
  } finally {
    info.mock.restore();
    error.mock.restore();
  }
});
