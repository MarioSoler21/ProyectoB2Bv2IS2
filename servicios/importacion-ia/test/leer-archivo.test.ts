/**
 * Caso de uso + dominio con dobles en memoria: sin Gemini, sin red, sin
 * archivos reales. Correr: npm test (dentro de servicios/importacion-ia).
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { leerArchivo, leerArchivoAuto, MAX_BYTES } from "../src/aplicacion/leer-archivo.ts";
import type { ConversorArchivos, ModeloIA, RespuestaModelo } from "../src/aplicacion/puertos.ts";
import { FallaLectura } from "../src/dominio/errores.ts";
import { normalizarZona, skuDesdeNombre } from "../src/dominio/filas.ts";

const conversorTexto: ConversorArchivos = {
  convertir: async () => ({ tipo: "texto", texto: "contenido de prueba" }),
};

/** Modelo falso: devuelve las respuestas en orden y cuenta cuántas veces lo llamaron. */
function modeloFalso(...respuestas: RespuestaModelo[]): ModeloIA & { llamadas: number } {
  const falso = {
    llamadas: 0,
    async extraer() {
      const r = respuestas[Math.min(falso.llamadas, respuestas.length - 1)];
      falso.llamadas++;
      return r;
    },
  };
  return falso;
}

const completa = (filas: Record<string, string>[], avisos: string[] = []): RespuestaModelo => ({
  estado: "completa",
  json: JSON.stringify({ filas, avisos }),
});

const producto = (cambios: Record<string, string> = {}) => ({
  sku: "ARZ-1",
  nombre: "Arroz 1 lb",
  categoria: "Granos",
  unidad_medida: "unidad",
  precio: "25.50",
  costo: "",
  stock: "",
  stock_minimo: "",
  imagen_url: "",
  ...cambios,
});

const archivo = { nombre: "lista.csv", bytes: new TextEncoder().encode("x") };

test("arma el CSV con las columnas del contrato", async () => {
  const r = await leerArchivo(
    { conversor: conversorTexto, modelo: modeloFalso(completa([producto()], ["Usé el precio mayorista."])) },
    { tipo: "productos", archivo },
  );

  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.total, 1);
  assert.deepEqual(r.csv.split("\r\n"), [
    "sku,nombre,categoria,unidad_medida,precio,costo,stock,stock_minimo,imagen_url",
    "ARZ-1,Arroz 1 lb,Granos,unidad,25.50,,,,",
  ]);
  assert.deepEqual(r.avisos, ["Usé el precio mayorista."]);
});

test("producto sin código → SKU generado desde el nombre, con aviso", async () => {
  const r = await leerArchivo(
    { conversor: conversorTexto, modelo: modeloFalso(completa([producto({ sku: "", nombre: "Café Molido 500g" })])) },
    { tipo: "productos", archivo },
  );

  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.match(r.csv, /CAFE-MOLIDO-500G/);
  assert.equal(r.avisos.length, 1);
});

test("nunca devuelve contraseñas aunque el modelo las traiga", async () => {
  const persona = { nombre: "Ana", email: "ana@x.com", rol: "vendedor", telefono: "", contrasena: "secreta123", pin: "" };
  const r = await leerArchivo(
    { conversor: conversorTexto, modelo: modeloFalso(completa([persona])) },
    { tipo: "usuarios", archivo },
  );

  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.doesNotMatch(r.csv, /secreta123/);
});

test("si la primera respuesta viene rota, reintenta una vez", async () => {
  const modelo = modeloFalso(completa([producto({ nombre: "Arroz\n1 lb" })]), completa([producto()]));
  const r = await leerArchivo({ conversor: conversorTexto, modelo }, { tipo: "productos", archivo });

  assert.equal(modelo.llamadas, 2);
  assert.equal(r.ok, true);
});

test("dos respuestas inválidas → falla respuesta_invalida", async () => {
  const modelo = modeloFalso({ estado: "completa", json: "{no es json" });
  await assert.rejects(
    leerArchivo({ conversor: conversorTexto, modelo }, { tipo: "productos", archivo }),
    (e: unknown) => e instanceof FallaLectura && e.codigo === "respuesta_invalida",
  );
  assert.equal(modelo.llamadas, 2);
});

test("sin espacio de salida → demasiadas_filas, sin reintentar", async () => {
  const modelo = modeloFalso({ estado: "max_tokens" });
  await assert.rejects(
    leerArchivo({ conversor: conversorTexto, modelo }, { tipo: "productos", archivo }),
    (e: unknown) => e instanceof FallaLectura && e.codigo === "demasiadas_filas",
  );
  assert.equal(modelo.llamadas, 1);
});

test("archivo de más de 10 MB → muy_pesado, sin llamar al modelo", async () => {
  const modelo = modeloFalso(completa([producto()]));
  await assert.rejects(
    leerArchivo(
      { conversor: conversorTexto, modelo },
      { tipo: "productos", archivo: { nombre: "grande.pdf", bytes: new Uint8Array(MAX_BYTES + 1) } },
    ),
    (e: unknown) => e instanceof FallaLectura && e.codigo === "muy_pesado",
  );
  assert.equal(modelo.llamadas, 0);
});

test("ninguna fila → error con el nombre de la carga", async () => {
  const r = await leerArchivo(
    { conversor: conversorTexto, modelo: modeloFalso(completa([])) },
    { tipo: "clientes", archivo },
  );
  assert.deepEqual(r, { ok: false, error: "No encontramos clientes en el archivo." });
});

test("normalizarZona unifica rutas y zonas", () => {
  assert.equal(normalizarZona("Ruta Centro"), "Centro");
  assert.equal(normalizarZona("zona   sur"), "Sur");
  assert.equal(normalizarZona("Ruta 1"), "Ruta 1");
  assert.equal(normalizarZona(""), "");
});

test("skuDesdeNombre es estable y sin tildes", () => {
  assert.equal(skuDesdeNombre("Azúcar Morena 2 lb"), "AZUCAR-MORENA-2-LB");
  assert.equal(skuDesdeNombre("Azúcar Morena 2 lb"), skuDesdeNombre("Azúcar Morena 2 lb"));
  assert.equal(skuDesdeNombre("¡!"), "PRODUCTO");
});

// ---------------------------------------------------------------------------
// Modo auto: el modelo reparte el archivo entre catálogo, clientes y equipo
// ---------------------------------------------------------------------------

const cliente = (nombre: string, zona = "") => ({
  nombre_negocio: nombre,
  nombre_contacto: "",
  telefono: "",
  direccion: "",
  zona,
  tipo_cliente: "pulperia",
  vendedor_email: "",
  notas: "",
});

const completaAuto = (partes: { productos?: object[]; clientes?: object[]; usuarios?: object[] }, avisos: string[] = []) =>
  ({
    estado: "completa",
    json: JSON.stringify({ productos: [], clientes: [], usuarios: [], avisos, ...partes }),
  }) satisfies RespuestaModelo;

test("auto: un CSV por cada tipo encontrado (equipo, catálogo, clientes) y sin los vacíos", async () => {
  const r = await leerArchivoAuto(
    {
      conversor: conversorTexto,
      modelo: modeloFalso(completaAuto({ productos: [producto()], clientes: [cliente("La Esperanza", "Ruta Centro")] })),
    },
    archivo,
  );

  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(
    r.cargas.map((c) => [c.tipo, c.total]),
    [
      ["productos", 1],
      ["clientes", 1],
    ],
  );
  assert.match(r.cargas[1].csv, /La Esperanza,,,,Centro,/);
});

test("auto: aplica las mismas reglas (SKU generado, sin contraseñas)", async () => {
  const persona = { nombre: "Ana", email: "ana@x.com", rol: "vendedor", telefono: "", contrasena: "secreta123", pin: "" };
  const r = await leerArchivoAuto(
    {
      conversor: conversorTexto,
      modelo: modeloFalso(completaAuto({ productos: [producto({ sku: "", nombre: "Café 500g" })], usuarios: [persona] })),
    },
    archivo,
  );

  assert.equal(r.ok, true);
  if (!r.ok) return;
  const csv = (tipo: string) => r.cargas.find((c) => c.tipo === tipo)?.csv ?? "";
  assert.match(csv("productos"), /CAFE-500G/);
  assert.doesNotMatch(csv("usuarios"), /secreta123/);
  assert.equal(r.avisos.length, 1);
});

test("auto: nada reconocible → error con la explicación del modelo", async () => {
  const r = await leerArchivoAuto(
    { conversor: conversorTexto, modelo: modeloFalso(completaAuto({}, ["Parece una factura, no una lista."])) },
    archivo,
  );
  assert.deepEqual(r, { ok: false, error: "Parece una factura, no una lista." });
});
