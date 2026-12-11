"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FotoProducto } from "@/components/producto/foto-producto";
import { comprimirImagen } from "@/lib/imagen/comprimir";

/**
 * Foto del producto en el formulario: tomarla con la cámara (en el celular
 * abre la cámara trasera) o elegirla de la galería, con vista previa, o
 * quitar la actual. La foto se achica en el navegador y va en "imagen"; si se
 * quitó, "quitar_imagen=true". La acción del servidor la valida y la sube.
 */
export function CampoFoto({
  actual,
  nombre,
  error,
}: {
  actual: string | null;
  nombre: string;
  error?: string;
}) {
  // El que viaja en el formulario; los otros dos solo sirven para elegir.
  const campo = useRef<HTMLInputElement>(null);
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [quitada, setQuitada] = useState(false);
  const [procesando, setProcesando] = useState(false);

  // Libera la URL temporal de la vista previa al cambiarla o al cerrar.
  useEffect(
    () => () => {
      if (previa) URL.revokeObjectURL(previa);
    },
    [previa],
  );

  const mostrada = previa ?? (quitada ? null : actual);

  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const original = e.target.files?.[0];
    e.target.value = "";
    if (!original || !campo.current) return;
    setProcesando(true);
    const archivo = await comprimirImagen(original);
    const lista = new DataTransfer();
    lista.items.add(archivo);
    campo.current.files = lista.files;
    setPrevia(URL.createObjectURL(archivo));
    setQuitada(false);
    setProcesando(false);
  }

  function quitar() {
    if (campo.current) campo.current.value = "";
    setPrevia(null);
    setQuitada(true);
  }

  return (
    <div className="space-y-1.5">
      <Label>Foto</Label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => camara.current?.click()}
          aria-label="Tomar foto del producto"
          className="relative shrink-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <FotoProducto url={mostrada} nombre={nombre || "Producto"} className="size-20 border" />
          {procesando && (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-background/70">
              <Loader2 className="size-5 animate-spin" aria-hidden />
            </span>
          )}
        </button>
        <div className="flex flex-col items-start gap-1.5">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={procesando}
              onClick={() => camara.current?.click()}
            >
              <Camera className="size-4" />
              Tomar foto
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={procesando}
              onClick={() => galeria.current?.click()}
            >
              <ImagePlus className="size-4" />
              Galería
            </Button>
          </div>
          {mostrada && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-destructive"
              onClick={quitar}
            >
              <Trash2 className="size-4" />
              Quitar
            </Button>
          )}
        </div>
      </div>
      {/* capture="environment": en el celular abre directo la cámara trasera. */}
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={elegir}
      />
      <input
        ref={galeria}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={elegir}
      />
      <input ref={campo} name="imagen" type="file" className="sr-only" tabIndex={-1} aria-hidden />
      {quitada && <input type="hidden" name="quitar_imagen" value="true" />}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
