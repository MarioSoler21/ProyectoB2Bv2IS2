"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ajustarCantidad,
  cantidadAnterior,
  cantidadSiguiente,
  errorDeCantidad,
  type FormaPedido,
} from "@/lib/pedido/forma-pedido";
import { CANTIDAD_MAXIMA } from "@/lib/portal/borrador";

type Props = {
  cantidad: number;
  /** Cómo se pide el producto: cuánto mueve cada + / −, mínimo y decimales. */
  forma: FormaPedido;
  /** Nombre del producto, para que los lectores de pantalla sepan qué se modifica. */
  producto: string;
  onCambiar: (cantidad: number) => void;
};

/**
 * Stepper − [cantidad] +. Cada toque mueve un paso de la forma de pedir y no
 * baja del mínimo: para quitar el producto está el botón × de la fila, así
 * un 0 tipeado por error no borra la línea. Lo que se escribe se guarda en
 * cuanto es válido; al salir del campo se lleva a la cantidad válida más
 * cercana (p. ej. 13 → 12 si se pide de a 12).
 */
export function SelectorCantidad({ cantidad, forma, producto, onCambiar }: Props) {
  // Mientras se edita se muestra lo que el usuario tipea ("", "2.") sin forzarlo a número.
  const [texto, setTexto] = useState<string | null>(null);

  const anterior = cantidadAnterior(forma, cantidad);
  const siguiente = cantidadSiguiente(forma, cantidad);
  const unPaso = forma.paso === 1 ? "uno" : String(forma.paso);

  function alTipear(valor: string) {
    setTexto(valor);
    const n = Number(valor);
    if (valor !== "" && n <= CANTIDAD_MAXIMA && errorDeCantidad(forma, n) === null) onCambiar(n);
  }

  function alSalir() {
    const n = Number(texto);
    if (texto && Number.isFinite(n) && n > 0) {
      const ajustada = Math.min(ajustarCantidad(forma, n), CANTIDAD_MAXIMA);
      if (ajustada !== cantidad) onCambiar(ajustada);
    }
    setTexto(null);
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        className="size-10 sm:size-9"
        aria-label={`Quitar ${unPaso} de ${producto}`}
        disabled={anterior === null}
        onClick={() => anterior !== null && onCambiar(anterior)}
      >
        <Minus />
      </Button>
      <Input
        type="number"
        inputMode={forma.decimales > 0 ? "decimal" : "numeric"}
        min={forma.minimo}
        max={CANTIDAD_MAXIMA}
        step="any"
        aria-label={`Cantidad de ${producto}`}
        value={texto ?? String(cantidad)}
        onFocus={(e) => {
          setTexto(String(cantidad));
          e.target.select();
        }}
        onChange={(e) => alTipear(e.target.value)}
        onBlur={alSalir}
        className="h-10 w-14 px-1 text-center font-semibold tabular-nums [appearance:textfield] sm:h-9 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <Button
        type="button"
        variant="secondary"
        size="icon"
        className="size-10 sm:size-9"
        aria-label={`Agregar ${unPaso} de ${producto}`}
        disabled={siguiente > CANTIDAD_MAXIMA}
        onClick={() => onCambiar(siguiente)}
      >
        <Plus />
      </Button>
    </div>
  );
}
