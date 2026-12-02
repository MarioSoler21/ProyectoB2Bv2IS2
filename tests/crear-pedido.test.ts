/**
 * Tests del caso de uso crearPedido + dominio, con el adaptador en memoria
 * (sin Supabase). Correr: npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  crearPedido,
  ERROR_CANTIDAD_MAXIMA,
  ERROR_SIN_LINEAS,
  type CrearPedidoInput,
} from "../lib/aplicacion/crear-pedido";
import { siguienteEstado } from "../lib/domain/pedido";
import { repoMemoria } from "../lib/infra/repo-memoria";

const catalogo = [
  { id: 1, precio: 100, tenantId: "A" },
  { id: 2, precio: 250, tenantId: "A" },
  { id: 3, precio: 999, tenantId: "B" },
];

/** Entrada base: vendedor 7 carga un pedido para el cliente 10 del tenant A. */
function entrada(cambios: Partial<CrearPedidoInput> = {}): CrearPedidoInput {
  return {
    tenantId: "A",
    clienteId: 10,
    zonaId: 4,
    vendedorId: 7,
    empleadoId: 7,
    origen: "vendedor",
    cantidades: new Map([[1, 1]]),
    ...cambios,
  };
}

test("el total sale del precio del catálogo", async () => {
  const repo = repoMemoria(catalogo);
  await crearPedido(repo, entrada({ cantidades: new Map([[1, 2], [2, 1]]) }));

  const [pedido] = repo.guardados;
  assert.equal(pedido.subtotal, 450);
  assert.equal(pedido.descuento, 0);
  assert.equal(pedido.total, 450);
  assert.deepEqual(pedido.lineas.map((l) => l.precioUnitario), [100, 250]);
});

test("vendedor y admin → confirmado, portal → pendiente", async () => {
  const repo = repoMemoria(catalogo);
  await crearPedido(repo, entrada({ origen: "vendedor" }));
  await crearPedido(repo, entrada({ origen: "admin" }));
  await crearPedido(repo, entrada({ origen: "cliente_portal" }));

  assert.deepEqual(repo.guardados.map((p) => p.estado), ["confirmado", "confirmado", "pendiente"]);
});

test("la venta queda a nombre del vendedor y con la zona del cliente", async () => {
  const repo = repoMemoria(catalogo);
  await crearPedido(repo, entrada({ vendedorId: 7, zonaId: 4 }));

  const [pedido] = repo.guardados;
  assert.equal(pedido.vendedorId, 7);
  assert.equal(pedido.zonaId, 4);
});

test("el historial dice quién lo cargó", async () => {
  const repo = repoMemoria(catalogo);
  await crearPedido(repo, entrada({ origen: "admin", empleadoId: 1, vendedorId: 7 }));

  assert.deepEqual(repo.guardados[0].historial, {
    empleadoId: 1,
    comentario: "Cargado por un administrador",
  });
});

test("cantidades 0 o negativas → error y no se guarda nada", async () => {
  const repo = repoMemoria(catalogo);
  await assert.rejects(
    crearPedido(repo, entrada({ cantidades: new Map([[1, 0], [2, -3]]) })),
    { message: ERROR_SIN_LINEAS },
  );
  assert.equal(repo.guardados.length, 0);
});

test("más de la cantidad máxima → error", async () => {
  const repo = repoMemoria(catalogo);
  await assert.rejects(
    crearPedido(repo, entrada({ cantidades: new Map([[1, 10_000]]) })),
    { message: ERROR_CANTIDAD_MAXIMA },
  );
  assert.equal(repo.guardados.length, 0);
});

test("un producto de otro tenant no entra al pedido", async () => {
  const repo = repoMemoria(catalogo);
  await crearPedido(repo, entrada({ cantidades: new Map([[1, 1], [3, 5]]) })); // 3 es del tenant B

  const [pedido] = repo.guardados;
  assert.deepEqual(pedido.lineas.map((l) => l.productoId), [1]);
  assert.equal(pedido.total, 100);
});

test("el correlativo es por tenant", async () => {
  const repo = repoMemoria(catalogo);
  const pedir = (tenantId: string, productoId: number) =>
    crearPedido(repo, entrada({ tenantId, cantidades: new Map([[productoId, 1]]) }));

  assert.equal((await pedir("A", 1)).numeroPedido, 1);
  assert.equal((await pedir("A", 2)).numeroPedido, 2);
  assert.equal((await pedir("B", 3)).numeroPedido, 1);
  assert.equal((await pedir("A", 1)).numeroPedido, 3);
});

test('siguienteEstado("pendiente") = "confirmado", siguienteEstado("entregado") = null', () => {
  assert.equal(siguienteEstado("pendiente"), "confirmado");
  assert.equal(siguienteEstado("entregado"), null);
});
