import "server-only";

import { after } from "next/server";

import { confirmarPedidoWhatsApp, type PedidoParaConfirmar } from "@/lib/aplicacion/confirmar-pedido-whatsapp";
import { repoConfirmacionesSupabase } from "@/lib/infra/repo-confirmaciones-supabase";
import { enviadorWhatsAppDesdeEntorno, plantillasWhatsApp } from "@/lib/infra/sms-twilio";
import { log } from "@/lib/observabilidad/log";
import { URL_SITIO } from "@/lib/sitio";

/** Link del portal del cliente, siempre en el dominio oficial. */
export function enlacePortal(token: string): string {
  return new URL(`/pedidos/${encodeURIComponent(token)}/cliente`, URL_SITIO).toString();
}

/**
 * Programa la confirmación por WhatsApp de los pedidos recién creados para
 * después de responder: el cliente no espera a Twilio y, si falla, el pedido
 * ya quedó guardado.
 */
export function confirmarPedidosDespues(tenantId: number, numeros: readonly number[]): void {
  if (numeros.length === 0) return;
  after(async () => {
    const deps = {
      repo: repoConfirmacionesSupabase(),
      whatsapp: enviadorWhatsAppDesdeEntorno(),
      plantilla: plantillasWhatsApp().confirmacion,
      enlacePortal,
    };
    for (const numero of numeros) {
      const resultado = await confirmarPedidoWhatsApp(deps, tenantId, numero);
      log.info("whatsapp.confirmacion", { empresa: tenantId, pedido: numero, resultado });
    }
  });
}

/** Datos de un pedido para armar el botón "Enviar por WhatsApp". */
export async function pedidoParaWhatsApp(tenantId: number, numeroPedido: number): Promise<PedidoParaConfirmar | null> {
  try {
    return await repoConfirmacionesSupabase().pedido(tenantId, numeroPedido);
  } catch (e) {
    log.warn("whatsapp.pedido_no_disponible", { error: e instanceof Error ? e.message : String(e) });
    return null;
  }
}
