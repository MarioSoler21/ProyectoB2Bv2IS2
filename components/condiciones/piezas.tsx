"use client";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Piezas comunes de los editores de condiciones (por cliente y por producto). */

export const moneda = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });

/** "" = sin precio especial; null si no es un número válido ≥ 0. */
export function numeroOpcional(texto: string): number | null {
  if (texto.trim() === "") return null;
  const n = Number(texto.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function ChipsFiltro<T extends string>({
  opciones,
  valor,
  onCambiar,
}: {
  opciones: readonly (readonly [T, string])[];
  valor: T;
  onCambiar: (v: T) => void;
}) {
  return opciones.map(([v, texto]) => (
    <button
      key={v}
      type="button"
      aria-pressed={valor === v}
      onClick={() => onCambiar(v)}
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        valor === v ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
      )}
    >
      {texto}
    </button>
  ));
}

/** Barra fija abajo con el estado y Descartar / Guardar. */
export function BarraGuardar({
  mensaje,
  hayCambios,
  guardando,
  onDescartar,
  onGuardar,
}: {
  mensaje: string;
  hayCambios: boolean;
  guardando: boolean;
  onDescartar: () => void;
  onGuardar: () => void;
}) {
  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur md:bottom-4">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {mensaje}
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" disabled={!hayCambios || guardando} onClick={onDescartar}>
          Descartar
        </Button>
        <Button type="button" disabled={!hayCambios || guardando} onClick={onGuardar}>
          {guardando && <Loader2 className="animate-spin" />}
          Guardar
        </Button>
      </div>
    </div>
  );
}
