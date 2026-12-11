import { test } from "node:test";
import assert from "node:assert/strict";

import { scriptAppsScript } from "../lib/integraciones/apps-script";
import { tokenizarJs } from "../lib/integraciones/resaltar-js";

test("resaltado: unir los tokens devuelve el código tal cual", () => {
  const codigo = scriptAppsScript("https://www.pedidly.app/api/integraciones/sheets", 'pds_a"b');
  assert.equal(
    tokenizarJs(codigo)
      .map((t) => t.valor)
      .join(""),
    codigo,
  );
});

test("resaltado: reconoce cada tipo", () => {
  const tipos = (codigo: string) => tokenizarJs(codigo).filter((t) => t.tipo !== "plano");
  assert.deepEqual(tipos('const PEDIDLY_URL = "x"; // url'), [
    { tipo: "clave", valor: "const" },
    { tipo: "constante", valor: "PEDIDLY_URL" },
    { tipo: "texto", valor: '"x"' },
    { tipo: "comentario", valor: "// url" },
  ]);
  assert.deepEqual(tipos("SpreadsheetApp.getUi(60 * 1000)"), [
    { tipo: "servicio", valor: "SpreadsheetApp" },
    { tipo: "funcion", valor: "getUi" },
    { tipo: "numero", valor: "60" },
    { tipo: "numero", valor: "1000" },
  ]);
  // Un "//" dentro de un texto no es comentario.
  assert.deepEqual(tipos('"https://x"'), [{ tipo: "texto", valor: '"https://x"' }]);
});
