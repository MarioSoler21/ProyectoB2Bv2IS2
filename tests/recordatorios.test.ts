import { test } from "node:test";
import assert from "node:assert/strict";

import {
  enviarRecordatorios,
  horaLocal,
  type EnviadorMensajes,
  type EstadoEnvio,
  type RecordatoriosRepository,
} from "../lib/aplicacion/enviar-recordatorios";
import {
  aTextoSms,
  armarMensaje,
  decidirRecordatorio,
  esHoraDeEnviar,
  leTocaPedirHoy,
  normalizarTelefono,
  segmentosSms,
  type ClienteRecordatorio,
} from "../lib/domain/recordatorio";
import { canalDesdeEntorno, mensajeroDesdeEntorno, mensajeroTwilio } from "../lib/infra/mensajeria-twilio";

// 2026-12-10 es jueves (día 4).
const HOY = "2026-12-10";
const JUEVES = 4;
// 14:30 en Honduras (UTC-6).
const A_LAS_DOS = new Date("2026-12-10T20:30:00Z");

test("teléfono: formatos de Honduras pasan a +504", () => {
  assert.equal(normalizarTelefono("9999-0000"), "+50499990000");
  assert.equal(normalizarTelefono(" 3311 2233 "), "+50433112233");
  assert.equal(normalizarTelefono("+504 8877-6655"), "+50488776655");
  assert.equal(normalizarTelefono("504-7766-5544"), "+50477665544");
});

test("teléfono: fijos, vacíos y basura no reciben SMS", () => {
  assert.equal(normalizarTelefono("2233-4455"), null); // fijo
  assert.equal(normalizarTelefono(""), null);
  assert.equal(normalizarTelefono(null), null);
  assert.equal(normalizarTelefono("pendiente"), null);
  assert.equal(normalizarTelefono("12345"), null);
});

test("teléfono: número de otro país con + se respeta", () => {
  assert.equal(normalizarTelefono("+1 (305) 555-0100"), "+13055550100");
});

test("le toca pedir hoy si tiene plantilla para hoy", () => {
  assert.equal(leTocaPedirHoy(HOY, new Set([JUEVES]), []), true);
  assert.equal(leTocaPedirHoy(HOY, new Set([1]), []), false);
});

test("le toca pedir hoy si pidió al menos 2 jueves distintos", () => {
  assert.equal(leTocaPedirHoy(HOY, new Set(), ["2026-12-03", "2026-11-26"]), true);
  // Dos pedidos el mismo jueves cuentan como uno.
  assert.equal(leTocaPedirHoy(HOY, new Set(), ["2026-12-03", "2026-12-03"]), false);
  // Pedidos de otros días no cuentan.
  assert.equal(leTocaPedirHoy(HOY, new Set(), ["2026-12-07", "2026-11-30"]), false);
});

test("solo se envía desde la hora elegida y hasta las 19 h", () => {
  assert.equal(esHoraDeEnviar(13, 14), false);
  assert.equal(esHoraDeEnviar(14, 14), true);
  assert.equal(esHoraDeEnviar(19, 14), true);
  assert.equal(esHoraDeEnviar(20, 14), false);
  assert.equal(horaLocal(A_LAS_DOS), 14);
});

test("el mensaje reemplaza los datos, agrega el enlace y por SMS quita tildes caras", () => {
  const datos = { negocio: "Ferretería Uno", contacto: "Ana", empresa: "Distribuidora Sol", enlace: "https://x.app/p/1" };
  assert.equal(
    armarMensaje(null, datos, "sms"),
    "Hola Ferreteria Uno, hoy es tu dia de pedido con Distribuidora Sol. Haz tu pedido aqui: https://x.app/p/1",
  );
  // Por WhatsApp (el canal por defecto) el texto queda con sus tildes.
  assert.equal(
    armarMensaje(null, datos),
    "Hola Ferretería Uno, hoy es tu día de pedido con Distribuidora Sol. Haz tu pedido aquí: https://x.app/p/1",
  );
  assert.equal(armarMensaje("Hola {contacto}, te esperamos", datos), "Hola Ana, te esperamos https://x.app/p/1");
  // é y ñ existen en GSM-7 y se mantienen; ó no.
  assert.equal(aTextoSms("Mañana José Ramón"), "Mañana José Ramon");
});

test("cuenta los SMS que se cobran", () => {
  assert.deepEqual(segmentosSms("a".repeat(160)), { segmentos: 1, caracteres: 160, unicode: false });
  assert.equal(segmentosSms("a".repeat(161)).segmentos, 2);
  assert.equal(segmentosSms("día").unicode, true);
  assert.equal(segmentosSms("ñandu").unicode, false);
  assert.equal(segmentosSms("€").caracteres, 2);
});

function cliente(parcial: Partial<ClienteRecordatorio> = {}): ClienteRecordatorio {
  return {
    id: 1,
    negocio: "Ferretería Uno",
    contacto: null,
    telefono: "9999-0000",
    token: "tok1",
    recibirRecordatorios: true,
    diasPlantilla: new Set([JUEVES]),
    diasDePedido: [],
    yaAvisadoHoy: false,
    ...parcial,
  };
}

test("decide a quién avisar y por qué no a los demás", () => {
  assert.deepEqual(decidirRecordatorio(cliente(), HOY), { enviar: true, telefono: "+50499990000" });
  assert.deepEqual(decidirRecordatorio(cliente({ diasDePedido: [HOY] }), HOY), { enviar: false, motivo: "ya_pidio" });
  assert.deepEqual(decidirRecordatorio(cliente({ diasPlantilla: new Set() }), HOY), { enviar: false, motivo: "no_le_toca" });
  assert.deepEqual(decidirRecordatorio(cliente({ telefono: "2233-4455" }), HOY), { enviar: false, motivo: "sin_telefono" });
  assert.deepEqual(decidirRecordatorio(cliente({ recibirRecordatorios: false }), HOY), { enviar: false, motivo: "no_quiere" });
  assert.deepEqual(decidirRecordatorio(cliente({ yaAvisadoHoy: true }), HOY), { enviar: false, motivo: "ya_avisado" });
});

function repoEnMemoria(clientes: ClienteRecordatorio[], hora: number | null = 14) {
  const reservas = new Map<string, number>();
  const completados: { id: number; estado: EstadoEnvio; error?: string }[] = [];
  const repo: RecordatoriosRepository = {
    async empresasConRecordatorios() {
      return [{ tenantId: 7, empresa: "Distribuidora Sol", hora, mensaje: null }];
    },
    async clientes() {
      return clientes;
    },
    async reservar(tenantId, clienteId, fecha) {
      const clave = `${tenantId}-${clienteId}-${fecha}`;
      if (reservas.has(clave)) return null;
      reservas.set(clave, reservas.size + 1);
      return reservas.size;
    },
    async completar(id, estado, detalle) {
      completados.push({ id, estado, error: detalle.error });
    },
  };
  return { repo, completados };
}

function mensajeroFalso(simulado = false, falla = false) {
  const enviados: { destino: string; texto: string }[] = [];
  const mensajero: EnviadorMensajes = {
    simulado,
    canal: "whatsapp",
    async enviar(destino, texto) {
      enviados.push({ destino, texto });
      return falla ? { ok: false, error: "rechazado" } : { ok: true, id: `SM${enviados.length}` };
    },
  };
  return { mensajero, enviados };
}

const enlacePortal = (token: string) => `https://www.pedidly.app/pedidos/${token}/cliente`;

test("caso de uso: avisa solo a quien le toca y no pidió", async () => {
  const { repo, completados } = repoEnMemoria([
    cliente({ id: 1 }),
    cliente({ id: 2, diasDePedido: [HOY] }),
    cliente({ id: 3, telefono: null }),
  ]);
  const { mensajero, enviados } = mensajeroFalso();
  const resumen = await enviarRecordatorios({ repo, mensajero, enlacePortal }, A_LAS_DOS);

  assert.equal(resumen.enviados, 1);
  assert.deepEqual(resumen.omitidos, { ya_pidio: 1, sin_telefono: 1 });
  assert.equal(enviados[0].destino, "+50499990000");
  assert.ok(enviados[0].texto.includes("https://www.pedidly.app/pedidos/tok1/cliente"));
  assert.deepEqual(completados, [{ id: 1, estado: "enviado", error: undefined }]);
});

test("caso de uso: una segunda corrida el mismo día no repite el SMS", async () => {
  const { repo } = repoEnMemoria([cliente()]);
  const { mensajero, enviados } = mensajeroFalso();
  await enviarRecordatorios({ repo, mensajero, enlacePortal }, A_LAS_DOS);
  const segunda = await enviarRecordatorios({ repo, mensajero, enlacePortal }, A_LAS_DOS);
  assert.equal(enviados.length, 1);
  assert.equal(segunda.omitidos.ya_avisado, 1);
});

test("caso de uso: antes de la hora elegida no manda nada", async () => {
  const { repo } = repoEnMemoria([cliente()], 16);
  const { mensajero, enviados } = mensajeroFalso();
  const resumen = await enviarRecordatorios({ repo, mensajero, enlacePortal }, A_LAS_DOS);
  assert.equal(resumen.empresas, 0);
  assert.equal(enviados.length, 0);
});

test("caso de uso: registra fallidos y simulados", async () => {
  const fallido = repoEnMemoria([cliente()]);
  const r1 = await enviarRecordatorios({ repo: fallido.repo, mensajero: mensajeroFalso(false, true).mensajero, enlacePortal }, A_LAS_DOS);
  assert.equal(r1.fallidos, 1);
  assert.equal(fallido.completados[0].estado, "fallido");

  const simulado = repoEnMemoria([cliente()]);
  const r2 = await enviarRecordatorios({ repo: simulado.repo, mensajero: mensajeroFalso(true).mensajero, enlacePortal }, A_LAS_DOS);
  assert.equal(r2.simulados, 1);
  assert.equal(simulado.completados[0].estado, "simulado");
});

test("Twilio por WhatsApp: antepone whatsapp: a los dos números", async () => {
  const pedidos: { url: string; init: RequestInit }[] = [];
  const fetchFalso = (async (url: string, init: RequestInit) => {
    pedidos.push({ url, init });
    return new Response(JSON.stringify({ sid: "SM123" }), { status: 201 });
  }) as unknown as typeof fetch;

  const wa = mensajeroTwilio({ accountSid: "AC1", authToken: "secreto", from: "+14155238886" }, fetchFalso);
  assert.equal(wa.canal, "whatsapp");
  assert.deepEqual(await wa.enviar("+50499990000", "Hola"), { ok: true, id: "SM123" });

  const [{ url, init }] = pedidos;
  assert.equal(url, "https://api.twilio.com/2010-04-01/Accounts/AC1/Messages.json");
  const cuerpo = init.body as URLSearchParams;
  assert.equal(cuerpo.get("To"), "whatsapp:+50499990000");
  assert.equal(cuerpo.get("From"), "whatsapp:+14155238886");
  assert.equal((init.headers as Record<string, string>).authorization, `Basic ${Buffer.from("AC1:secreto").toString("base64")}`);
});

test("Twilio por WhatsApp con plantilla: manda ContentSid y las variables, sin Body", async () => {
  let cuerpo: URLSearchParams | undefined;
  const fetchFalso = (async (_url: string, init: RequestInit) => {
    cuerpo = init.body as URLSearchParams;
    return new Response(JSON.stringify({ sid: "SM7" }), { status: 201 });
  }) as unknown as typeof fetch;
  const wa = mensajeroTwilio({ accountSid: "AC1", authToken: "x", from: "+17372508034", contentSid: "HX123" }, fetchFalso);
  const datos = { negocio: "Ferretería Uno", empresa: "Distribuidora Sol", enlace: "https://x.app/p/1" };
  assert.deepEqual(await wa.enviar("+50499990000", "texto libre", datos), { ok: true, id: "SM7" });
  assert.equal(cuerpo?.get("ContentSid"), "HX123");
  assert.deepEqual(JSON.parse(cuerpo?.get("ContentVariables") ?? "{}"), { 1: "Ferretería Uno", 2: "Distribuidora Sol", 3: "https://x.app/p/1" });
  assert.equal(cuerpo?.get("Body"), null);
});

test("Twilio por SMS: los números van tal cual", async () => {
  let cuerpo: URLSearchParams | undefined;
  const fetchFalso = (async (_url: string, init: RequestInit) => {
    cuerpo = init.body as URLSearchParams;
    return new Response(JSON.stringify({ sid: "SM9" }), { status: 201 });
  }) as unknown as typeof fetch;
  const sms = mensajeroTwilio({ accountSid: "AC1", authToken: "x", from: "+15550001111", canal: "sms" }, fetchFalso);
  await sms.enviar("+50499990000", "Hola");
  assert.equal(cuerpo?.get("To"), "+50499990000");
  assert.equal(cuerpo?.get("From"), "+15550001111");
});

test("Twilio: un rechazo vuelve como error legible", async () => {
  const fetchFalso = (async () =>
    new Response(JSON.stringify({ code: 21211, message: "Invalid 'To' Phone Number" }), { status: 400 })) as unknown as typeof fetch;
  const wa = mensajeroTwilio({ accountSid: "AC1", authToken: "x", from: "+1" }, fetchFalso);
  assert.deepEqual(await wa.enviar("+504", "Hola"), { ok: false, error: "Twilio 400 (21211): Invalid 'To' Phone Number" });
});

test("sin credenciales de Twilio el enviador es simulado; el canal por defecto es WhatsApp", () => {
  assert.equal(mensajeroDesdeEntorno({}).simulado, true);
  assert.equal(mensajeroDesdeEntorno({ TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "x" }).simulado, true);
  assert.equal(
    mensajeroDesdeEntorno({ TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "x", TWILIO_FROM: "+1" }).simulado,
    false,
  );
  assert.equal(canalDesdeEntorno({}), "whatsapp");
  assert.equal(canalDesdeEntorno({ RECORDATORIOS_CANAL: "SMS" }), "sms");
  assert.equal(mensajeroDesdeEntorno({ RECORDATORIOS_CANAL: "sms" }).canal, "sms");
});
