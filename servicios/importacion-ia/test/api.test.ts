/**
 * La interfaz HTTP llamada directo con Request (sin abrir un puerto).
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import type { ModeloIA } from "../src/aplicacion/puertos.ts";
import { FallaLectura } from "../src/dominio/errores.ts";
import { crearApi } from "../src/http/api.ts";

const TOKEN = "token-de-prueba-123456";

const modeloOk: ModeloIA = {
  extraer: async () => ({
    estado: "completa",
    json: JSON.stringify({
      filas: [
        {
          nombre_negocio: "Pulpería La Esperanza",
          nombre_contacto: "",
          telefono: "",
          direccion: "",
          zona: "Ruta Centro",
          tipo_cliente: "pulperia",
          vendedor_email: "",
          notas: "",
        },
      ],
      avisos: [],
    }),
  }),
};

function api(modelo: ModeloIA = modeloOk) {
  return crearApi(
    { conversor: { convertir: async () => ({ tipo: "texto", texto: "x" }) }, modelo },
    { token: TOKEN, modeloConfigurado: true },
  );
}

/** Arma el POST multipart; con `token: null` no manda Authorization. */
async function postLectura(campos: { tipo?: string; archivo?: File }, token: string | null = TOKEN) {
  const datos = new FormData();
  if (campos.tipo) datos.set("tipo", campos.tipo);
  if (campos.archivo) datos.set("archivo", campos.archivo);
  // Se serializa para tener Content-Length, como llega por la red.
  const previa = new Request("http://x/", { method: "POST", body: datos });
  const cuerpo = new Uint8Array(await previa.arrayBuffer());
  const headers: Record<string, string> = {
    "content-type": previa.headers.get("content-type")!,
    "content-length": String(cuerpo.byteLength),
  };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return new Request("http://localhost/v1/lecturas", { method: "POST", headers, body: cuerpo });
}

const archivoCsv = () => new File(["negocio\nLa Esperanza"], "clientes.csv", { type: "text/csv" });

test("GET /salud responde sin token", async () => {
  const r = await api()(new Request("http://localhost/salud"));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, servicio: "importacion-ia", modeloConfigurado: true });
});

test("sin token → 401", async () => {
  const r = await api()(await postLectura({ tipo: "clientes", archivo: archivoCsv() }, null));
  assert.equal(r.status, 401);
});

test("token equivocado → 401", async () => {
  const r = await api()(await postLectura({ tipo: "clientes", archivo: archivoCsv() }, "otro-token-cualquiera!"));
  assert.equal(r.status, 401);
});

test("tipo inválido → 400", async () => {
  const r = await api()(await postLectura({ tipo: "facturas", archivo: archivoCsv() }));
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { ok: false, error: "Tipo de carga inválido." });
});

test("lectura correcta → 200 con el CSV (zona normalizada)", async () => {
  const r = await api()(await postLectura({ tipo: "clientes", archivo: archivoCsv() }));
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.equal(cuerpo.ok, true);
  assert.equal(cuerpo.total, 1);
  assert.match(cuerpo.csv, /Pulpería La Esperanza,,,,Centro,pulperia,,/);
});

test("falla del proveedor → status y mensaje de la falla", async () => {
  const modeloSaturado: ModeloIA = { extraer: () => Promise.reject(new FallaLectura("limite")) };
  const r = await api(modeloSaturado)(await postLectura({ tipo: "clientes", archivo: archivoCsv() }));
  assert.equal(r.status, 429);
  assert.equal((await r.json()).ok, false);
});

test("ruta desconocida → 404", async () => {
  const r = await api()(new Request("http://localhost/otra"));
  assert.equal(r.status, 404);
});

test("tipo auto → 200 con las cargas separadas por tipo", async () => {
  const filaCliente = JSON.parse((await modeloOk.extraer({} as never) as { json: string }).json).filas[0];
  const modeloAuto: ModeloIA = {
    extraer: async () => ({
      estado: "completa",
      json: JSON.stringify({ productos: [], clientes: [filaCliente], usuarios: [], avisos: [] }),
    }),
  };
  const r = await api(modeloAuto)(await postLectura({ tipo: "auto", archivo: archivoCsv() }));
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.equal(cuerpo.ok, true);
  assert.deepEqual(
    cuerpo.cargas.map((c: { tipo: string; total: number }) => [c.tipo, c.total]),
    [["clientes", 1]],
  );
});
