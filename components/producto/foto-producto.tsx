import { Package } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Foto de un producto, o un ícono de caja si no tiene. La foto se muestra
 * entera (object-contain): las de catálogo suelen ser de formas distintas y
 * recortarlas esconde la presentación (el tamaño del envase, la marca).
 *
 * <img> normal y no next/image: las fotos ya vienen achicadas (la IA las pasa
 * a WEBP de ~800 px) y pueden ser enlaces https de cualquier dominio.
 */
export function FotoProducto({
  url,
  nombre,
  className,
}: {
  url: string | null | undefined;
  nombre: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/60",
        className,
      )}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={nombre}
          loading="lazy"
          decoding="async"
          className="size-full object-contain"
        />
      ) : (
        <Package className="size-1/2 max-h-10 max-w-10 text-muted-foreground/50" aria-hidden />
      )}
    </div>
  );
}
