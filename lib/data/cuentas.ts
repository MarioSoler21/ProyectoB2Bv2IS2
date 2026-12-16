import "server-only";

import { puede } from "@/lib/auth/permisos";
import {
  ESTADOS_CON_DEUDA,
  esCondicionPago,
  resumenCuenta,
  type Abono,
  type Cargo,
  type CondicionPago,
  type MetodoAbono,
  type ResumenCuenta,
} from "@/lib/domain/cuentas";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { hoyISO } from "@/lib/portal/fechas";
import type { Session } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Lecturas de cuentas por cobrar (crédito básico), filtradas por tenant y,
 * para el vendedor, por su cartera. Si la migración 20261217100001 no está
 * aplicada devuelven null y la página lo avisa en vez de romperse.
 */

const PAGINA = 1000;

type Pagina<T> = PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>;

async function todas<T>(consulta: (desde: number, hasta: number) => Pagina<T>): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta(desde, desde + PAGINA - 1);
    if (error) throw error;
    filas.push(...(data ?? []));
    if (!data || data.length < PAGINA) return filas;
  }
}

/** Fecha (hora de Honduras) de un instante ISO. */
function fechaLocal(instante: string): string {
  return hoyISO(new Date(instante));
}

function ve(sesion: Session, vendedorId: number | null): boolean {
  return puede(sesion.rol, "ver_todos_los_clientes") || vendedorId === sesion.usuarioId;
}

export type ClienteConSaldo = {
  id: number;
  negocio: string;
  contacto: string | null;
  telefono: string | null;
  condicion: CondicionPago;
} & ResumenCuenta;

type FilaCliente = {
  id: number;
  nombre_negocio: string;
  nombre_contacto: string | null;
  telefono: string | null;
  vendedor_id: number | null;
  condicion_pago: string;
  activo: boolean;
};

/**
 * Clientes de la cartera con su saldo: los que deben, los que alguna vez
 * compraron a crédito y los activos que compran a crédito por defecto.
 * null = falta la migración.
 */
export async function clientesConSaldo(sesion: Session): Promise<ClienteConSaldo[] | null> {
  const supabase = createAdminClient();
  try {
    const [clientes, pedidos, abonos] = await Promise.all([
      todas<FilaCliente>((a, b) =>
        supabase
          .from("clientes")
          .select("id, nombre_negocio, nombre_contacto, telefono, vendedor_id, condicion_pago, activo")
          .eq("tenant_id", sesion.id)
          .order("id")
          .range(a, b),
      ),
      todas<{ cliente_id: number; total: number | string }>((a, b) =>
        supabase
          .from("pedidos")
          .select("cliente_id, total")
          .eq("tenant_id", sesion.id)
          .eq("condicion_pago", "credito")
          .in("estado", [...ESTADOS_CON_DEUDA])
          .order("id")
          .range(a, b),
      ),
      todas<{ cliente_id: number; monto: number | string }>((a, b) =>
        supabase
          .from("abonos_cliente")
          .select("cliente_id, monto")
          .eq("tenant_id", sesion.id)
          .eq("anulado", false)
          .order("id")
          .range(a, b),
      ),
    ]);

    const cargosDe = agrupar(pedidos, (p) => ({ total: Number(p.total) }));
    const abonosDe = agrupar(abonos, (a) => ({ monto: Number(a.monto) }));

    const lista: (ClienteConSaldo & { activo: boolean })[] = clientes
      .filter((c) => ve(sesion, c.vendedor_id))
      .map((c) => ({
        id: Number(c.id),
        negocio: c.nombre_negocio,
        contacto: c.nombre_contacto,
        telefono: c.telefono,
        condicion: esCondicionPago(c.condicion_pago) ? c.condicion_pago : "contado",
        activo: c.activo,
        ...resumenCuenta(cargosDe.get(Number(c.id)) ?? [], abonosDe.get(Number(c.id)) ?? []),
      }));

    return lista
      .filter((c) => c.saldo !== 0 || c.cargos > 0 || (c.activo && c.condicion === "credito"))
      .map((c) => ({
        id: c.id,
        negocio: c.negocio,
        contacto: c.contacto,
        telefono: c.telefono,
        condicion: c.condicion,
        cargos: c.cargos,
        abonos: c.abonos,
        saldo: c.saldo,
      }))
      .sort((x, y) => y.saldo - x.saldo || x.negocio.localeCompare(y.negocio, "es"));
  } catch (e) {
    if (faltaMigracion(e as { code?: string })) return null;
    throw e;
  }
}

function agrupar<F extends { cliente_id: number }, T>(filas: F[], valor: (f: F) => T): Map<number, T[]> {
  const mapa = new Map<number, T[]>();
  for (const f of filas) {
    const id = Number(f.cliente_id);
    const lista = mapa.get(id) ?? [];
    lista.push(valor(f));
    mapa.set(id, lista);
  }
  return mapa;
}

/** Lo que debe cada cliente de la cartera (solo los que deben). null = falta la migración. */
export async function saldosDeCartera(sesion: Session): Promise<Map<number, number> | null> {
  const lista = await clientesConSaldo(sesion);
  if (!lista) return null;
  return new Map(lista.filter((c) => c.saldo > 0).map((c) => [c.id, c.saldo]));
}

export type PedidoDeCuenta = {
  id: number;
  numero: number;
  fecha: string;
  estado: string;
  total: number;
  condicion: CondicionPago;
};

export type AbonoDeCuenta = Abono & { anulado: boolean; notas: string | null };

export type CuentaCliente = {
  cliente: { id: number; negocio: string; contacto: string | null; telefono: string | null; condicion: CondicionPago };
  cargos: Cargo[];
  abonos: AbonoDeCuenta[];
  /** Pedidos despachados o entregados (contado y crédito), para poder cambiar la condición. */
  pedidos: PedidoDeCuenta[];
};

/**
 * Estado de cuenta de un cliente. undefined = no existe o no es de la cartera
 * de quien pregunta; null = falta la migración.
 */
export async function cuentaDeCliente(sesion: Session, clienteId: number): Promise<CuentaCliente | null | undefined> {
  if (!Number.isInteger(clienteId) || clienteId <= 0) return undefined;
  const supabase = createAdminClient();

  const { data: cliente, error } = await supabase
    .from("clientes")
    .select("id, nombre_negocio, nombre_contacto, telefono, vendedor_id, condicion_pago")
    .eq("tenant_id", sesion.id)
    .eq("id", clienteId)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  if (!cliente || !ve(sesion, cliente.vendedor_id)) return undefined;

  type FilaPedido = {
    id: number;
    numero_pedido: number;
    total: number | string;
    estado: string;
    condicion_pago: string;
    fecha_entrega: string | null;
    created_at: string;
  };
  type FilaAbono = {
    id: number;
    monto: number | string;
    fecha: string;
    metodo: MetodoAbono;
    referencia: string | null;
    notas: string | null;
    anulado: boolean;
  };

  const [pedidos, abonos] = await Promise.all([
    todas<FilaPedido>((a, b) =>
      supabase
        .from("pedidos")
        .select("id, numero_pedido, total, estado, condicion_pago, fecha_entrega, created_at")
        .eq("tenant_id", sesion.id)
        .eq("cliente_id", clienteId)
        .in("estado", [...ESTADOS_CON_DEUDA])
        .order("created_at", { ascending: false })
        .range(a, b),
    ),
    todas<FilaAbono>((a, b) =>
      supabase
        .from("abonos_cliente")
        .select("id, monto, fecha, metodo, referencia, notas, anulado")
        .eq("tenant_id", sesion.id)
        .eq("cliente_id", clienteId)
        .order("fecha", { ascending: false })
        .order("id", { ascending: false })
        .range(a, b),
    ),
  ]);

  const lista: PedidoDeCuenta[] = pedidos.map((p) => ({
    id: Number(p.id),
    numero: p.numero_pedido,
    fecha: p.fecha_entrega ?? fechaLocal(p.created_at),
    estado: p.estado,
    total: Number(p.total),
    condicion: esCondicionPago(p.condicion_pago) ? p.condicion_pago : "contado",
  }));

  return {
    cliente: {
      id: Number(cliente.id),
      negocio: cliente.nombre_negocio,
      contacto: cliente.nombre_contacto,
      telefono: cliente.telefono,
      condicion: esCondicionPago(cliente.condicion_pago) ? cliente.condicion_pago : "contado",
    },
    cargos: lista
      .filter((p) => p.condicion === "credito")
      .map((p) => ({ pedidoId: p.id, numeroPedido: p.numero, fecha: p.fecha, total: p.total })),
    abonos: abonos.map((a) => ({
      id: Number(a.id),
      fecha: a.fecha,
      monto: Number(a.monto),
      metodo: a.metodo,
      referencia: a.referencia,
      notas: a.notas,
      anulado: a.anulado,
    })),
    pedidos: lista,
  };
}

/** Condición de pago por defecto de un cliente. null = falta la migración o no existe. */
export async function condicionDeCliente(tenantId: string, clienteId: number): Promise<CondicionPago | null> {
  const { data, error } = await createAdminClient()
    .from("clientes")
    .select("condicion_pago")
    .eq("tenant_id", tenantId)
    .eq("id", clienteId)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return data && esCondicionPago(data.condicion_pago) ? data.condicion_pago : null;
}

/** Condición de pago por defecto de cada cliente (Admin → Clientes). null = falta la migración. */
export async function condicionesDePago(tenantId: string): Promise<Map<number, CondicionPago> | null> {
  try {
    const filas = await todas<{ id: number; condicion_pago: string }>((a, b) =>
      createAdminClient()
        .from("clientes")
        .select("id, condicion_pago")
        .eq("tenant_id", tenantId)
        .order("id")
        .range(a, b),
    );
    return new Map(
      filas.map((c): [number, CondicionPago] => [Number(c.id), esCondicionPago(c.condicion_pago) ? c.condicion_pago : "contado"]),
    );
  } catch (e) {
    if (faltaMigracion(e as { code?: string })) return null;
    throw e;
  }
}
