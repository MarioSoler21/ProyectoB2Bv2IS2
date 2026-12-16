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
 *
 * WhatsApp usa la misma API con "whatsapp:" delante de los números:
 *   TWILIO_WHATSAPP_FROM (número de WhatsApp Business aprobado, +…).
 * Para escribirle a alguien que no escribió en las últimas 24 h, Meta exige
 * una plantilla aprobada: TWILIO_WA_PLANTILLA_RECORDATORIO y
 * TWILIO_WA_PLANTILLA_CONFIRMACION (ContentSid HX…). Sin plantilla se manda
 * el texto libre, que solo llega dentro de esa ventana (o en el sandbox).
 */

import type { EnviadorSms, PlantillaMensaje, ResultadoSms } from "@/lib/aplicacion/enviar-recordatorios";
import { log } from "@/lib/observabilidad/log";

const TIEMPO_MAXIMO_MS = 10_000;

type ConfigTwilio = {
  accountSid: string;
  authToken: string;
  from?: string;
  messagingServiceSid?: string;
  /** "whatsapp" antepone "whatsapp:" a los números. Por defecto, SMS. */
  canal?: "sms" | "whatsapp";
};

export function smsTwilio(config: ConfigTwilio, hacerFetch: typeof fetch = fetch): EnviadorSms {
  const prefijo = config.canal === "whatsapp" ? "whatsapp:" : "";
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`;
  const autorizacion = `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`;

  return {
    simulado: false,
    async enviar(destino: string, texto: string, plantilla?: PlantillaMensaje): Promise<ResultadoSms> {
      const cuerpo = new URLSearchParams({ To: `${prefijo}${destino}` });
      if (plantilla) {
        cuerpo.set("ContentSid", plantilla.contentSid);
        cuerpo.set("ContentVariables", JSON.stringify(plantilla.variables));
      } else {
        cuerpo.set("Body", texto);
      }
      if (config.messagingServiceSid) cuerpo.set("MessagingServiceSid", config.messagingServiceSid);
      else if (config.from) cuerpo.set("From", `${prefijo}${config.from.replace(/^whatsapp:/, "")}`);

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

/** No manda nada por WhatsApp: para probar sin número de WhatsApp Business. */
export const whatsappSimulado: EnviadorSms = {
  simulado: true,
  async enviar(_destino: string, texto: string): Promise<ResultadoSms> {
    log.info("whatsapp.simulado", { largo: texto.length });
    return { ok: true, id: "simulado" };
  },
};

/** true si hay credenciales de Twilio y número de WhatsApp. */
export function whatsappConfigurado(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.TWILIO_ACCOUNT_SID?.trim() && env.TWILIO_AUTH_TOKEN?.trim() && env.TWILIO_WHATSAPP_FROM?.trim());
}

export function enviadorWhatsAppDesdeEntorno(env: Record<string, string | undefined> = process.env): EnviadorSms {
  if (!whatsappConfigurado(env)) return whatsappSimulado;
  return smsTwilio({
    accountSid: env.TWILIO_ACCOUNT_SID!.trim(),
    authToken: env.TWILIO_AUTH_TOKEN!.trim(),
    from: env.TWILIO_WHATSAPP_FROM!.trim(),
    canal: "whatsapp",
  });
}

/** ContentSid de las plantillas aprobadas por Meta (opcionales). */
export function plantillasWhatsApp(env: Record<string, string | undefined> = process.env) {
  return {
    recordatorio: env.TWILIO_WA_PLANTILLA_RECORDATORIO?.trim() || null,
    confirmacion: env.TWILIO_WA_PLANTILLA_CONFIRMACION?.trim() || null,
  };
}
