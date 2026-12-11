/**
 * CAPA: Adaptador (infraestructura).
 *
 * Cifrado de credenciales de terceros (ERP) con AES-256-GCM. La clave vive
 * en la variable ERP_CREDENCIALES_CLAVE (32 bytes en base64), nunca en la
 * base. Cada texto cifrado va atado a un "contexto" (el tenant) como datos
 * autenticados: si alguien copia el valor a otra empresa, no se descifra.
 *
 * Formato: v1.<iv>.<tag>.<datos>, en base64url.
 */

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1";
const ALGORITMO = "aes-256-gcm";

export class ClaveCifradoInvalida extends Error {
  constructor() {
    super("Falta ERP_CREDENCIALES_CLAVE o no es de 32 bytes en base64.");
    this.name = "ClaveCifradoInvalida";
  }
}

export function claveDesdeEntorno(valor: string | undefined = process.env.ERP_CREDENCIALES_CLAVE): Buffer {
  const clave = Buffer.from(valor?.trim() ?? "", "base64");
  if (clave.length !== 32) throw new ClaveCifradoInvalida();
  return clave;
}

/** Contexto que ata el texto cifrado a una empresa. */
export const contextoTenant = (tenantId: number | string) => `tenant:${tenantId}`;

export function cifrar(texto: string, contexto: string, clave: Buffer = claveDesdeEntorno()): string {
  const iv = randomBytes(12);
  const cifrador = createCipheriv(ALGORITMO, clave, iv);
  cifrador.setAAD(Buffer.from(contexto));
  const datos = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final()]);
  const tag = cifrador.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), datos.toString("base64url")].join(".");
}

/** Lanza un error si el texto fue alterado, es de otro contexto o la clave no es la misma. */
export function descifrar(cifrado: string, contexto: string, clave: Buffer = claveDesdeEntorno()): string {
  const [version, iv, tag, datos] = cifrado.split(".");
  if (version !== VERSION || !iv || !tag || datos === undefined) throw new Error("Credenciales con formato desconocido.");
  const descifrador = createDecipheriv(ALGORITMO, clave, Buffer.from(iv, "base64url"));
  descifrador.setAAD(Buffer.from(contexto));
  descifrador.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([descifrador.update(Buffer.from(datos, "base64url")), descifrador.final()]).toString("utf8");
}
