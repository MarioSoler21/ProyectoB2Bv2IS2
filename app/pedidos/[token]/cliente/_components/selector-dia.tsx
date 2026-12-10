"use client";

import { Check } from "lucide-react";

import type { DiaEntrega } from "@/lib/portal/fechas";
import type { FechaISO } from "@/lib/portal/types";
import { cn } from "@/lib/utils";

type Props = {
  dias: DiaEntrega[];
  seleccionado: FechaISO;
  conPedido: ReadonlySet<FechaISO>;
  onSeleccionar: (fecha: FechaISO) => void;
};

/** Día de entrega: chips; los días con pedido enviado llevan un ✓. */
export function SelectorDia({ dias, seleccionado, conPedido, onSeleccionar }: Props) {
  return (
    <section aria-labelledby="titulo-dia" className="space-y-2">
      <h2 id="titulo-dia" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Entrega
      </h2>

      <div
        role="radiogroup"
        aria-labelledby="titulo-dia"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-1.5 pb-2"
      >
        {dias.map((dia) => {
          const activo = dia.fecha === seleccionado;
          const enviado = conPedido.has(dia.fecha);

          return (
            <button
              key={dia.fecha}
              type="button"
              role="radio"
              aria-checked={activo}
              aria-label={[dia.etiqueta, dia.fechaCorta, enviado && "pedido enviado"].filter(Boolean).join(", ")}
              onClick={() => onSeleccionar(dia.fecha)}
              className={cn(
                "relative flex min-w-17 shrink-0 flex-col items-center rounded-xl border-2 px-3 py-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                activo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground",
              )}
            >
              <span className="text-sm font-bold">{dia.etiqueta}</span>
              <span className="text-xs opacity-80">{dia.fechaCorta}</span>
              {enviado && (
                <span
                  className="absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full border-2 border-background bg-success text-white"
                  aria-hidden
                >
                  <Check className="size-2.5" strokeWidth={4} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
