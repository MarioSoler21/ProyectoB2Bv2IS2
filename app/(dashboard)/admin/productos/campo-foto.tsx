"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FotoProducto } from "@/components/producto/foto-producto";

/**
 * Foto del producto en el formulario: elegir una nueva (con vista previa) o
 * quitar la actual. Manda el archivo en "imagen" y, si se quitó,
 * "quitar_imagen=true"; la acción del servidor la valida y la sube.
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
  const input = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [quitada, setQuitada] = useState(false);

  // Libera la URL temporal de la vista previa al cambiarla o al cerrar.
  useEffect(
    () => () => {
      if (previa) URL.revokeObjectURL(previa);
    },
    [previa],
  );

  const mostrada = previa ?? (quitada ? null : actual);

  function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    setPrevia(archivo ? URL.createObjectURL(archivo) : null);
    if (archivo) setQuitada(false);
  }

  function quitar() {
    if (input.current) input.current.value = "";
    setPrevia(null);
    setQuitada(true);
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor="imagen">Foto</Label>
      <div className="flex items-center gap-3">
        <FotoProducto url={mostrada} nombre={nombre || "Producto"} className="size-20 border" />
        <div className="flex flex-col items-start gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
            <ImagePlus className="size-4" />
            {mostrada ? "Cambiar foto" : "Subir foto"}
          </Button>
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
          <p className="text-xs text-muted-foreground">PNG, JPG o WEBP, hasta 2 MB.</p>
        </div>
      </div>
      <input
        ref={input}
        id="imagen"
        name="imagen"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={elegir}
      />
      {quitada && <input type="hidden" name="quitar_imagen" value="true" />}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
