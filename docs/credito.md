# Crédito básico y cuentas por cobrar

En B2B casi todo se vende a crédito. Pedidly lleva lo mínimo para saber
quién debe y cuánto, sin convertirse en un sistema contable.

## Alcance (decisión 2026-12-16)

- Cada pedido es de **contado** o a **crédito**.
- Se registran **abonos** del cliente a su cuenta.
- Se ve el **saldo** por cliente y el total por cobrar.
- Fuera de alcance por ahora: límite de crédito, días de crédito, vencimientos
  y antigüedad de saldos.

## Reglas

- Un pedido a crédito suma a la deuda cuando se **despacha** (o entrega):
  antes todavía se puede cambiar o anular. Un pedido anulado no cuenta.
- Saldo = pedidos a crédito despachados o entregados − abonos no anulados.
- Un abono tiene que ser mayor que cero, con dos decimales como máximo y no
  mayor que el saldo (no se manejan saldos a favor).
- Los abonos se **anulan**, nunca se borran.

## Dónde está

| Pantalla | Qué hace | Quién |
|---|---|---|
| Admin → Clientes | "Condición de pago" por defecto del cliente | Admin |
| Nuevo pedido (resumen) | Elegir contado o crédito; arranca con la del cliente | Admin, vendedor |
| Portal del cliente | Toma la condición del cliente (trigger en la base) | — |
| Cuentas por cobrar (`/cuentas`) | Total por cobrar y saldo por cliente | Admin (todos), vendedor (su cartera) |
| Estado de cuenta (`/cuentas/[id]`) | Movimientos con saldo acumulado y registrar abono | Admin, vendedor |
| Estado de cuenta | Anular abonos y cambiar la condición de un pedido | Solo admin |
| Mis clientes | "Debe L …" en la tarjeta del cliente | Admin, vendedor |

## Datos

Migración `supabase/migrations/20261217100001_credito_basico.sql`:

- `clientes.condicion_pago` y `pedidos.condicion_pago` (`contado` | `credito`).
  Si un insert de pedido no la trae, el trigger `trg_30_set_condicion_pago`
  toma la del cliente.
- `abonos_cliente`: monto, fecha, método, referencia, notas, quién lo
  registró y anulación. RLS por empresa.

No usa la tabla `pagos` de la migración 009: ahí cada pago exige una factura.

## Código

- Dominio: `lib/domain/cuentas.ts`.
- Lecturas: `lib/data/cuentas.ts`. Acciones: `app/(dashboard)/cuentas/actions.ts`.
- Tests: `tests/cuentas.test.ts`.
