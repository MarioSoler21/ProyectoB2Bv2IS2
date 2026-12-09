import "server-only";

import { randomUUID } from "node:crypto";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * CAPA: Adaptador — fotos de productos en Supabase Storage (bucket público
 * "productos", una carpeta por empresa). Lo usan el formulario de producto
 * (foto subida a mano) y la importación con IA (fotos sacadas del catálogo).
 */

const BUCKET = "productos";

export const MAX_BYTES_IMAGEN = 2 * 1024 * 1024;

const EXT_IMAGEN: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/** Mensaje de error si la foto no se puede aceptar; null si está bien. */
export function problemaImagen(tipo: string, bytes: number): string | null {
  if (!EXT_IMAGEN[tipo]) return "Formato no soportado: usa PNG, JPG o WEBP.";
  if (bytes > MAX_BYTES_IMAGEN) return "La foto pesa más de 2 MB.";
  return null;
}

/** Sube una foto y devuelve su URL pública. Lanza si Storage falla. */
export async function subirImagenProducto(
  tenantId: number | string,
  datos: Blob | Uint8Array,
  tipo: string,
): Promise<string> {
  const ext = EXT_IMAGEN[tipo];
  if (!ext) throw new Error(`Tipo de imagen no soportado: ${tipo}`);

  const supabase = createAdminClient();
  const ruta = `tenant-${tenantId}/${randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, datos, { contentType: tipo, cacheControl: "31536000", upsert: false });
  if (error) throw error;

  return supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
}
