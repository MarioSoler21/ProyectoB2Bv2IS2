import { test } from "node:test";
import assert from "node:assert/strict";

import { coincideConsulta } from "../lib/filtro-texto";

test("sin consulta, todo coincide", () => {
  assert.equal(coincideConsulta(["Ferretería Uno"], ""), true);
  assert.equal(coincideConsulta(["Ferretería Uno"], undefined), true);
  assert.equal(coincideConsulta(["Ferretería Uno"], "   "), true);
});

test("cada palabra en algún campo, sin tildes ni mayúsculas ni orden", () => {
  const campos = ["Ferretería El Martillo", "Juan Pérez", null, "Centro"];
  assert.equal(coincideConsulta(campos, "ferreteria"), true);
  assert.equal(coincideConsulta(campos, "perez martillo"), true);
  assert.equal(coincideConsulta(campos, "MARTILLO centro"), true);
  assert.equal(coincideConsulta(campos, "martillo norte"), false);
});
