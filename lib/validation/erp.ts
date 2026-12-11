import { z } from "zod";

/**
 * Datos que pide el formulario de Admin → Integraciones para cada ERP.
 * `config` no es secreto (se guarda tal cual); `secretos` se cifra antes de
 * guardarse y nunca vuelve al navegador.
 */

const texto = z.string().trim();
const requerido = texto.min(1, "Requerido");
const opcional = texto.optional().transform((v) => (v ? v : undefined));

/**
 * Hosts que nunca se aceptan como dirección de un ERP: la red local del
 * servidor y direcciones IP privadas o reservadas (evita que el servidor de
 * Pedidly se use para llegar a servicios internos).
 */
export function hostPermitido(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (h.includes(":")) return false; // IPv6 literal
  const ip = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!ip) return true;
  const [a, b] = [Number(ip[1]), Number(ip[2])];
  return !(
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/** URL https sin usuario/contraseña embebidos y sin barra final. */
const urlHttps = requerido
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.username && !u.password && !u.search && !u.hash && hostPermitido(u.hostname);
    } catch {
      return false;
    }
  }, "Debe ser una dirección https:// pública (sin usuario, ? ni #)")
  .transform((v) => v.replace(/\/+$/, ""));

export const configSapSchema = z.object({
  url: urlHttps, // https://servidor:50000/b1s/v2
  baseDatos: requerido, // CompanyDB
  listaPrecios: opcional.refine((v) => v === undefined || /^\d+$/.test(v), "Número de la lista de precios"),
});
export const secretosSapSchema = z.object({ usuario: requerido, contrasena: requerido });

export const configOdooSchema = z.object({
  url: urlHttps, // https://empresa.odoo.com
  baseDatos: requerido,
  api: z.enum(["json2", "jsonrpc"]),
  usuario: opcional, // login; solo JSON-RPC
});
export const secretosOdooSchema = z.object({ apiKey: requerido });

export const configBcSchema = z.object({
  tenant: requerido.regex(/^[A-Za-z0-9.-]+$/, "Dominio (empresa.com) o ID del tenant"), // Microsoft Entra
  entorno: requerido.regex(/^[A-Za-z0-9_-]+$/, "Solo letras, números, - y _"),
  compania: opcional, // id (GUID) o nombre de la compañía; vacío = la única que haya
});
export const secretosBcSchema = z.object({ clientId: requerido, clientSecret: requerido });

export const ESQUEMAS_ERP = {
  sap_b1: { config: configSapSchema, secretos: secretosSapSchema },
  odoo: { config: configOdooSchema, secretos: secretosOdooSchema },
  business_central: { config: configBcSchema, secretos: secretosBcSchema },
} as const;

export type ConfigSap = z.infer<typeof configSapSchema>;
export type SecretosSap = z.infer<typeof secretosSapSchema>;
export type ConfigOdoo = z.infer<typeof configOdooSchema>;
export type SecretosOdoo = z.infer<typeof secretosOdooSchema>;
export type ConfigBc = z.infer<typeof configBcSchema>;
export type SecretosBc = z.infer<typeof secretosBcSchema>;
