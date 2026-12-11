"use client";

import { useRef, useTransition } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { FotoProducto } from "@/components/producto/foto-producto";
import { comprimirImagen } from "@/lib/imagen/comprimir";

import { cambiarFotoProducto } from "./actions";

/**
 * Miniatura del producto que, al tocarla, abre la cámara (en el celular) y
 * guarda la foto en ese producto. Para fotografiar el inventario recorriendo
 * la bodega, sin abrir el formulario de cada uno.
 */
export function FotoRapida({
  id,
  url,
  nombre,
  categoria,
  className = "size-10",
}: {
  className?: string;
  id: number;
  url: string | null;
  nombre: string;
  categoria: string | null | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [guardando, iniciar] = useTransition();

  function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original) return;
    iniciar(async () => {
      const archivo = await comprimirImagen(original);
      const datos = new FormData();
      datos.set("id", String(id));
      datos.set("imagen", archivo);
      const resultado = await cambiarFotoProducto(datos);
      if (resultado.ok) toast.success(`Foto guardada en «${nombre}».`);
      else toast.error(resultado.error);
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={guardando}
        onClick={() => input.current?.click()}
        aria-label={`Tomar foto de ${nombre}`}
        title="Tomar foto"
        className="group relative block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <FotoProducto url={url} nombre={nombre} categoria={categoria} className={className} />
        <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
          {guardando ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Camera className="size-3" aria-hidden />}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={alElegir}
      />
    </>
  );
}
