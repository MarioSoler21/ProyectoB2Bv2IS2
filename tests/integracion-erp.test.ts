import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

import {
  sincronizarConexion,
  sincronizarTodas,
  type ConexionGuardada,
  type IntegracionErpRepository,
  type ResultadoSincronizacion,
} from "../lib/aplicacion/sincronizar-erp";
import { enLotes, normalizarProductos, unidadPedidly, type FilaSincronizacion } from "../lib/domain/erp";
import { cifrar, claveDesdeEntorno, contextoTenant, descifrar } from "../lib/infra/cifrado";
import { abrirConexion, crearConector } from "../lib/infra/erp";
import { elegirCompania } from "../lib/infra/erp/business-central";
import { configBcSchema, configOdooSchema, configSapSchema, hostPermitido } from "../lib/validation/erp";

// --- fetch falso -------------------------------------------------------------

type Llamada = { url: string; init?: RequestInit };

function fetchFalso(responder: (url: string, init?: RequestInit) => Response) {
  const llamadas: Llamada[] = [];
  const f = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada);
    llamadas.push({ url, init });
    return responder(url, init);
  }) as typeof fetch;
  return { f, llamadas };
}

const json = (cuerpo: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", ...headers } });

const cuerpo = (init?: RequestInit) => JSON.parse(String(init?.body ?? "{}"));

// --- cifrado -----------------------------------------------------------------

test("cifrado: ida y vuelta, y atado al tenant", () => {
  const clave = randomBytes(32);
  const c = cifrar('{"apiKey":"secreta"}', contextoTenant(7), clave);
  assert.ok(c.startsWith("v1."));
  assert.ok(!c.includes("secreta"));
  assert.equal(descifrar(c, contextoTenant(7), clave), '{"apiKey":"secreta"}');
  // Copiado a otra empresa, o con otra clave, no se descifra.
  assert.throws(() => descifrar(c, contextoTenant(8), clave));
  assert.throws(() => descifrar(c, contextoTenant(7), randomBytes(32)));
  // Dos cifrados del mismo texto son distintos (IV aleatorio).
  assert.notEqual(cifrar("x", "t", clave), cifrar("x", "t", clave));
});

test("cifrado: alterar el texto cifrado se detecta", () => {
  const clave = randomBytes(32);
  const [v, iv, tag, datos] = cifrar("hola mundo", "tenant:1", clave).split(".");
  const otro = Buffer.from(datos, "base64url");
  otro[0] ^= 1;
  assert.throws(() => descifrar([v, iv, tag, otro.toString("base64url")].join("."), "tenant:1", clave));
});

test("cifrado: la clave debe ser de 32 bytes en base64", () => {
  assert.throws(() => claveDesdeEntorno(undefined));
  assert.throws(() => claveDesdeEntorno("corta"));
  assert.equal(claveDesdeEntorno(randomBytes(32).toString("base64")).length, 32);
});

// --- dominio -----------------------------------------------------------------

test("unidadPedidly traduce nombres comunes de los ERP", () => {
  assert.equal(unidadPedidly("UN"), "unidad");
  assert.equal(unidadPedidly("Units"), "unidad");
  assert.equal(unidadPedidly("CAJA"), "caja");
  assert.equal(unidadPedidly("Kg"), "kg");
  assert.equal(unidadPedidly("Litros"), "litro");
  assert.equal(unidadPedidly("lbs"), "libra");
  assert.equal(unidadPedidly("PALLET"), "unidad");
  assert.equal(unidadPedidly(null), "unidad");
});

test("normalizarProductos descarta sin código, sin nombre y repetidos; limpia números", () => {
  const { filas, descartados } = normalizarProductos([
    { sku: " A1 ", nombre: " Arroz ", unidad: "Saco", precio: 10.456, stock: -3, activo: true },
    { sku: "a1", nombre: "Repetido", activo: true },
    { sku: "", nombre: "Sin código", activo: true },
    { sku: "B2", nombre: "  ", activo: true },
    { sku: "C3", nombre: "Café", categoria: "  ", precio: null, stock: null, activo: false },
  ]);
  assert.deepEqual(filas, [
    { sku: "A1", nombre: "Arroz", categoria: null, unidad_medida: "saco", precio: 10.46, stock: 0, activo: true },
    { sku: "C3", nombre: "Café", categoria: null, unidad_medida: "unidad", precio: null, stock: null, activo: false },
  ]);
  assert.deepEqual(
    descartados.map((d) => d.motivo),
    ["repetido", "sin_codigo", "sin_nombre"],
  );
});

test("enLotes parte la lista", () => {
  assert.deepEqual(enLotes([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(enLotes([], 3), []);
});

// --- validación --------------------------------------------------------------

test("las direcciones de ERP deben ser https públicas", () => {
  assert.equal(hostPermitido("sap.empresa.com"), true);
  assert.equal(hostPermitido("8.8.8.8"), true);
  for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "192.168.1.10", "172.20.0.1", "169.254.169.254", "srv.local", "[::1]"]) {
    assert.equal(hostPermitido(h), false, h);
  }
  assert.equal(configSapSchema.safeParse({ url: "http://sap.empresa.com/b1s/v2", baseDatos: "X" }).success, false);
  assert.equal(configSapSchema.safeParse({ url: "https://user:pw@sap.empresa.com", baseDatos: "X" }).success, false);
  const ok = configSapSchema.parse({ url: "https://sap.empresa.com:50000/b1s/v2/", baseDatos: "SBO", listaPrecios: "" });
  assert.deepEqual(ok, { url: "https://sap.empresa.com:50000/b1s/v2", baseDatos: "SBO", listaPrecios: undefined });
  // Lo guardado (sin opcionales) se vuelve a validar sin problema.
  assert.ok(configSapSchema.parse(JSON.parse(JSON.stringify(ok))));
  assert.equal(configOdooSchema.safeParse({ url: "https://x.odoo.com", baseDatos: "x", api: "soap" }).success, false);
  assert.equal(configBcSchema.safeParse({ tenant: "empresa.com/../x", entorno: "production" }).success, false);
});

// --- SAP Business One --------------------------------------------------------

test("SAP B1: login con cookies, paginado, grupos, lista de precios y logout", async () => {
  const items = [
    { ItemCode: "A1", ItemName: "Arroz", ItemsGroupCode: 100, SalesUnit: "SACO", SalesItem: "tYES", Valid: "tYES", Frozen: "tNO", QuantityOnStock: 40, ItemPrices: [{ PriceList: 1, Price: 9 }, { PriceList: 2, Price: 12.5 }] },
    { ItemCode: "S1", ItemName: "Servicio", SalesItem: "tNO", Valid: "tYES", Frozen: "tNO" },
    { ItemCode: "F1", ItemName: "Frijol", ItemsGroupCode: 999, SalesUnit: "LB", SalesItem: "tYES", Valid: "tYES", Frozen: "tYES", QuantityOnStock: 5, ItemPrices: [] },
  ];
  const { f, llamadas } = fetchFalso((url, init) => {
    if (url.endsWith("/Login")) {
      const h = new Headers({ "Content-Type": "application/json" });
      h.append("Set-Cookie", "B1SESSION=abc; path=/b1s/v2; Secure; HttpOnly");
      h.append("Set-Cookie", "ROUTEID=.node1; path=/b1s");
      return new Response(JSON.stringify({ SessionId: "abc", SessionTimeout: 30 }), { headers: h });
    }
    if (url.endsWith("/Logout")) return new Response(null, { status: 204 });
    assert.equal(new Headers(init?.headers).get("Cookie"), "B1SESSION=abc; ROUTEID=.node1");
    const skip = Number(new URL(url).searchParams.get("$skip"));
    if (url.includes("/ItemGroups")) return json({ value: skip === 0 ? [{ Number: 100, GroupName: "Granos" }] : [] });
    // Página de 2 (como si el servidor limitara), luego 1, luego vacía.
    return json({ value: items.slice(skip, skip + 2) });
  });

  const conector = crearConector(
    "sap_b1",
    { url: "https://sap.empresa.com:50000/b1s/v2", baseDatos: "SBODEMO", listaPrecios: "2" },
    { usuario: "manager", contrasena: "pw" },
    f,
  );
  const productos = await conector.productos();

  assert.deepEqual(cuerpo(llamadas[0].init), { CompanyDB: "SBODEMO", UserName: "manager", Password: "pw" });
  assert.ok(llamadas.some((l) => l.url.includes("ItemPrices")));
  assert.ok(llamadas.at(-1)!.url.endsWith("/Logout"));
  assert.deepEqual(productos, [
    { sku: "A1", nombre: "Arroz", categoria: "Granos", unidad: "SACO", precio: 12.5, stock: 40, activo: true },
    { sku: "F1", nombre: "Frijol", categoria: null, unidad: "LB", precio: null, stock: 5, activo: false },
  ]);
});

test("SAP B1: credenciales malas dan un error claro y no se piden artículos", async () => {
  const { f, llamadas } = fetchFalso(() => json({ error: { code: 100000027, message: "Login failed" } }, 401));
  const conector = crearConector("sap_b1", { url: "https://sap.empresa.com/b1s/v2", baseDatos: "X" }, { usuario: "u", contrasena: "mal" }, f);
  await assert.rejects(conector.probar(), /401.*credenciales/);
  assert.equal(llamadas.length, 1);
});

// --- Odoo --------------------------------------------------------------------

const productosOdoo = [
  { default_code: "A1", name: "Arroz", list_price: 10, qty_available: 7, uom_id: [1, "Units"], categ_id: [3, "All / Granos"], active: true },
  { default_code: false, name: "Sin referencia", list_price: 1, qty_available: 0, uom_id: [1, "Units"], categ_id: false, active: true },
];

test("Odoo JSON-2: bearer, base de datos en cabecera, argumentos por nombre", async () => {
  const { f, llamadas } = fetchFalso(() => json(productosOdoo));
  const conector = crearConector("odoo", { url: "https://empresa.odoo.com", baseDatos: "empresa", api: "json2" }, { apiKey: "k" }, f);
  const productos = await conector.productos();

  const { url, init } = llamadas[0];
  assert.equal(url, "https://empresa.odoo.com/json/2/product.product/search_read");
  const h = new Headers(init?.headers);
  assert.equal(h.get("Authorization"), "bearer k");
  assert.equal(h.get("X-Odoo-Database"), "empresa");
  const b = cuerpo(init);
  assert.deepEqual(b.domain[0], ["sale_ok", "=", true]);
  assert.equal(b.offset, 0);
  assert.ok(b.fields.includes("qty_available"));
  assert.deepEqual(productos[0], { sku: "A1", nombre: "Arroz", categoria: "Granos", unidad: "Units", precio: 10, stock: 7, activo: true });
  assert.equal(productos[1].sku, "");
});

test("Odoo JSON-RPC: authenticate y luego execute_kw con el uid", async () => {
  const { f, llamadas } = fetchFalso((_url, init) => {
    const p = cuerpo(init).params;
    if (p.service === "common") return json({ jsonrpc: "2.0", id: 1, result: 42 });
    return json({ jsonrpc: "2.0", id: 2, result: productosOdoo });
  });
  const conector = crearConector(
    "odoo",
    { url: "https://odoo.empresa.com", baseDatos: "prod", api: "jsonrpc", usuario: "admin@empresa.com" },
    { apiKey: "k" },
    f,
  );
  assert.equal((await conector.productos()).length, 2);
  assert.deepEqual(cuerpo(llamadas[0].init).params, { service: "common", method: "authenticate", args: ["prod", "admin@empresa.com", "k", {}] });
  const args = cuerpo(llamadas[1].init).params.args;
  assert.deepEqual(args.slice(0, 5), ["prod", 42, "k", "product.product", "search_read"]);
});

test("Odoo JSON-RPC: usuario o clave rechazados", async () => {
  const { f } = fetchFalso(() => json({ jsonrpc: "2.0", id: 1, result: false }));
  const conector = crearConector("odoo", { url: "https://o.com", baseDatos: "d", api: "jsonrpc", usuario: "u" }, { apiKey: "k" }, f);
  await assert.rejects(conector.probar(), /rechazó el usuario/);
});

// --- Business Central --------------------------------------------------------

test("Business Central: token, compañía, categorías y paginado con nextLink", async () => {
  const base = "https://api.businesscentral.dynamics.com/v2.0/empresa.com/production/api/v2.0";
  const { f, llamadas } = fetchFalso((url) => {
    if (url.startsWith("https://login.microsoftonline.com/")) return json({ access_token: "tok", expires_in: 3600 });
    if (url.includes("/companies?")) return json({ value: [{ id: "c-1", name: "CRONUS", displayName: "Cronus" }] });
    if (url.includes("/itemCategories")) return json({ value: [{ code: "BEB", displayName: "Bebidas" }] });
    if (url.includes("pagina2")) {
      return json({ value: [{ number: "S-1", displayName: "Flete", type: "Service", blocked: false }] });
    }
    return json({
      value: [
        { number: "1000", displayName: "Agua", type: "Inventory", itemCategoryCode: "BEB", blocked: false, baseUnitOfMeasureCode: "CAJA", unitPrice: 5, inventory: 30 },
        { number: "2000", displayName: "Bolsa", type: "Non-Inventory", itemCategoryCode: "OTR", blocked: true, baseUnitOfMeasureCode: "PCS", unitPrice: 1, inventory: 0 },
      ],
      "@odata.nextLink": `${base}/companies(c-1)/items?pagina2`,
    });
  });
  const conector = crearConector(
    "business_central",
    { tenant: "empresa.com", entorno: "production" },
    { clientId: "id", clientSecret: "sec" },
    f,
  );
  const productos = await conector.productos();

  const token = llamadas[0];
  assert.equal(token.url, "https://login.microsoftonline.com/empresa.com/oauth2/v2.0/token");
  const form = new URLSearchParams(String(token.init?.body));
  assert.equal(form.get("grant_type"), "client_credentials");
  assert.equal(form.get("scope"), "https://api.businesscentral.dynamics.com/.default");
  assert.ok(llamadas.slice(1).every((l) => new Headers(l.init?.headers).get("Authorization") === "Bearer tok"));
  // Un solo token para toda la corrida.
  assert.equal(llamadas.filter((l) => l.url.includes("login.microsoftonline")).length, 1);

  assert.deepEqual(productos, [
    { sku: "1000", nombre: "Agua", categoria: "Bebidas", unidad: "CAJA", precio: 5, stock: 30, activo: true },
    { sku: "2000", nombre: "Bolsa", categoria: "OTR", unidad: "PCS", precio: 1, stock: null, activo: false },
  ]);
});

test("Business Central: no sigue enlaces de paginado fuera de su API", async () => {
  const { f } = fetchFalso((url) => {
    if (url.includes("login.microsoftonline")) return json({ access_token: "tok" });
    if (url.includes("/companies?")) return json({ value: [{ id: "c-1", name: "A" }] });
    if (url.includes("/itemCategories")) return json({ value: [] });
    return json({ value: [], "@odata.nextLink": "https://otro-sitio.com/robar" });
  });
  const conector = crearConector("business_central", { tenant: "t", entorno: "production" }, { clientId: "i", clientSecret: "s" }, f);
  await assert.rejects(conector.productos(), /paginado inesperado/);
});

test("Business Central: elegir compañía", () => {
  const cs = [{ id: "1", name: "CRONUS", displayName: "Cronus SA" }, { id: "2", name: "OTRA" }];
  assert.equal(elegirCompania(cs, "cronus sa").id, "1");
  assert.equal(elegirCompania(cs, "2").id, "2");
  assert.throws(() => elegirCompania(cs, undefined), /varias compañías/);
  assert.throws(() => elegirCompania(cs, "nada"), /No se encontró/);
  assert.equal(elegirCompania([cs[0]], undefined).id, "1");
});

test("reintenta ante 429 (demasiados pedidos)", async () => {
  let n = 0;
  const { f } = fetchFalso(() => (++n === 1 ? new Response("", { status: 429, headers: { "Retry-After": "0" } }) : json([])));
  const conector = crearConector("odoo", { url: "https://o.com", baseDatos: "d", api: "json2" }, { apiKey: "k" }, f);
  await conector.probar();
  assert.equal(n, 2);
});

// --- caso de uso -------------------------------------------------------------

function repoEnMemoria(conexiones: ConexionGuardada[] = []) {
  const lotes: FilaSincronizacion[][] = [];
  const resultados: { tenantId: number; resultado: ResultadoSincronizacion }[] = [];
  const repo: IntegracionErpRepository = {
    conexionesActivas: async () => conexiones,
    guardarLote: async (_t, filas) => {
      lotes.push(filas);
      return { creados: filas.length, actualizados: 0, categorias_creadas: 0, stock_ajustados: filas.filter((f) => f.stock !== null).length };
    },
    registrarResultado: async (tenantId, resultado) => {
      resultados.push({ tenantId, resultado });
    },
  };
  return { repo, lotes, resultados };
}

const conexion = (tenantId: number): ConexionGuardada => ({ tenantId, proveedor: "odoo", config: {}, credenciales: "x" });

test("sincronizarConexion guarda en lotes y registra el resumen", async () => {
  const { repo, lotes, resultados } = repoEnMemoria();
  const productos = Array.from({ length: 1201 }, (_, i) => ({ sku: `S${i}`, nombre: `P${i}`, stock: i, activo: true }));
  productos.push({ sku: "", nombre: "malo", stock: 0, activo: true });
  const r = await sincronizarConexion(conexion(1), {
    repo,
    abrir: () => ({ probar: async () => "", productos: async () => productos }),
  });
  assert.equal(r.ok, true);
  assert.deepEqual(lotes.map((l) => l.length), [500, 500, 201]);
  assert.deepEqual(r.ok && r.resumen, { creados: 1201, actualizados: 0, categorias_creadas: 0, stock_ajustados: 1201, recibidos: 1202, descartados: 1 });
  assert.equal(resultados[0].resultado.ok, true);
});

test("sincronizarConexion: error del ERP o catálogo vacío no toca productos y queda registrado", async () => {
  const { repo, lotes, resultados } = repoEnMemoria();
  const fallo = await sincronizarConexion(conexion(1), {
    repo,
    abrir: () => ({ probar: async () => "", productos: async () => { throw new Error("Odoo respondió 401"); } }),
  });
  const vacio = await sincronizarConexion(conexion(2), {
    repo,
    abrir: () => ({ probar: async () => "", productos: async () => [] }),
  });
  assert.deepEqual(fallo, { ok: false, error: "Odoo respondió 401" });
  assert.equal(vacio.ok, false);
  assert.equal(lotes.length, 0);
  assert.deepEqual(resultados.map((r) => r.resultado.ok), [false, false]);
});

test("sincronizarTodas sigue si una empresa falla y respeta el presupuesto de tiempo", async () => {
  const { repo } = repoEnMemoria([conexion(1), conexion(2), conexion(3)]);
  let reloj = 0;
  const r = await sincronizarTodas(
    {
      repo,
      abrir: (c) => ({
        probar: async () => "",
        productos: async () => {
          reloj += 10;
          if (c.tenantId === 1) throw new Error("caído");
          return [{ sku: "A", nombre: "A", activo: true }];
        },
      }),
    },
    15,
    () => reloj,
  );
  assert.deepEqual(r, { empresas: 3, correctas: 1, fallidas: 1, pendientes: 1 });
});

test("abrirConexion descifra con el tenant de la conexión", async () => {
  const anterior = process.env.ERP_CREDENCIALES_CLAVE;
  process.env.ERP_CREDENCIALES_CLAVE = randomBytes(32).toString("base64");
  try {
    const credenciales = cifrar(JSON.stringify({ apiKey: "k" }), contextoTenant(5));
    const { f, llamadas } = fetchFalso(() => json([]));
    const c = abrirConexion({ tenantId: 5, proveedor: "odoo", config: { url: "https://o.com", baseDatos: "d", api: "json2" }, credenciales }, f);
    await c.probar();
    assert.equal(new Headers(llamadas[0].init?.headers).get("Authorization"), "bearer k");
    // Las credenciales de la empresa 5 no abren la conexión de la empresa 6.
    assert.throws(() => abrirConexion({ tenantId: 6, proveedor: "odoo", config: {}, credenciales }, f));
  } finally {
    if (anterior === undefined) delete process.env.ERP_CREDENCIALES_CLAVE;
    else process.env.ERP_CREDENCIALES_CLAVE = anterior;
  }
});
