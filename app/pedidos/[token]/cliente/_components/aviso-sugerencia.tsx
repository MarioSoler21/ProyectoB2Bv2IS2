"use client";

import { Lightbulb, X } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Aviso de que el pedido viene precargado a partir del historial del cliente. */
export function AvisoSugerencia({ onCerrar }: { onCerrar: () => void }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border border-suggestion/30 bg-suggestion/10 px-3 py-2 text-sm text-suggestion"
    >
      <Lightbulb className="size-4 shrink-0" aria-hidden />
      <p className="flex-1">Pedido sugerido según tus compras anteriores.</p>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="-mr-1 text-suggestion hover:bg-suggestion/15 hover:text-suggestion"
        aria-label="Cerrar aviso"
        onClick={onCerrar}
      >
        <X />
      </Button>
    </div>
  );
}
