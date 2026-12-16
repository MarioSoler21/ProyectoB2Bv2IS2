import { test } from "node:test";
import assert from "node:assert/strict";

import {
  confirmarPedidoWhatsApp,
  type ConfirmacionesRepository,
  type PedidoParaConfirmar,
} from "../lib/aplicacion/confirmar-pedido-whatsapp";
import {
  enviarRecordatorios,
  type EnviadorSms,
  type EstadoEnvio,
  type PlantillaMensaje,
  type RecordatoriosRepository,
} from "../lib/aplicacion/enviar-recordatorios";
import { armarMensaje, type ClienteRecordatorio } from "../lib/domain/recordatorio";
import { MAX_LINEAS_CONFIRMACION, enlaceWhatsApp, mensajeConfirmacion, mensajePortal } from "../lib/domain/whatsapp";
import { enviadorWhatsAppDesdeEntorno, smsTwilio, whatsappSimulado } from "../lib/infra/sms-twilio";

// 2026-12-10 es jueves; 14:30 en Honduras (UTC-6).
const A_LAS_DOS = new Date("2026-12-10T20:30:00Z");
const enlacePortal = (token: string) => `https://www.pedidly.app/pedidos/${token}/cliente`;

test("wa.me: abre el chat del cliente con el texto codificado", () => {
  assert.equal(enlaceWhatsApp("9999-0000", "Hola Ana"), "https://wa.me/50499990000?text=Hola%20Ana");
  assert.equal(enlaceWhatsApp("+504 3311-2233", "a&b"), "https://wa.me/50433112233?text=a%26b");
});

test("wa.me: sin celular válido deja elegir el contacto", () => {
  assert.equal(enlaceWhatsApp(null, "Hola"), "https://wa.me/?text=Hola");
  assert.equal(enlaceWhatsApp("2233-4455", "Hola"), "https://wa.me/?text=Hola"); // fijo
});

test("mensaje del portal: lleva negocio, empresa y enlace", () => {
  const texto = mensajePortal({ negocio: " Ferretería Uno ", empresa: "Distribuidora Sol", enlace: "https://x.app/p/1" });
  assert.ok(texto.startsWith("Hola Ferretería Uno"));
  assert.ok(texto.includes("Distribuidora Sol"));
  assert.ok(texto.includes("https://x.app/p/1"));
});

test("confirmación: número, productos, total, entrega y enlace", () => {
  const texto = mensajeConfirmacion({
    negocio: "Ferretería Uno",
    empresa: "Distribuidora Sol",
    numeroPedido: 42,
    total: 4500,
    lineas: [{ nombre: "Cemento gris", cantidad: 10 }, { nombre: "Varilla 3/8", cantidad: 2.5 }],
    entrega: "Mañana",
    enlace: "https://x.app/p/1",
  });
  assert.ok(texto.includes("pedido #42"));
  assert.ok(texto.includes("• 10 × Cemento gris"));
  assert.match(texto, /• 2[.,]5 × Varilla 3\/8/);
  assert.match(texto, /Total: L\s?4,500\.00/);
  assert.ok(texto.includes("Entrega: Mañana"));
  assert.ok(texto.endsWith("https://x.app/p/1"));
});

test("confirmación: con muchos productos resume el resto", () => {
  const lineas = Array.from({ length: MAX_LINEAS_CONFIRMACION + 3 }, (_, i) => ({ nombre: `P${i}`, cantidad: 1 }));
  const texto = mensajeConfirmacion({ negocio: "N", empresa: "E", numeroPedido: 1, total: 1, lineas });
  assert.ok(texto.includes(`• 1 × P${MAX_LINEAS_CONFIRMACION - 1}`));
  assert.ok(!texto.includes(`× P${MAX_LINEAS_CONFIRMACION}\n`));
  assert.ok(texto.includes("• y 3 productos más"));
});

test("recordatorio por WhatsApp conserva las tildes; por SMS las quita", () => {
  const datos = { negocio: "Ferretería", empresa: "Sol", enlace: "https://x" };
  assert.ok(armarMensaje(null, datos, "whatsapp").includes("Ferretería"));
  assert.ok(armarMensaje(null, datos, "sms").includes("Ferreteria"));
});

function enviadorFalso(simulado = false, falla = false) {
  const enviados: { destino: string; texto: string; plantilla?: PlantillaMensaje }[] = [];
  const enviador: EnviadorSms = {
    simulado,
    async enviar(destino, texto, plantilla) {
      enviados.push({ destino, texto, plantilla });
      return falla ? { ok: false, error: "rechazado" } : { ok: true, id: `WA${enviados.length}` };
    },
  };
  return { enviador, enviados };
}

function clienteRecordatorio(): ClienteRecordatorio {
  return {
    id: 1,
    negocio: "Ferretería Uno",
    contacto: null,
    telefono: "9999-0000",
    token: "tok1",
    recibirRecordatorios: true,
    diasPlantilla: new Set([4]),
    diasDePedido: [],
    yaAvisadoHoy: false,
  };
}

function repoRecordatorios(canales: string[] = []): RecordatoriosRepository {
  return {
    async empresasConRecordatorios() {
      return [{ tenantId: 7, empresa: "Sol", hora: 14, mensaje: null, canal: "whatsapp" }];
    },
    async clientes() {
      return [clienteRecordatorio()];
    },
    async reservar(_t, _c, _f, _tel, canal) {
      canales.push(canal);
      return 1;
    },
    async completar() {},
  };
}

test("recordatorios: la empresa con canal WhatsApp usa el enviador de WhatsApp", async () => {
  const canales: string[] = [];
  const sms = enviadorFalso();
  const wa = enviadorFalso();
  const resumen = await enviarRecordatorios(
    { repo: repoRecordatorios(canales), sms: sms.enviador, whatsapp: wa.enviador, plantillaWhatsApp: "HX1", enlacePortal },
    A_LAS_DOS,
  );
  assert.equal(resumen.enviados, 1);
  assert.equal(sms.enviados.length, 0);
  assert.equal(wa.enviados.length, 1);
  assert.deepEqual(canales, ["whatsapp"]);
  assert.ok(wa.enviados[0].texto.includes("Ferretería Uno"));
  assert.deepEqual(wa.enviados[0].plantilla, {
    contentSid: "HX1",
    variables: { "1": "Ferretería Uno", "2": "Sol", "3": enlacePortal("tok1") },
  });
});

test("recordatorios: sin enviador de WhatsApp, esa empresa se salta", async () => {
  const sms = enviadorFalso();
  const resumen = await enviarRecordatorios({ repo: repoRecordatorios(), sms: sms.enviador, enlacePortal }, A_LAS_DOS);
  assert.equal(resumen.empresas, 0);
  assert.equal(sms.enviados.length, 0);
});

function pedido(parcial: Partial<PedidoParaConfirmar> = {}): PedidoParaConfirmar {
  return {
    pedidoId: 100,
    numeroPedido: 42,
    clienteId: 5,
    activo: true,
    empresa: "Distribuidora Sol",
    negocio: "Ferretería Uno",
    telefono: "9999-0000",
    token: "tok1",
    total: 250,
    fechaEntrega: "2026-12-11",
    lineas: [{ nombre: "Cemento", cantidad: 1 }],
    ...parcial,
  };
}

function repoConfirmaciones(p: PedidoParaConfirmar | null) {
  const reservados = new Set<number>();
  const completados: { id: number; estado: EstadoEnvio; error?: string }[] = [];
  const repo: ConfirmacionesRepository = {
    async pedido() {
      return p;
    },
    async reservar(_t, pedidoId) {
      if (reservados.has(pedidoId)) return null;
      reservados.add(pedidoId);
      return reservados.size;
    },
    async completar(id, estado, detalle) {
      completados.push({ id, estado, error: detalle.error });
    },
  };
  return { repo, completados };
}

test("confirmación automática: la manda una sola vez", async () => {
  const { repo, completados } = repoConfirmaciones(pedido());
  const { enviador, enviados } = enviadorFalso();
  const deps = { repo, whatsapp: enviador, enlacePortal };
  assert.equal(await confirmarPedidoWhatsApp(deps, 7, 42, A_LAS_DOS), "enviado");
  assert.equal(await confirmarPedidoWhatsApp(deps, 7, 42, A_LAS_DOS), "ya_enviado");
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].destino, "+50499990000");
  assert.ok(enviados[0].texto.includes("Entrega: Mañana"));
  assert.deepEqual(completados, [{ id: 1, estado: "enviado", error: undefined }]);
});

test("confirmación automática: apagada, sin celular o sin pedido no manda nada", async () => {
  const { enviador, enviados } = enviadorFalso();
  const correr = (p: PedidoParaConfirmar | null) =>
    confirmarPedidoWhatsApp({ repo: repoConfirmaciones(p).repo, whatsapp: enviador, enlacePortal }, 7, 42, A_LAS_DOS);
  assert.equal(await correr(pedido({ activo: false })), "desactivado");
  assert.equal(await correr(pedido({ telefono: "2233-4455" })), "sin_telefono");
  assert.equal(await correr(null), "no_existe");
  assert.equal(enviados.length, 0);
});

test("confirmación automática: registra simulado y fallido, y nunca lanza", async () => {
  const simulado = repoConfirmaciones(pedido());
  assert.equal(
    await confirmarPedidoWhatsApp({ repo: simulado.repo, whatsapp: enviadorFalso(true).enviador, enlacePortal }, 7, 42),
    "simulado",
  );
  const fallido = repoConfirmaciones(pedido());
  assert.equal(
    await confirmarPedidoWhatsApp({ repo: fallido.repo, whatsapp: enviadorFalso(false, true).enviador, enlacePortal }, 7, 42),
    "fallido",
  );
  assert.equal(fallido.completados[0].error, "rechazado");

  const roto: ConfirmacionesRepository = {
    async pedido() {
      throw new Error("base caída");
    },
    async reservar() {
      return 1;
    },
    async completar() {},
  };
  assert.equal(await confirmarPedidoWhatsApp({ repo: roto, whatsapp: enviadorFalso().enviador, enlacePortal }, 7, 42), "fallido");
});

test("Twilio WhatsApp: antepone whatsapp: y usa la plantilla si la hay", async () => {
  const cuerpos: URLSearchParams[] = [];
  const fetchFalso = (async (_url: string, init: RequestInit) => {
    cuerpos.push(init.body as URLSearchParams);
    return new Response(JSON.stringify({ sid: "SM9" }), { status: 201 });
  }) as unknown as typeof fetch;
  const wa = smsTwilio({ accountSid: "AC1", authToken: "x", from: "+14155238886", canal: "whatsapp" }, fetchFalso);

  await wa.enviar("+50499990000", "Hola");
  assert.equal(cuerpos[0].get("To"), "whatsapp:+50499990000");
  assert.equal(cuerpos[0].get("From"), "whatsapp:+14155238886");
  assert.equal(cuerpos[0].get("Body"), "Hola");

  await wa.enviar("+50499990000", "Hola", { contentSid: "HX1", variables: { "1": "Ana" } });
  assert.equal(cuerpos[1].get("ContentSid"), "HX1");
  assert.equal(cuerpos[1].get("ContentVariables"), JSON.stringify({ "1": "Ana" }));
  assert.equal(cuerpos[1].get("Body"), null);
});

test("WhatsApp desde el entorno: sin número de WhatsApp queda simulado", () => {
  assert.equal(enviadorWhatsAppDesdeEntorno({ TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "x" }), whatsappSimulado);
  const real = enviadorWhatsAppDesdeEntorno({
    TWILIO_ACCOUNT_SID: "AC1",
    TWILIO_AUTH_TOKEN: "x",
    TWILIO_WHATSAPP_FROM: "+14155238886",
  });
  assert.equal(real.simulado, false);
});
