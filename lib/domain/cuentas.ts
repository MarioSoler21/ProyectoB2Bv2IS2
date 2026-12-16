/**
 * CAPA: Dominio. Crédito básico y cuentas por cobrar: qué pedido genera deuda,
 * saldo por cliente, estado de cuenta y validación de abonos. Sin base de
 * datos: se prueba en memoria.
 *
 * Alcance básico (decisión 2026-12-16): cada pedido es de contado o a
 * crédito; se registran abonos y se ve cuánto debe cada cliente. Sin límites
 * de crédito ni antigüedad de saldos.
 */

export const CONDICIONES_PAGO = ["contado", "credito"] as const;
export type CondicionPago = (typeof CONDICIONES_PAGO)[number];

export const CONDICION_LABEL: Record<CondicionPago, string> = {
  contado: "Contado",
  credito: "Crédito",
};

export const METODOS_ABONO = ["efectivo", "transferencia", "deposito", "cheque", "otro"] as const;
export type MetodoAbono = (typeof METODOS_ABONO)[number];

export const METODO_LABEL: Record<MetodoAbono, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  deposito: "Depósito",
  cheque: "Cheque",
  otro: "Otro",
};

/** Un abono no puede pasar de este monto (evita errores de dedo con ceros de más). */
export const ABONO_MAXIMO = 10_000_000;

/**
 * Estados en que un pedido a crédito ya es deuda: la mercadería salió.
 * Un pedido pendiente o en preparación todavía se puede cambiar o anular.
 */
export const ESTADOS_CON_DEUDA = ["despachado", "entregado"] as const;

export function esCondicionPago(valor: unknown): valor is CondicionPago {
  return typeof valor === "string" && (CONDICIONES_PAGO as readonly string[]).includes(valor);
}

/** ¿Este pedido suma a lo que debe el cliente? */
export function generaDeuda(pedido: { condicion: CondicionPago; estado: string }): boolean {
  return pedido.condicion === "credito" && (ESTADOS_CON_DEUDA as readonly string[]).includes(pedido.estado);
}

/** Redondea a centavos para que 0.1 + 0.2 no deje saldos de 0.0000001. */
export function centavos(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export type Cargo = { pedidoId: number; numeroPedido: number; fecha: string; total: number };
export type Abono = { id: number; fecha: string; monto: number; metodo: MetodoAbono; referencia: string | null };

export type ResumenCuenta = { cargos: number; abonos: number; saldo: number };

export function resumenCuenta(cargos: readonly { total: number }[], abonos: readonly { monto: number }[]): ResumenCuenta {
  const totalCargos = centavos(cargos.reduce((s, c) => s + c.total, 0));
  const totalAbonos = centavos(abonos.reduce((s, a) => s + a.monto, 0));
  return { cargos: totalCargos, abonos: totalAbonos, saldo: centavos(totalCargos - totalAbonos) };
}

export type Movimiento =
  | { tipo: "cargo"; fecha: string; monto: number; saldo: number; pedidoId: number; numeroPedido: number }
  | { tipo: "abono"; fecha: string; monto: number; saldo: number; abonoId: number; metodo: MetodoAbono; referencia: string | null };

/**
 * Estado de cuenta: cargos y abonos por fecha (el mismo día, primero los
 * cargos) con el saldo acumulado después de cada movimiento.
 */
export function estadoDeCuenta(cargos: readonly Cargo[], abonos: readonly Abono[]): Movimiento[] {
  type Base = { orden: number; fecha: string; delta: number; crear: (saldo: number) => Movimiento };
  const base: Base[] = [
    ...cargos.map((c): Base => ({
      orden: 0,
      fecha: c.fecha,
      delta: c.total,
      crear: (saldo) => ({ tipo: "cargo", fecha: c.fecha, monto: c.total, saldo, pedidoId: c.pedidoId, numeroPedido: c.numeroPedido }),
    })),
    ...abonos.map((a): Base => ({
      orden: 1,
      fecha: a.fecha,
      delta: -a.monto,
      crear: (saldo) => ({
        tipo: "abono",
        fecha: a.fecha,
        monto: a.monto,
        saldo,
        abonoId: a.id,
        metodo: a.metodo,
        referencia: a.referencia,
      }),
    })),
  ];
  base.sort((x, y) => (x.fecha === y.fecha ? x.orden - y.orden : x.fecha < y.fecha ? -1 : 1));

  let saldo = 0;
  return base.map((m) => {
    saldo = centavos(saldo + m.delta);
    return m.crear(saldo);
  });
}

/**
 * Valida un abono contra el saldo actual. Devuelve el mensaje de error o null.
 * No se acepta pagar más de lo que debe: el sobrante sería un saldo a favor
 * que el crédito básico no maneja.
 */
export function validarAbono(monto: number, saldo: number): string | null {
  if (!Number.isFinite(monto) || monto <= 0) return "El monto tiene que ser mayor que cero.";
  if (centavos(monto) !== monto) return "Usa como máximo dos decimales.";
  if (monto > ABONO_MAXIMO) return "El monto es demasiado grande. Revisa los ceros.";
  if (saldo <= 0) return "Este cliente no tiene saldo pendiente.";
  if (monto > saldo) return `El abono es mayor que lo que debe (${saldo.toFixed(2)}).`;
  return null;
}
