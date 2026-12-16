import "server-only";

import type { DatosEmisor } from "@/lib/aplicacion/emitir-factura";
import { esTasaIsv, type RangoCai, type TasaIsv } from "@/lib/domain/factura";
import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Lecturas de facturación (cliente admin, filtrado por tenant a mano). Todas
 * devuelven null si falta la migración 20261218100001_factura_cai.sql, para que
 * la pantalla avise en vez de romperse.
 */

export type ConfigFiscal = {
  razonSocial: string | null;
  rtn: string | null;
  direccion: string | null;
  telefono: string | null;
  correo: string | null;
  preciosIncluyenIsv: boolean;
};

export async function configFiscal(tenantId: number): Promise<ConfigFiscal | null> {
  const { data, error } = await createAdminClient()
    .from("tenants")
    .select("razon_social, rtn, direccion_fiscal, telefono_fiscal, correo_fiscal, precios_incluyen_isv")
    .eq("id", tenantId)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return {
    razonSocial: data?.razon_social ?? null,
    rtn: data?.rtn ?? null,
    direccion: data?.direccion_fiscal ?? null,
    telefono: data?.telefono_fiscal ?? null,
    correo: data?.correo_fiscal ?? null,
    preciosIncluyenIsv: Boolean(data?.precios_incluyen_isv),
  };
}

export type RangoGuardado = RangoCai & { id: number };

type FilaRango = {
  id: number;
  cai: string;
  establecimiento: string;
  punto_emision: string;
  desde: number;
  hasta: number;
  siguiente: number;
  fecha_limite: string;
  activo: boolean;
};

const aRango = (r: FilaRango): RangoGuardado => ({
  id: Number(r.id),
  cai: r.cai,
  establecimiento: r.establecimiento,
  puntoEmision: r.punto_emision,
  desde: r.desde,
  hasta: r.hasta,
  siguiente: r.siguiente,
  fechaLimite: r.fecha_limite,
  activo: r.activo,
});

export async function rangosCai(tenantId: number): Promise<RangoGuardado[] | null> {
  const { data, error } = await createAdminClient()
    .from("rangos_cai")
    .select("id, cai, establecimiento, punto_emision, desde, hasta, siguiente, fecha_limite, activo")
    .eq("tenant_id", tenantId)
    .order("activo", { ascending: false })
    .order("fecha_limite", { ascending: false });
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return (data as FilaRango[]).map(aRango);
}

/** Tasa de ISV de cada producto (null sin migración). */
export async function tasasIsv(tenantId: number): Promise<Map<number, TasaIsv> | null> {
  const { data, error } = await createAdminClient()
    .from("productos")
    .select("id, tasa_isv")
    .eq("tenant_id", tenantId);
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return new Map(
    (data as { id: number; tasa_isv: number }[]).map((p) => [Number(p.id), esTasaIsv(p.tasa_isv) ? p.tasa_isv : 15]),
  );
}

export type FiscalCliente = { rtn: string | null; razonSocial: string | null };

/** RTN y razón social de cada cliente (null sin migración). */
export async function fiscalClientes(tenantId: number): Promise<Map<number, FiscalCliente> | null> {
  const { data, error } = await createAdminClient()
    .from("clientes")
    .select("id, rtn, razon_social")
    .eq("tenant_id", tenantId);
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return new Map(
    (data as { id: number; rtn: string | null; razon_social: string | null }[]).map((c) => [
      Number(c.id),
      { rtn: c.rtn, razonSocial: c.razon_social },
    ]),
  );
}

export type FacturaResumen = {
  id: number;
  numeroFiscal: string;
  fecha: string;
  cliente: string;
  clienteRtn: string | null;
  total: number;
  estado: string;
  pedidoId: number;
};

export async function listarFacturas(tenantId: number, busqueda: string): Promise<FacturaResumen[] | null> {
  let consulta = createAdminClient()
    .from("facturas")
    .select("id, numero_fiscal, fecha, cliente_nombre, cliente_rtn, total, estado, pedido_id")
    .eq("tenant_id", tenantId)
    .not("numero_fiscal", "is", null)
    .order("id", { ascending: false })
    .limit(200);
  const q = busqueda.trim().replace(/[%,()]/g, "");
  if (q) consulta = consulta.or(`numero_fiscal.ilike.%${q}%,cliente_nombre.ilike.%${q}%,cliente_rtn.ilike.%${q}%`);
  const { data, error } = await consulta;
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return (data ?? []).map((f) => ({
    id: Number(f.id),
    numeroFiscal: f.numero_fiscal as string,
    fecha: f.fecha as string,
    cliente: (f.cliente_nombre as string | null) ?? "",
    clienteRtn: f.cliente_rtn as string | null,
    total: Number(f.total),
    estado: f.estado as string,
    pedidoId: Number(f.pedido_id),
  }));
}

export type FacturaCompleta = FacturaResumen & {
  numeroPedido: number | null;
  cai: string;
  rangoTexto: string;
  fechaLimite: string;
  emisor: DatosEmisor;
  clienteDireccion: string | null;
  condicionPago: string | null;
  ordenCompraExenta: string | null;
  constanciaExonerado: string | null;
  registroSag: string | null;
  subtotal: number;
  exento: number;
  exonerado: number;
  gravado15: number;
  gravado18: number;
  isv15: number;
  isv18: number;
  anuladaAt: string | null;
  motivoAnulacion: string | null;
  lineas: { descripcion: string; cantidad: number; precioBase: number; importe: number; tasa: TasaIsv }[];
};

export async function facturaCompleta(tenantId: number, id: number): Promise<FacturaCompleta | null> {
  const { data, error } = await createAdminClient()
    .from("facturas")
    .select(
      `id, numero_fiscal, fecha, cliente_nombre, cliente_rtn, cliente_direccion, total, subtotal, estado,
       pedido_id, cai, rango_texto, fecha_limite, emisor, condicion_pago, orden_compra_exenta,
       constancia_exonerado, registro_sag, importe_exento, importe_exonerado, gravado_15, gravado_18,
       isv_15, isv_18, anulada_at, motivo_anulacion,
       pedidos ( numero_pedido ),
       detalle_factura ( id, descripcion, cantidad, precio_base, importe, tasa_isv )`,
    )
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .not("numero_fiscal", "is", null)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  if (!data) return null;
  const f = data as unknown as Record<string, unknown> & {
    pedidos: { numero_pedido: number } | { numero_pedido: number }[] | null;
    detalle_factura: { id: number; descripcion: string | null; cantidad: number; precio_base: number | null; importe: number; tasa_isv: number }[];
  };
  const pedido = Array.isArray(f.pedidos) ? f.pedidos[0] : f.pedidos;
  const n = (k: string) => Number(f[k] ?? 0);
  const s = (k: string) => (f[k] as string | null) ?? null;
  return {
    id: Number(f.id),
    numeroFiscal: s("numero_fiscal") ?? "",
    fecha: s("fecha") ?? "",
    cliente: s("cliente_nombre") ?? "",
    clienteRtn: s("cliente_rtn"),
    clienteDireccion: s("cliente_direccion"),
    total: n("total"),
    subtotal: n("subtotal"),
    estado: s("estado") ?? "emitida",
    pedidoId: n("pedido_id"),
    numeroPedido: pedido?.numero_pedido ?? null,
    cai: s("cai") ?? "",
    rangoTexto: s("rango_texto") ?? "",
    fechaLimite: s("fecha_limite") ?? "",
    emisor: (f.emisor as DatosEmisor) ?? {
      razonSocial: null, nombreComercial: "", rtn: null, direccion: null, telefono: null, correo: null,
    },
    condicionPago: s("condicion_pago"),
    ordenCompraExenta: s("orden_compra_exenta"),
    constanciaExonerado: s("constancia_exonerado"),
    registroSag: s("registro_sag"),
    exento: n("importe_exento"),
    exonerado: n("importe_exonerado"),
    gravado15: n("gravado_15"),
    gravado18: n("gravado_18"),
    isv15: n("isv_15"),
    isv18: n("isv_18"),
    anuladaAt: s("anulada_at"),
    motivoAnulacion: s("motivo_anulacion"),
    lineas: [...(f.detalle_factura ?? [])]
      .sort((a, b) => a.id - b.id)
      .map((l) => ({
        descripcion: l.descripcion ?? "Producto",
        cantidad: Number(l.cantidad),
        precioBase: Number(l.precio_base ?? 0),
        importe: Number(l.importe),
        tasa: esTasaIsv(Number(l.tasa_isv)) ? (Number(l.tasa_isv) as TasaIsv) : 15,
      })),
  };
}

/** Id de la factura vigente de un pedido, si la tiene. */
export async function facturaDePedido(tenantId: number, pedidoId: number): Promise<number | null> {
  const { data, error } = await createAdminClient()
    .from("facturas")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("pedido_id", pedidoId)
    .neq("estado", "anulada")
    .not("numero_fiscal", "is", null)
    .limit(1);
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return data?.[0] ? Number(data[0].id) : null;
}
