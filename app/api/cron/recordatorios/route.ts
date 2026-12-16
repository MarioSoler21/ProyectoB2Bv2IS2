/**
 * GET /api/cron/recordatorios — corre el envío de recordatorios (SMS o WhatsApp).
 *
 * Lo llama cada hora .github/workflows/recordatorios.yml con
 * `Authorization: Bearer <CRON_SECRET>`. Sin ese secreto responde 401: así
 * nadie de afuera puede disparar mensajes. Cada empresa decide desde qué
 * hora se envía; la base impide mandar dos veces el mismo día.
 */

import { timingSafeEqual } from "node:crypto";

import { enviarRecordatorios } from "@/lib/aplicacion/enviar-recordatorios";
import { repoRecordatoriosSupabase } from "@/lib/infra/repo-recordatorios-supabase";
import { enviadorSmsDesdeEntorno, enviadorWhatsAppDesdeEntorno, plantillasWhatsApp } from "@/lib/infra/sms-twilio";
import { log, medir } from "@/lib/observabilidad/log";
import { URL_SITIO } from "@/lib/sitio";

export const maxDuration = 60;

function autorizado(cabecera: string | null, secreto: string): boolean {
  const recibido = Buffer.from(cabecera?.replace(/^Bearer\s+/i, "") ?? "");
  const esperado = Buffer.from(secreto);
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET ?? "";
  if (secreto.length < 16) {
    log.error("recordatorios.sin_cron_secret");
    return Response.json({ ok: false, error: "Falta CRON_SECRET en el servidor." }, { status: 503 });
  }
  if (!autorizado(request.headers.get("authorization"), secreto)) {
    return Response.json({ ok: false, error: "No autorizado." }, { status: 401 });
  }

  const sms = enviadorSmsDesdeEntorno();
  const whatsapp = enviadorWhatsAppDesdeEntorno();
  try {
    const resumen = await medir(
      "recordatorios.corrida",
      () =>
        enviarRecordatorios({
          repo: repoRecordatoriosSupabase(),
          sms,
          whatsapp,
          plantillaWhatsApp: plantillasWhatsApp().recordatorio,
          enlacePortal: (token) => new URL(`/pedidos/${encodeURIComponent(token)}/cliente`, URL_SITIO).toString(),
        }),
      { simulado: sms.simulado, whatsappSimulado: whatsapp.simulado },
    );
    log.info("recordatorios.resumen", { ...resumen, simulado: sms.simulado, whatsappSimulado: whatsapp.simulado });
    return Response.json({ ok: true, simulado: sms.simulado, whatsappSimulado: whatsapp.simulado, ...resumen }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "Falló el envío de recordatorios." }, { status: 500 });
  }
}
