"use client";

import { useState } from "react";
import { ChevronDown, Lightbulb, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type LineaSugerida = {
  id: number;
  nombre: string;
  cantidad: number;
  unidad: string;
  subtotal: number;
};

const moneda = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });

/**
 * Pedido sugerido (plantilla del admin o lo que suele pedir según su
 * historial) ofrecido arriba del catálogo. No entra solo: "Ver" lo despliega
 * y "Agregar" lo suma al pedido. Lo usan el portal del cliente y el vendedor.
 */
export function OfertaSugerido({
  lineas,
  titulo = "Pedido sugerido",
  detalle,
  onAgregar,
}: {
  lineas: LineaSugerida[];
  titulo?: string;
  /** Una línea corta: de dónde sale ("Según tus pedidos de los jueves"). */
  detalle: string;
  onAgregar: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const total = lineas.reduce((t, l) => t + l.subtotal, 0);

  return (
    <section
      aria-label={titulo}
      className="overflow-hidden rounded-xl border border-suggestion/30 bg-suggestion/5"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
        <Lightbulb className="size-5 shrink-0 text-suggestion" aria-hidden />
        {/* min-w-48: en el celular los botones bajan a su propia línea en vez de apretar el texto. */}
        <div className="min-w-48 flex-1">
          <p className="text-sm font-semibold">
            {titulo} · {lineas.length} {lineas.length === 1 ? "producto" : "productos"} ·{" "}
            <span className="tabular-nums">{moneda.format(total)}</span>
          </p>
          <p className="text-xs text-muted-foreground">{detalle}</p>
        </div>
        <div className="ml-auto flex shrink-0 gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={abierto}
            onClick={() => setAbierto((a) => !a)}
          >
            Ver
            <ChevronDown className={cn("transition-transform", abierto && "rotate-180")} aria-hidden />
          </Button>
          <Button type="button" size="sm" onClick={onAgregar}>
            <Plus aria-hidden /> Agregar
          </Button>
        </div>
      </div>

      {abierto && (
        <ul className="divide-y border-t border-suggestion/20 bg-background/60 text-sm">
          {lineas.map((l) => (
            <li key={l.id} className="flex items-baseline gap-3 px-3 py-1.5">
              <span className="w-16 shrink-0 font-semibold tabular-nums">
                {l.cantidad} <span className="text-xs font-normal text-muted-foreground">{l.unidad}</span>
              </span>
              <span className="min-w-0 flex-1 truncate">{l.nombre}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">{moneda.format(l.subtotal)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
