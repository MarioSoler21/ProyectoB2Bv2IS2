/**
 * CAPA: Adaptador (infraestructura).
 *
 * Enviador de mensajes con la API REST de Twilio (sin SDK: un POST con
 * fetch). El canal por defecto es WhatsApp; con RECORDATORIOS_CANAL=sms sale
 * por SMS. Es la misma API: para WhatsApp, Twilio pide "whatsapp:" delante de
 * los dos números. Si faltan las credenciales, devuelve un enviador simulado
 * que no manda nada y solo deja el log: así se prueba todo el flujo sin gastar.
 *
 * Variables (en Vercel, nunca en el repo):
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y
 *   TWILIO_FROM (número de Twilio habilitado para WhatsApp, +1…; en el
 *   sandbox es +14155238886) o TWILIO_MESSAGING_SERVICE_SID.
 *   RECORDATORIOS_CANAL (opcional): whatsapp (por defecto) o sms.
 *   TWILIO_CONTENT_SID (opcional, solo WhatsApp): plantilla aprobada (HX…).
 *   Fuera de la ventana de 24 h WhatsApp rechaza el texto libre (error 21654,
 *   "ContentSid Required"); con la plantilla el mensaje sale siempre. Las
 *   variables van en el orden de variablesPlantilla (dominio).
 */

import type { EnviadorMensajes, ResultadoEnvio } from "@/lib/aplicacion/enviar-recordatorios";
import { variablesPlantilla, type Canal, type DatosRecordatorio } from "@/lib/domain/recordatorio";
import { log } from "@/lib/observabilidad/log";

const TIEMPO_MAXIMO_MS = 10_000;

type ConfigTwilio = {
  accountSid: string;
  authToken: string;
  from?: string;
  messagingServiceSid?: string;
  canal?: Canal;
  contentSid?: string;
};

/** "+50499990000" → "whatsapp:+50499990000" (sin duplicar el prefijo). */
export function direccionWhatsapp(numero: string): string {
  return numero.startsWith("whatsapp:") ? numero : `whatsapp:${numero}`;
}

export function mensajeroTwilio(config: ConfigTwilio, hacerFetch: typeof fetch = fetch): EnviadorMensajes {
  const canal = config.canal ?? "whatsapp";
  const direccion = (numero: string) => (canal === "whatsapp" ? direccionWhatsapp(numero) : numero);
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`;
  const autorizacion = `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`;

  return {
    simulado: false,
    canal,
    async enviar(destino: string, texto: string, datosPlantilla?: DatosRecordatorio): Promise<ResultadoEnvio> {
      const cuerpo = new URLSearchParams({ To: direccion(destino) });
      if (canal === "whatsapp" && config.contentSid && datosPlantilla) {
        cuerpo.set("ContentSid", config.contentSid);
        cuerpo.set("ContentVariables", JSON.stringify(variablesPlantilla(datosPlantilla)));
      } else {
        cuerpo.set("Body", texto);
      }
      if (config.messagingServiceSid) cuerpo.set("MessagingServiceSid", config.messagingServiceSid);
      else if (config.from) cuerpo.set("From", direccion(config.from));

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
export function mensajeroSimulado(canal: Canal = "whatsapp"): EnviadorMensajes {
  return {
    simulado: true,
    canal,
    async enviar(_destino: string, texto: string): Promise<ResultadoEnvio> {
      log.info("recordatorios.mensaje_simulado", { canal, largo: texto.length });
      return { ok: true, id: "simulado" };
    },
  };
}

/** Canal elegido en el entorno: WhatsApp salvo que diga "sms". */
export function canalDesdeEntorno(env: Record<string, string | undefined> = process.env): Canal {
  return env.RECORDATORIOS_CANAL?.trim().toLowerCase() === "sms" ? "sms" : "whatsapp";
}

/** true si hay credenciales de Twilio: sin ellas los envíos quedan "simulados". */
export function proveedorConfigurado(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(
    env.TWILIO_ACCOUNT_SID?.trim() &&
      env.TWILIO_AUTH_TOKEN?.trim() &&
      (env.TWILIO_FROM?.trim() || env.TWILIO_MESSAGING_SERVICE_SID?.trim()),
  );
}

export function mensajeroDesdeEntorno(env: Record<string, string | undefined> = process.env): EnviadorMensajes {
  const canal = canalDesdeEntorno(env);
  if (!proveedorConfigurado(env)) return mensajeroSimulado(canal);
  return mensajeroTwilio({
    accountSid: env.TWILIO_ACCOUNT_SID!.trim(),
    authToken: env.TWILIO_AUTH_TOKEN!.trim(),
    from: env.TWILIO_FROM?.trim() || undefined,
    messagingServiceSid: env.TWILIO_MESSAGING_SERVICE_SID?.trim() || undefined,
    contentSid: env.TWILIO_CONTENT_SID?.trim() || undefined,
    canal,
  });
}
