/**
 * Achica una foto en el navegador antes de subirla. Las de la cámara del
 * celular pesan 3–12 MB y el límite es 2 MB: se lleva el lado mayor a
 * `ladoMaximo` px y se re-codifica en WEBP (o JPEG si el navegador no sabe
 * WEBP, como Safari viejo). Si algo falla, devuelve el archivo original y el
 * servidor decide.
 */
export async function comprimirImagen(
  archivo: File,
  { ladoMaximo = 1280, calidad = 0.82 }: { ladoMaximo?: number; calidad?: number } = {},
): Promise<File> {
  if (!archivo.type.startsWith("image/")) return archivo;
  try {
    // imageOrientation: respeta la rotación EXIF de las fotos del celular.
    const bitmap = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height));
    const ancho = Math.round(bitmap.width * escala);
    const alto = Math.round(bitmap.height * escala);

    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext("2d");
    if (!ctx) return archivo;
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close();

    const aBlob = (tipo: string) =>
      new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, tipo, calidad));
    let blob = await aBlob("image/webp");
    if (!blob || blob.type !== "image/webp") blob = await aBlob("image/jpeg");
    if (!blob || blob.size >= archivo.size) return archivo;

    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    const base = archivo.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${base}.${extension}`, { type: blob.type });
  } catch {
    return archivo;
  }
}
