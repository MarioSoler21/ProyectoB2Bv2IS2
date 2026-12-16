"use server";

import { medir } from "@/lib/observabilidad/log";
import { revalidatePath } from "next/cache";

import { enviarPedidos, getClientePorToken } from "@/lib/data/portal";
import { confirmarPedidosDespues } from "@/lib/data/whatsapp";
import type { ResultadoEnvio } from "@/lib/portal/types";

/**
 * Envía el carrito del portal (sin login). Es un endpoint público: el token
 * identifica al cliente y `pedidos` se valida completo en el servicio.
 */
export async function enviarCarrito(token: unknown, pedidos: unknown): Promise<ResultadoEnvio> {
  if (typeof token !== "string" || token === "") {
    return { ok: false, error: "El enlace no es válido." };
  }

  try {
    // medir deja el log con duración y, si falla, el error.
    const resultado = await medir("portal.enviar_carrito", () => enviarPedidos(token, pedidos));
    if (resultado.ok) {
      revalidatePath(`/pedidos/${encodeURIComponent(token)}/cliente`);
      // Confirmación por WhatsApp si la empresa la tiene encendida.
      const cliente = await getClientePorToken(token).catch(() => null);
      if (cliente) confirmarPedidosDespues(cliente.tenantId, resultado.numeros);
    }
    return resultado;
  } catch {
    return { ok: false, error: "No pudimos enviar tu pedido. Intenta de nuevo en un momento." };
  }
}
