/**
 * CAPA: Dominio. Mensajes de WhatsApp (link del portal y confirmación del
 * pedido) y enlaces wa.me. Sin red ni base de datos: se prueban en memoria.
 *
 * Dos formas de mandar:
 * - wa.me: abre el WhatsApp de quien toca el botón con el mensaje listo. Gratis.
 * - Automático (Twilio): lo manda el servidor. Ver lib/infra/sms-twilio.ts.
 */

import { normalizarTelefono } from "./recordatorio";

const moneda = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });
const cantidad = new Intl.NumberFormat("es-HN", { maximumFractionDigits: 2 });

/** Cuántos productos se listan en la confirmación antes de resumir "y N más". */
export const MAX_LINEAS_CONFIRMACION = 8;

/**
 * Enlace https://wa.me/… que abre el chat con el texto escrito. Si el teléfono
 * no sirve (vacío, fijo, mal escrito), abre WhatsApp para elegir el contacto.
 */
export function enlaceWhatsApp(telefono: string | null | undefined, texto: string): string {
  const numero = normalizarTelefono(telefono)?.replace(/^\+/, "");
  const ruta = numero ? `https://wa.me/${numero}` : "https://wa.me/";
  return `${ruta}?text=${encodeURIComponent(texto)}`;
}

/** Mensaje con el link del portal para que el cliente pida solo. */
export function mensajePortal(datos: { negocio: string; empresa: string; enlace: string }): string {
  return [
    `Hola ${datos.negocio.trim()} 👋`,
    `Este es tu enlace para hacer pedidos a ${datos.empresa.trim()}. Ahí ves el catálogo con tus precios y armas el pedido cuando quieras:`,
    datos.enlace,
    "Guárdalo: siempre es el mismo.",
  ].join("\n");
}

export type LineaConfirmacion = { nombre: string; cantidad: number };

export type DatosConfirmacion = {
  negocio: string;
  empresa: string;
  numeroPedido: number;
  total: number;
  lineas: readonly LineaConfirmacion[];
  /** Fecha de entrega ya escrita para personas ("viernes 18 de diciembre"). */
  entrega?: string | null;
  /** Link del portal, para que vea o repita el pedido. */
  enlace?: string | null;
};

/** Mensaje de "recibimos tu pedido" con el detalle y el total. */
export function mensajeConfirmacion(datos: DatosConfirmacion): string {
  const visibles = datos.lineas.slice(0, MAX_LINEAS_CONFIRMACION);
  const resto = datos.lineas.length - visibles.length;
  const partes = [
    `Hola ${datos.negocio.trim()}, ${datos.empresa.trim()} recibió tu pedido #${datos.numeroPedido} ✅`,
    "",
    ...visibles.map((l) => `• ${cantidad.format(l.cantidad)} × ${l.nombre.trim()}`),
    ...(resto > 0 ? [`• y ${resto} producto${resto === 1 ? "" : "s"} más`] : []),
    "",
    `Total: ${moneda.format(datos.total)}`,
  ];
  if (datos.entrega) partes.push(`Entrega: ${datos.entrega}`);
  if (datos.enlace) partes.push("", `Ver o hacer otro pedido: ${datos.enlace}`);
  return partes.join("\n");
}
