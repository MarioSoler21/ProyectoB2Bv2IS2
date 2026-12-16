/**
 * Crédito básico y cuentas por cobrar: qué genera deuda, saldo, estado de
 * cuenta y validación de abonos (lib/domain/cuentas.ts), más la condición de
 * pago que viaja del caso de uso crearPedido al repositorio.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { crearPedido } from "../lib/aplicacion/crear-pedido";
import {
  centavos,
  esCondicionPago,
  estadoDeCuenta,
  generaDeuda,
  resumenCuenta,
  validarAbono,
  type Abono,
  type Cargo,
} from "../lib/domain/cuentas";
import { repoMemoria } from "../lib/infra/repo-memoria";

test("solo un pedido a crédito despachado o entregado es deuda", () => {
  assert.equal(generaDeuda({ condicion: "credito", estado: "despachado" }), true);
  assert.equal(generaDeuda({ condicion: "credito", estado: "entregado" }), true);
  assert.equal(generaDeuda({ condicion: "credito", estado: "confirmado" }), false);
  assert.equal(generaDeuda({ condicion: "credito", estado: "anulado" }), false);
  assert.equal(generaDeuda({ condicion: "contado", estado: "entregado" }), false);
});

test("condición de pago: solo contado o crédito", () => {
  assert.equal(esCondicionPago("contado"), true);
  assert.equal(esCondicionPago("credito"), true);
  assert.equal(esCondicionPago("crédito"), false);
  assert.equal(esCondicionPago(null), false);
});

test("el saldo es cargos menos abonos, redondeado a centavos", () => {
  assert.deepEqual(resumenCuenta([{ total: 0.1 }, { total: 0.2 }], []), { cargos: 0.3, abonos: 0, saldo: 0.3 });
  assert.deepEqual(resumenCuenta([{ total: 1500 }, { total: 250.5 }], [{ monto: 1000 }]), {
    cargos: 1750.5,
    abonos: 1000,
    saldo: 750.5,
  });
  assert.equal(centavos(10.005), 10.01);
});

test("estado de cuenta: orden por fecha, cargos antes que abonos el mismo día, saldo acumulado", () => {
  const cargos: Cargo[] = [
    { pedidoId: 2, numeroPedido: 12, fecha: "2026-12-05", total: 300 },
    { pedidoId: 1, numeroPedido: 11, fecha: "2026-12-01", total: 1000 },
  ];
  const abonos: Abono[] = [
    { id: 9, fecha: "2026-12-05", monto: 500, metodo: "efectivo", referencia: null },
    { id: 8, fecha: "2026-12-03", monto: 200, metodo: "transferencia", referencia: "TR-1" },
  ];
  const movs = estadoDeCuenta(cargos, abonos);
  assert.deepEqual(
    movs.map((m) => [m.tipo, m.fecha, m.saldo]),
    [
      ["cargo", "2026-12-01", 1000],
      ["abono", "2026-12-03", 800],
      ["cargo", "2026-12-05", 1100],
      ["abono", "2026-12-05", 600],
    ],
  );
  const abono = movs[1];
  assert.ok(abono.tipo === "abono" && abono.referencia === "TR-1");
});

test("abono: mayor que cero, dos decimales y no más que lo que debe", () => {
  assert.equal(validarAbono(500, 1000), null);
  assert.equal(validarAbono(1000, 1000), null);
  assert.match(validarAbono(0, 1000) ?? "", /mayor que cero/);
  assert.match(validarAbono(-5, 1000) ?? "", /mayor que cero/);
  assert.match(validarAbono(Number.NaN, 1000) ?? "", /mayor que cero/);
  assert.match(validarAbono(10.555, 1000) ?? "", /dos decimales/);
  assert.match(validarAbono(1000.01, 1000) ?? "", /mayor que lo que debe/);
  assert.match(validarAbono(50, 0) ?? "", /no tiene saldo/);
  assert.match(validarAbono(20_000_000, 50_000_000) ?? "", /demasiado grande/);
});

test("crearPedido: la condición elegida llega al repositorio; sin elegir, no se manda", async () => {
  const repo = repoMemoria([{ id: 1, precio: 100, tenantId: "A" }]);
  const base = {
    tenantId: "A",
    clienteId: 10,
    zonaId: null,
    vendedorId: 7,
    empleadoId: 7,
    origen: "vendedor" as const,
    cantidades: new Map([[1, 1]]),
  };
  await crearPedido(repo, { ...base, condicionPago: "credito" });
  await crearPedido(repo, base);
  assert.equal(repo.guardados[0].condicionPago, "credito");
  assert.equal("condicionPago" in repo.guardados[1], false);
});
