"use client";

import { useActionState, useEffect, useOptimistic, useRef, startTransition } from "react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/validation/admin";
import { setDisponibleProducto } from "./actions";

const initial: FormState = { ok: false };

/** Aviso fijo de la vista filtrada: recibe el foco si la fila se va. */
export const ID_FILTRO_AGOTADOS = "filtro-agotados";

/**
 * Control manual de existencias: Disponible / Agotado. El nombre del switch
 * es el estado ("Disponible: Pollo"), no la acción; el texto visible al lado
 * dice lo mismo. Optimista para que no "rebote" mientras guarda.
 */
export function DisponibleToggle({
  id,
  nombre,
  disponible,
}: {
  id: number;
  nombre: string;
  disponible: boolean;
}) {
  const [state, formAction, pendiente] = useActionState(setDisponibleProducto, initial);
  const [mostrado, setMostrado] = useOptimistic(disponible);
  const ultimo = useRef(disponible);
  const switchRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.ok) {
      toast.success(`${nombre} marcado como ${ultimo.current ? "disponible" : "agotado"}.`);
      // En la vista "solo agotados" la fila desaparece: el foco no cae en <body>.
      if (!switchRef.current?.isConnected) document.getElementById(ID_FILTRO_AGOTADOS)?.focus();
    }
  }, [state, nombre]);

  function cambiar(nuevo: boolean) {
    if (pendiente) return;
    ultimo.current = nuevo;
    const datos = new FormData();
    datos.set("id", String(id));
    datos.set("disponible", String(nuevo));
    startTransition(() => {
      setMostrado(nuevo);
      formAction(datos);
    });
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Switch
        ref={switchRef}
        checked={mostrado}
        aria-disabled={pendiente || undefined}
        onCheckedChange={cambiar}
        aria-label={`Disponible: ${nombre}`}
      />
      <span
        className={cn(
          "text-xs font-medium",
          mostrado ? "text-muted-foreground" : "text-red-700 dark:text-red-400",
        )}
        aria-hidden
      >
        {mostrado ? "Disponible" : "Agotado"}
      </span>
    </span>
  );
}
