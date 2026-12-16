/**
 * CAPA: Caso de uso (aplicación).
 *
 * Manda al cliente la confirmación de su pedido por WhatsApp, si la empresa
 * lo tiene encendido. Recibe el repositorio y el enviador por parámetro:
 * Supabase + Twilio en producción, fakes en memoria en los tests.
 *
 * Nunca lanza: un WhatsApp que no sale no puede tumbar la creación del pedido.
 */

import { normalizarTelefono } from "@/lib/domain/recordatorio";
import { mensajeConfirmacion, type LineaConfirmacion } from "@/lib/domain/whatsapp";
import { etiquetaDia, hoyISO } from "@/lib/portal/fechas";
import type { FechaISO } from "@/lib/portal/types";
import type { EnviadorSms, EstadoEnvio } from "./enviar-recordatorios";

export type PedidoParaConfirmar = {
  pedidoId: number;
  numeroPedido: number;
  clienteId: number;
  /** La empresa tiene encendida la confirmación por WhatsApp. */
  activo: boolean;
  empresa: string;
  negocio: string;
  telefono: string | null;
  token: string;
  total: number;
  fechaEntrega: FechaISO | null;
  lineas: LineaConfirmacion[];
};

export interface ConfirmacionesRepository {
  pedido(tenantId: number, numeroPedido: number): Promise<PedidoParaConfirmar | null>;
  /** Aparta la confirmación del pedido. null = ya se mandó (o se está mandando). */
  reservar(tenantId: number, pedidoId: number, telefono: string): Promise<number | null>;
  completar(id: number, estado: EstadoEnvio, detalle: { proveedorId?: string; error?: string }): Promise<void>;
}

export type ResultadoConfirmacion =
  | "enviado"
  | "simulado"
  | "fallido"
  | "desactivado"
  | "sin_telefono"
  | "ya_enviado"
  | "no_existe";

export async function confirmarPedidoWhatsApp(
  deps: {
    repo: ConfirmacionesRepository;
    whatsapp: EnviadorSms;
    /** ContentSid de la plantilla aprobada de confirmación (opcional). */
    plantilla?: string | null;
    enlacePortal: (token: string) => string;
  },
  tenantId: number,
  numeroPedido: number,
  ahora: Date = new Date(),
): Promise<ResultadoConfirmacion> {
  const { repo, whatsapp } = deps;
  try {
    const pedido = await repo.pedido(tenantId, numeroPedido);
    if (!pedido) return "no_existe";
    if (!pedido.activo) return "desactivado";

    const telefono = normalizarTelefono(pedido.telefono);
    if (!telefono) return "sin_telefono";

    const id = await repo.reservar(tenantId, pedido.pedidoId, telefono);
    if (id === null) return "ya_enviado";

    const enlace = deps.enlacePortal(pedido.token);
    const texto = mensajeConfirmacion({
      negocio: pedido.negocio,
      empresa: pedido.empresa,
      numeroPedido: pedido.numeroPedido,
      total: pedido.total,
      lineas: pedido.lineas,
      entrega: pedido.fechaEntrega ? etiquetaDia(pedido.fechaEntrega, hoyISO(ahora)) : null,
      enlace,
    });
    const plantilla = deps.plantilla
      ? {
          contentSid: deps.plantilla,
          variables: {
            "1": pedido.negocio,
            "2": String(pedido.numeroPedido),
            "3": pedido.total.toFixed(2),
            "4": enlace,
          },
        }
      : undefined;

    const resultado = await whatsapp.enviar(telefono, texto, plantilla);
    if (resultado.ok) {
      const estado = whatsapp.simulado ? "simulado" : "enviado";
      await repo.completar(id, estado, { proveedorId: resultado.id });
      return estado;
    }
    await repo.completar(id, "fallido", { error: resultado.error });
    return "fallido";
  } catch {
    return "fallido";
  }
}
