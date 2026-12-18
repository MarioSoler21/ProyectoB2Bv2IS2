/**
 * CAPA: Caso de uso (aplicación). Emite la factura fiscal de un pedido.
 *
 * Valida, calcula (lib/domain/factura.ts) y le pasa el documento a un
 * EmisorFiscal, que es quien le da validez:
 * - hoy, emisorCai (lib/infra/facturacion-supabase.ts): número del rango
 *   autorizado por el SAR, asignado en una transacción;
 * - cuando el SAR publique la factura electrónica, otro emisor que firme y
 *   envíe el documento. Este caso de uso no cambia.
 */

import {
  calcularFactura,
  normalizarRtn,
  type LineaCalculada,
  type LineaFactura,
  type TasaIsv,
  type TotalesFactura,
} from "@/lib/domain/factura";

export type DatosEmisor = {
  razonSocial: string | null;
  nombreComercial: string;
  rtn: string | null;
  direccion: string | null;
  telefono: string | null;
  correo: string | null;
};

export type PedidoParaFacturar = {
  pedido: { id: number; numero: number; estado: string; condicionPago: string | null };
  cliente: { id: number; negocio: string; razonSocial: string | null; rtn: string | null; direccion: string | null };
  emisor: DatosEmisor;
  preciosIncluyenIsv: boolean;
  lineas: (LineaFactura & { productoId: number })[];
  yaFacturado: boolean;
};

export interface FacturacionRepository {
  paraFacturar(tenantId: number, pedidoId: number): Promise<PedidoParaFacturar | null>;
}

export type DocumentoFiscal = {
  tenantId: number;
  pedidoId: number;
  usuarioId: number;
  clienteId: number;
  clienteNombre: string;
  clienteRtn: string | null;
  clienteDireccion: string | null;
  emisor: DatosEmisor;
  condicionPago: string | null;
  exoneracion: Exoneracion | null;
  lineas: (LineaCalculada & { productoId: number })[];
  totales: TotalesFactura;
};

export type Exoneracion = { ordenCompra: string | null; constancia: string; registroSag: string | null };

/** Quien le da validez fiscal al documento (CAI hoy; electrónica después). */
export interface EmisorFiscal {
  /** rangoId: el rango CAI elegido (el emisor electrónico lo ignorará). */
  emitir(documento: DocumentoFiscal, rangoId: number): Promise<{ id: number; numeroFiscal: string }>;
}

export class ErrorFactura extends Error {}

/** Se factura lo que ya salió: antes el pedido todavía se puede editar. */
export const ESTADOS_FACTURABLES = ["despachado", "entregado"] as const;

export type EmitirFacturaInput = {
  tenantId: number;
  pedidoId: number;
  rangoId: number;
  usuarioId: number;
  /** Nombre en la factura. Vacío = razón social o nombre del negocio. */
  clienteNombre?: string | null;
  /** RTN del cliente. Vacío = consumidor final. */
  clienteRtn?: string | null;
  exoneracion?: { ordenCompra?: string | null; constancia?: string | null; registroSag?: string | null } | null;
};

/** Arma el documento sin emitirlo: sirve para la vista previa y para emitir. */
export function armarDocumento(datos: PedidoParaFacturar, input: EmitirFacturaInput): DocumentoFiscal {
  if (datos.pedido.estado === "anulado") throw new ErrorFactura("El pedido está anulado.");
  if (!(ESTADOS_FACTURABLES as readonly string[]).includes(datos.pedido.estado)) {
    throw new ErrorFactura("Factura el pedido cuando ya esté despachado o entregado: antes todavía se puede editar.");
  }
  if (datos.yaFacturado) throw new ErrorFactura("Este pedido ya tiene una factura vigente.");
  if (datos.lineas.length === 0) throw new ErrorFactura("El pedido no tiene productos.");
  if (!datos.emisor.razonSocial?.trim() || !normalizarRtn(datos.emisor.rtn)) {
    throw new ErrorFactura("Faltan los datos fiscales de la empresa (razón social y RTN) en Configuración → Facturación.");
  }

  const rtnEscrito = input.clienteRtn?.trim() ?? "";
  const clienteRtn = rtnEscrito ? normalizarRtn(rtnEscrito) : null;
  if (rtnEscrito && !clienteRtn) throw new ErrorFactura("El RTN del cliente debe tener 14 dígitos.");

  const constancia = input.exoneracion?.constancia?.trim() || null;
  const exoneracion: Exoneracion | null = constancia
    ? {
        constancia,
        ordenCompra: input.exoneracion?.ordenCompra?.trim() || null,
        registroSag: input.exoneracion?.registroSag?.trim() || null,
      }
    : null;

  const { lineas, totales } = calcularFactura(datos.lineas, {
    preciosIncluyenIsv: datos.preciosIncluyenIsv,
    exonerado: exoneracion !== null,
  });

  return {
    tenantId: input.tenantId,
    pedidoId: datos.pedido.id,
    usuarioId: input.usuarioId,
    clienteId: datos.cliente.id,
    clienteNombre:
      input.clienteNombre?.trim() || datos.cliente.razonSocial?.trim() || datos.cliente.negocio,
    clienteRtn,
    clienteDireccion: datos.cliente.direccion,
    emisor: datos.emisor,
    condicionPago: datos.pedido.condicionPago,
    exoneracion,
    lineas: lineas.map((l, i) => ({ ...l, productoId: datos.lineas[i].productoId })),
    totales,
  };
}

const MENSAJES_EMISOR: Record<string, string> = {
  RANGO_NO_EXISTE: "Ese rango de facturas no existe.",
  RANGO_INACTIVO: "Ese rango de facturas está desactivado.",
  RANGO_VENCIDO: "La fecha límite de emisión de ese rango ya pasó. Pide un CAI nuevo al SAR.",
  RANGO_AGOTADO: "Ese rango de facturas ya se usó completo. Pide un CAI nuevo al SAR.",
  PEDIDO_NO_EXISTE: "El pedido no existe o todavía no está despachado.",
  SIN_LINEAS: "El pedido no tiene productos.",
  YA_FACTURADO: "Este pedido ya tiene una factura vigente.",
};

export async function emitirFactura(
  deps: { repo: FacturacionRepository; emisor: EmisorFiscal },
  input: EmitirFacturaInput,
): Promise<{ id: number; numeroFiscal: string }> {
  const datos = await deps.repo.paraFacturar(input.tenantId, input.pedidoId);
  if (!datos) throw new ErrorFactura("El pedido no existe.");
  const documento = armarDocumento(datos, input);
  try {
    return await deps.emisor.emitir(documento, input.rangoId);
  } catch (e) {
    const codigo = e instanceof Error ? Object.keys(MENSAJES_EMISOR).find((c) => e.message.includes(c)) : undefined;
    if (codigo) throw new ErrorFactura(MENSAJES_EMISOR[codigo]);
    throw e;
  }
}

export type { TasaIsv };
