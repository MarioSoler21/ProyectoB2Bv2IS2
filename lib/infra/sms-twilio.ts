/**
 * CAPA: Adaptador (infraestructura).
 *
 * Enviador de SMS con la API REST de Twilio (sin SDK: un POST con fetch).
 * Si faltan las credenciales en el entorno, devuelve un enviador simulado
 * que no manda nada y solo deja el log: así se puede probar todo el flujo
 * sin gastar mensajes.
 *
 * Variables (en Vercel, nunca en el repo):
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y
 *   TWILIO_FROM (número de Twilio, +1…) o TWILIO_MESSAGING_SERVICE_SID.
 */

import type { EnviadorSms, ResultadoSms } from "@/lib/aplicacion/enviar-recordatorios";
import { log } from "@/lib/observabilidad/log";

const TIEMPO_MAXIMO_MS = 10_000;

type ConfigTwilio = {
  accountSid: string;
  authToken: string;
  from?: string;
  messagingServiceSid?: string;
};

export function smsTwilio(config: ConfigTwilio, hacerFetch: typeof fetch = fetch): EnviadorSms {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`;
  const autorizacion = `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`;

  return {
    simulado: false,
    async enviar(destino: string, texto: string): Promise<ResultadoSms> {
      const cuerpo = new URLSearchParams({ To: destino, Body: texto });
      if (config.messagingServiceSid) cuerpo.set("MessagingServiceSid", config.messagingServiceSid);
      else if (config.from) cuerpo.set("From", config.from);

      try {
        const respuesta = await hacerFetch(url, {
          method: "POST",
          headers: { authorization: autorizacion, "content-type": "application/x-www-form-urlencoded" },
          body: cuerpo,
          signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
          cache: "no-store",
        });
        const datos = (await respuesta.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
        if (respuesta.ok && datos.sid) return { ok: true, id: datos.sid };
        return { ok: false, error: `Twilio ${respuesta.status}${datos.code ? ` (${datos.code})` : ""}: ${datos.message ?? "sin detalle"}` };
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : "No se pudo contactar a Twilio" };
      }
    },
  };
}

/** No manda nada: para probar sin proveedor configurado. */
export const smsSimulado: EnviadorSms = {
  simulado: true,
  async enviar(_destino: string, texto: string): Promise<ResultadoSms> {
    log.info("recordatorios.sms_simulado", { largo: texto.length });
    return { ok: true, id: "simulado" };
  },
};

export function enviadorSmsDesdeEntorno(env: Record<string, string | undefined> = process.env): EnviadorSms {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  const from = env.TWILIO_FROM?.trim();
  const messagingServiceSid = env.TWILIO_MESSAGING_SERVICE_SID?.trim();
  if (accountSid && authToken && (from || messagingServiceSid)) {
    return smsTwilio({ accountSid, authToken, from, messagingServiceSid });
  }
  return smsSimulado;
}
