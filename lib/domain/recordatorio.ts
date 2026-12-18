/**
 * CAPA: Dominio. Reglas puras del recordatorio por WhatsApp o SMS ("hoy te
 * tocaba pedir y todavía no pediste"). Sin base de datos ni proveedor: se
 * prueban con datos en memoria.
 */

import { diaSemana } from "@/lib/portal/fechas";
import type { FechaISO } from "@/lib/portal/types";

/** Por dónde sale el recordatorio. WhatsApp es el canal por defecto. */
export type Canal = "whatsapp" | "sms";

/** Código de país por defecto (Honduras) para números escritos sin "+". */
export const CODIGO_PAIS = "504";

/** Hora por defecto (24 h, hora de Honduras) y la última en que se envía. */
export const HORA_PREDETERMINADA = 14;
export const HORA_MINIMA = 6;
export const HORA_MAXIMA = 19;

/** Cuántas veces tuvo que haber pedido ese día de la semana para tomarlo como "su día". */
export const MINIMO_PEDIDOS_MISMO_DIA = 2;
/** Ventana de historial que se mira (8 semanas). */
export const DIAS_HISTORIAL = 56;

export const MENSAJE_PREDETERMINADO =
  "Hola {negocio}, hoy es tu día de pedido con {empresa}. Haz tu pedido aquí: {enlace}";

/** Largo de un SMS simple; más largo se cobra como varios mensajes. */
export const LARGO_SMS = 160;

/**
 * Pasa un teléfono escrito a mano ("9999-0000", "+504 3311 2233",
 * "504-8877-6655") al formato internacional E.164 ("+50499990000").
 * Devuelve null si no parece un celular: los fijos de Honduras empiezan con 2
 * y no tienen WhatsApp ni reciben SMS.
 */
export function normalizarTelefono(texto: string | null | undefined, codigoPais = CODIGO_PAIS): string | null {
  if (!texto) return null;
  const limpio = texto.trim();
  const digitos = limpio.replace(/\D/g, "");
  if (digitos.length === 0) return null;

  const local = digitos.startsWith(codigoPais) && digitos.length === codigoPais.length + 8
    ? digitos.slice(codigoPais.length)
    : digitos;

  if (local.length === 8) {
    if (codigoPais === "504" && !/^[3789]/.test(local)) return null;
    return `+${codigoPais}${local}`;
  }
  // Número de otro país escrito con "+": se acepta si tiene un largo razonable.
  if (limpio.startsWith("+") && digitos.length >= 10 && digitos.length <= 15) return `+${digitos}`;
  return null;
}

/**
 * ¿Hoy es día de pedido para este cliente? Sí, si el admin le armó una
 * plantilla para este día de la semana, o si en las últimas semanas pidió
 * este mismo día al menos MINIMO_PEDIDOS_MISMO_DIA veces.
 *
 * @param diasPlantilla días de la semana (0 = domingo) con plantilla manual.
 * @param diasDePedido fechas (hora de Honduras) en que hizo pedidos recientes.
 */
export function leTocaPedirHoy(
  hoy: FechaISO,
  diasPlantilla: ReadonlySet<number>,
  diasDePedido: readonly FechaISO[],
): boolean {
  const dia = diaSemana(hoy);
  if (diasPlantilla.has(dia)) return true;
  const distintos = new Set(diasDePedido.filter((f) => f < hoy && diaSemana(f) === dia));
  return distintos.size >= MINIMO_PEDIDOS_MISMO_DIA;
}

/** ¿Ya pidió hoy? (cualquier pedido no anulado creado hoy, por él o por su vendedor). */
export function yaPidioHoy(hoy: FechaISO, diasDePedido: readonly FechaISO[]): boolean {
  return diasDePedido.includes(hoy);
}

/**
 * ¿Toca enviar en esta corrida? Desde la hora configurada hasta HORA_MAXIMA.
 * El proceso corre cada hora: si una corrida falla, la siguiente lo intenta
 * de nuevo, y la base impide mandar dos veces el mismo día.
 */
export function esHoraDeEnviar(horaActual: number, horaConfigurada: number): boolean {
  return horaActual >= horaConfigurada && horaActual <= HORA_MAXIMA;
}

// Alfabeto GSM-7 de los SMS: con cualquier otro carácter el mensaje pasa a
// Unicode y entran 70 caracteres por SMS en vez de 160. Los de EXTENSION
// ocupan 2 lugares.
const GSM_BASICO = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
const GSM_EXTENSION = new Set("^{}\\[~]|€");
const SIN_TILDE: Record<string, string> = { á: "a", í: "i", ó: "o", ú: "u", Á: "A", Í: "I", Ó: "O", Ú: "U", "“": '"', "”": '"', "‘": "'", "’": "'" };

/** Quita las tildes que no existen en GSM-7 (á í ó ú): el SMS sigue costando 1 mensaje. */
export function aTextoSms(texto: string): string {
  return [...texto].map((c) => SIN_TILDE[c] ?? c).join("");
}

/** Cuántos SMS se cobran por este texto (1 si entra en uno). */
export function segmentosSms(texto: string): { segmentos: number; caracteres: number; unicode: boolean } {
  const caracteres = [...texto];
  const unicode = caracteres.some((c) => !GSM_BASICO.has(c) && !GSM_EXTENSION.has(c));
  if (unicode) {
    const n = caracteres.length;
    return { segmentos: n <= 70 ? 1 : Math.ceil(n / 67), caracteres: n, unicode };
  }
  const n = caracteres.reduce((total, c) => total + (GSM_EXTENSION.has(c) ? 2 : 1), 0);
  return { segmentos: n <= LARGO_SMS ? 1 : Math.ceil(n / 153), caracteres: n, unicode };
}

/**
 * Arma el texto del recordatorio reemplazando {negocio}, {contacto},
 * {empresa} y {enlace}. Por SMS quita las tildes que encarecen el mensaje;
 * por WhatsApp el texto queda tal cual.
 */
export function armarMensaje(
  plantilla: string | null | undefined,
  datos: DatosRecordatorio,
  canal: Canal = "whatsapp",
): string {
  const base = plantilla?.trim() || MENSAJE_PREDETERMINADO;
  const texto = base
    .replaceAll("{negocio}", datos.negocio.trim())
    .replaceAll("{contacto}", (datos.contacto ?? datos.negocio).trim())
    .replaceAll("{empresa}", datos.empresa.trim());
  // Sin {enlace} el mensaje no sirve: se agrega al final.
  const conEnlace = texto.includes("{enlace}") ? texto.replaceAll("{enlace}", datos.enlace) : `${texto} ${datos.enlace}`;
  return canal === "sms" ? aTextoSms(conEnlace) : conEnlace;
}

export type DatosRecordatorio = { negocio: string; contacto?: string | null; empresa: string; enlace: string };

/**
 * Variables de la plantilla de WhatsApp aprobada (Twilio Content API). La
 * plantilla tiene que usar este orden:
 *   "Hola {{1}}, hoy es tu día de pedido con {{2}}. Haz tu pedido aquí: {{3}}"
 */
export function variablesPlantilla(datos: DatosRecordatorio): Record<"1" | "2" | "3", string> {
  return { "1": datos.negocio.trim(), "2": datos.empresa.trim(), "3": datos.enlace };
}

export type MotivoOmision = "sin_telefono" | "no_le_toca" | "ya_pidio" | "ya_avisado" | "no_quiere";

export type ClienteRecordatorio = {
  id: number;
  negocio: string;
  contacto: string | null;
  telefono: string | null;
  token: string;
  recibirRecordatorios: boolean;
  diasPlantilla: ReadonlySet<number>;
  diasDePedido: readonly FechaISO[];
  yaAvisadoHoy: boolean;
};

/** Decide si a un cliente hay que mandarle el recordatorio hoy, y si no, por qué. */
export function decidirRecordatorio(
  cliente: ClienteRecordatorio,
  hoy: FechaISO,
): { enviar: true; telefono: string } | { enviar: false; motivo: MotivoOmision } {
  if (!cliente.recibirRecordatorios) return { enviar: false, motivo: "no_quiere" };
  if (cliente.yaAvisadoHoy) return { enviar: false, motivo: "ya_avisado" };
  if (yaPidioHoy(hoy, cliente.diasDePedido)) return { enviar: false, motivo: "ya_pidio" };
  if (!leTocaPedirHoy(hoy, cliente.diasPlantilla, cliente.diasDePedido)) return { enviar: false, motivo: "no_le_toca" };
  const telefono = normalizarTelefono(cliente.telefono);
  if (!telefono) return { enviar: false, motivo: "sin_telefono" };
  return { enviar: true, telefono };
}
