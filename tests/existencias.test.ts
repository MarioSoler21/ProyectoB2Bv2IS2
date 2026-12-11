/**
 * Control de existencias: manual (disponible/agotado) o por cantidades.
 * Correr: npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { crearPedido, type CrearPedidoInput } from "../lib/aplicacion/crear-pedido";
import {
  errorAgotados,
  esModoExistencias,
  estadoProducto,
  modoEfectivo,
  sePuedePedir,
} from "../lib/domain/existencias";
import { repoMemoria } from "../lib/infra/repo-memoria";

test("manual: manda la marca del admin, no el número", () => {
  assert.equal(estadoProducto("manual", { disponible: true, stock: -8 }), "disponible");
  assert.equal(estadoProducto("manual", { disponible: false, stock: 50 }), "agotado");
});

test("por cantidades: en 0 o menos queda bajo pedido (se puede pedir)", () => {
  assert.equal(estadoProducto("cantidades", { disponible: false, stock: 3 }), "disponible");
  assert.equal(estadoProducto("cantidades", { disponible: true, stock: 0 }), "bajo_pedido");
  assert.equal(sePuedePedir("bajo_pedido"), true);
  assert.equal(sePuedePedir("agotado"), false);
});

test("con ERP o Sheets conectado siempre se usa el stock del sistema", () => {
  assert.equal(modoEfectivo("manual", true), "cantidades");
  assert.equal(modoEfectivo("manual", false), "manual");
  assert.equal(modoEfectivo("cantidades", false), "cantidades");
});

test("solo acepta los dos modos conocidos", () => {
  assert.equal(esModoExistencias("manual"), true);
  assert.equal(esModoExistencias("cantidades"), true);
  assert.equal(esModoExistencias("otro"), false);
  assert.equal(esModoExistencias(null), false);
});

test("mensaje de agotados: uno, varios y lista larga", () => {
  assert.match(errorAgotados(["Pollo"]), /^Pollo está agotado/);
  assert.match(errorAgotados(["A", "B"]), /\(A, B\)/);
  assert.match(errorAgotados(["A", "B", "C", "D", "E"]), /\(A, B, C y 2 más\)/);
});

const entrada = (cantidades: Map<number, number>): CrearPedidoInput => ({
  tenantId: "A",
  clienteId: 10,
  zonaId: null,
  vendedorId: 7,
  empleadoId: 7,
  origen: "vendedor",
  cantidades,
});

test("el servidor no deja pedir un producto agotado", async () => {
  const repo = repoMemoria([
    { id: 1, precio: 100, tenantId: "A" },
    { id: 2, precio: 50, tenantId: "A", agotado: true, nombre: "Pollo fresco" },
  ]);
  await assert.rejects(
    crearPedido(repo, entrada(new Map([[1, 1], [2, 3]]))),
    /Pollo fresco está agotado/,
  );
  assert.equal(repo.guardados.length, 0);
});

test("un agotado con cantidad 0 no molesta", async () => {
  const repo = repoMemoria([
    { id: 1, precio: 100, tenantId: "A" },
    { id: 2, precio: 50, tenantId: "A", agotado: true, nombre: "Pollo fresco" },
  ]);
  await crearPedido(repo, entrada(new Map([[1, 2], [2, 0]])));
  assert.equal(repo.guardados[0].total, 200);
});
