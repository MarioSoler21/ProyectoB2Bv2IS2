/**
 * Factura con CAI: cálculo de ISV, identificadores, rango autorizado, total en
 * letras (lib/domain/factura.ts) y el caso de uso emitirFactura con fakes.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ErrorFactura,
  armarDocumento,
  emitirFactura,
  type DocumentoFiscal,
  type EmisorFiscal,
  type FacturacionRepository,
  type PedidoParaFacturar,
} from "../lib/aplicacion/emitir-factura";
import {
  calcularFactura,
  enteroEnLetras,
  estadoRango,
  formatoRtn,
  normalizarCai,
  normalizarCodigo3,
  normalizarRtn,
  numeroFiscal,
  totalEnLetras,
  validarRango,
  type RangoCai,
} from "../lib/domain/factura";

test("CAI: 37 caracteres hexadecimales en 6 grupos", () => {
  const cai = "a1b2c3-d4e5f6-0a1b2c-3d4e5f-6a7b8c-9d";
  assert.equal(normalizarCai(cai), cai.toUpperCase());
  assert.equal(normalizarCai(" A1B2C3-D4E5F6-0A1B2C-3D4E5F-6A7B8C-9D "), cai.toUpperCase());
  assert.equal(normalizarCai("A1B2C3-D4E5F6-0A1B2C-3D4E5F-6A7B8C"), null);
  assert.equal(normalizarCai("G1B2C3-D4E5F6-0A1B2C-3D4E5F-6A7B8C-9D"), null);
});

test("RTN: 14 dígitos, con o sin guiones", () => {
  assert.equal(normalizarRtn("0801-1990-123456"), "08011990123456");
  assert.equal(normalizarRtn("08011990123456"), "08011990123456");
  assert.equal(normalizarRtn("0801199012345"), null);
  assert.equal(normalizarRtn(""), null);
  assert.equal(formatoRtn("08011990123456"), "0801-1990-123456");
});

test("número fiscal: establecimiento-punto-tipo-correlativo de 8", () => {
  assert.equal(numeroFiscal("000", "001", 1), "000-001-01-00000001");
  assert.equal(numeroFiscal("002", "010", 12345678), "002-010-01-12345678");
  assert.equal(normalizarCodigo3("1"), "001");
  assert.equal(normalizarCodigo3("1234"), null);
});

const rango = (cambios: Partial<RangoCai> = {}): RangoCai => ({
  cai: "A1B2C3-D4E5F6-0A1B2C-3D4E5F-6A7B8C-9D",
  establecimiento: "000",
  puntoEmision: "001",
  desde: 1,
  hasta: 100,
  siguiente: 1,
  fechaLimite: "2027-06-30",
  activo: true,
  ...cambios,
});

test("estado del rango: vigente, por agotarse, agotado, vencido, inactivo", () => {
  const hoy = "2026-12-16";
  assert.equal(estadoRango(rango(), hoy), "vigente");
  assert.equal(estadoRango(rango({ siguiente: 91 }), hoy), "por_agotarse");
  assert.equal(estadoRango(rango({ siguiente: 101 }), hoy), "agotado");
  assert.equal(estadoRango(rango({ fechaLimite: "2026-12-15" }), hoy), "vencido");
  assert.equal(estadoRango(rango({ fechaLimite: hoy }), hoy), "vigente");
  assert.equal(estadoRango(rango({ activo: false }), hoy), "inactivo");
});

test("validar rango nuevo", () => {
  const hoy = "2026-12-16";
  assert.equal(validarRango({ desde: 1, hasta: 500, fechaLimite: "2027-12-16" }, hoy), null);
  assert.match(validarRango({ desde: 10, hasta: 5, fechaLimite: "2027-12-16" }, hoy) ?? "", /menor que el inicio/);
  assert.match(validarRango({ desde: 1, hasta: 100_000_000, fechaLimite: "2027-12-16" }, hoy) ?? "", /8 dígitos/);
  assert.match(validarRango({ desde: 1, hasta: 5, fechaLimite: "2026-12-01" }, hoy) ?? "", /ya pasó/);
});

test("ISV sobre el precio: 15 %, 18 % y exento por separado", () => {
  const { totales } = calcularFactura(
    [
      { descripcion: "Cemento", cantidad: 10, precioUnitario: 200, tasa: 15 },
      { descripcion: "Licor", cantidad: 1, precioUnitario: 100, tasa: 18 },
      { descripcion: "Frijol", cantidad: 2, precioUnitario: 50, tasa: 0 },
    ],
    { preciosIncluyenIsv: false, exonerado: false },
  );
  assert.deepEqual(totales, {
    exento: 100,
    exonerado: 0,
    gravado15: 2000,
    gravado18: 100,
    isv15: 300,
    isv18: 18,
    subtotal: 2200,
    total: 2518,
  });
});

test("precios con ISV incluido: se separa la base", () => {
  const { lineas, totales } = calcularFactura(
    [{ descripcion: "Cemento", cantidad: 1, precioUnitario: 115, tasa: 15 }],
    { preciosIncluyenIsv: true, exonerado: false },
  );
  assert.equal(lineas[0].precioBase, 100);
  assert.equal(totales.gravado15, 100);
  assert.equal(totales.isv15, 15);
  assert.equal(totales.total, 115);
});

test("cliente exonerado: lo gravado pasa a exonerado y no lleva ISV", () => {
  const { totales } = calcularFactura(
    [
      { descripcion: "Cemento", cantidad: 1, precioUnitario: 1000, tasa: 15 },
      { descripcion: "Frijol", cantidad: 1, precioUnitario: 50, tasa: 0 },
    ],
    { preciosIncluyenIsv: false, exonerado: true },
  );
  assert.equal(totales.exonerado, 1000);
  assert.equal(totales.exento, 50);
  assert.equal(totales.isv15, 0);
  assert.equal(totales.total, 1050);
});

test("números en letras", () => {
  assert.equal(enteroEnLetras(0), "CERO");
  assert.equal(enteroEnLetras(21), "VEINTIUNO");
  assert.equal(enteroEnLetras(100), "CIEN");
  assert.equal(enteroEnLetras(101), "CIENTO UNO");
  assert.equal(enteroEnLetras(1000), "MIL");
  assert.equal(enteroEnLetras(21000), "VEINTIÚN MIL");
  assert.equal(enteroEnLetras(1_500_000), "UN MILLÓN QUINIENTOS MIL");
  assert.equal(totalEnLetras(4500.5), "CUATRO MIL QUINIENTOS LEMPIRAS CON 50/100");
  assert.equal(totalEnLetras(1), "UN LEMPIRA CON 00/100");
  assert.equal(totalEnLetras(31), "TREINTA Y UN LEMPIRAS CON 00/100");
  assert.equal(totalEnLetras(2_000_000), "DOS MILLONES DE LEMPIRAS CON 00/100");
});

function datos(cambios: Partial<PedidoParaFacturar> = {}): PedidoParaFacturar {
  return {
    pedido: { id: 5, numero: 42, estado: "entregado", condicionPago: "credito" },
    cliente: { id: 9, negocio: "Ferretería Uno", razonSocial: null, rtn: null, direccion: "Col. Kennedy" },
    emisor: {
      razonSocial: "Distribuidora Sol S. de R.L.",
      nombreComercial: "Sol",
      rtn: "08011990123456",
      direccion: "Tegucigalpa",
      telefono: null,
      correo: null,
    },
    preciosIncluyenIsv: false,
    lineas: [{ productoId: 1, descripcion: "Cemento", cantidad: 2, precioUnitario: 100, tasa: 15 }],
    yaFacturado: false,
    ...cambios,
  };
}

const entrada = { tenantId: 7, pedidoId: 5, rangoId: 3, usuarioId: 2 };

test("documento: consumidor final por defecto, RTN y nombre si se escriben", () => {
  const sinRtn = armarDocumento(datos(), entrada);
  assert.equal(sinRtn.clienteNombre, "Ferretería Uno");
  assert.equal(sinRtn.clienteRtn, null);
  assert.equal(sinRtn.totales.total, 230);
  assert.equal(sinRtn.condicionPago, "credito");

  const conRtn = armarDocumento(datos(), { ...entrada, clienteRtn: "0801-1990-123456", clienteNombre: "Ferretería Uno S.A." });
  assert.equal(conRtn.clienteRtn, "08011990123456");
  assert.equal(conRtn.clienteNombre, "Ferretería Uno S.A.");
});

test("documento: rechaza lo que no se puede facturar", () => {
  assert.throws(() => armarDocumento(datos({ yaFacturado: true }), entrada), /ya tiene una factura/);
  assert.throws(() => armarDocumento(datos({ pedido: { id: 5, numero: 42, estado: "anulado", condicionPago: null } }), entrada), /anulado/);
  assert.throws(() => armarDocumento(datos({ pedido: { id: 5, numero: 42, estado: "pendiente", condicionPago: null } }), entrada), /despachado o entregado/);
  assert.throws(
    () => armarDocumento(datos({ emisor: { ...datos().emisor, rtn: null } }), entrada),
    /datos fiscales de la empresa/,
  );
  assert.throws(() => armarDocumento(datos(), { ...entrada, clienteRtn: "123" }), /14 dígitos/);
});

test("documento: exoneración solo con constancia", () => {
  const sinConstancia = armarDocumento(datos(), { ...entrada, exoneracion: { ordenCompra: "OC-1" } });
  assert.equal(sinConstancia.exoneracion, null);
  assert.equal(sinConstancia.totales.isv15, 30);

  const exonerado = armarDocumento(datos(), { ...entrada, exoneracion: { constancia: "CE-77", ordenCompra: " OC-1 " } });
  assert.deepEqual(exonerado.exoneracion, { constancia: "CE-77", ordenCompra: "OC-1", registroSag: null });
  assert.equal(exonerado.totales.isv15, 0);
  assert.equal(exonerado.totales.total, 200);
});

test("emitir: pasa el documento al emisor y traduce sus errores", async () => {
  const repo: FacturacionRepository = { paraFacturar: async () => datos() };
  const emitidos: { doc: DocumentoFiscal; rango: number }[] = [];
  const emisor: EmisorFiscal = {
    async emitir(doc, rango) {
      emitidos.push({ doc, rango });
      return { id: 1, numeroFiscal: "000-001-01-00000001" };
    },
  };
  assert.deepEqual(await emitirFactura({ repo, emisor }, entrada), { id: 1, numeroFiscal: "000-001-01-00000001" });
  assert.equal(emitidos[0].rango, 3);
  assert.equal(emitidos[0].doc.lineas[0].productoId, 1);

  const vencido: EmisorFiscal = {
    async emitir() {
      throw new Error("RANGO_VENCIDO");
    },
  };
  await assert.rejects(emitirFactura({ repo, emisor: vencido }, entrada), (e: unknown) => {
    return e instanceof ErrorFactura && /fecha límite/.test(e.message);
  });

  const sinPedido: FacturacionRepository = { paraFacturar: async () => null };
  await assert.rejects(emitirFactura({ repo: sinPedido, emisor }, entrada), /no existe/);
});
