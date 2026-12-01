"use client";

import { useActionState, useState } from "react";
import { Check, CreditCard, FlaskConical } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PLANES, type PlanId } from "@/lib/planes";
import { cn } from "@/lib/utils";
import { pagarSuscripcion, type PagoState } from "./actions";

const initialState: PagoState = {};

export function PagoForm({
  planActual,
  simulado,
  textoBoton,
}: {
  planActual: string;
  simulado: boolean;
  textoBoton: string;
}) {
  const [state, formAction, pending] = useActionState(pagarSuscripcion, initialState);
  const [plan, setPlan] = useState<PlanId>(
    (PLANES.find((p) => p.id === planActual)?.id ?? PLANES[0].id) as PlanId,
  );
  const elegido = PLANES.find((p) => p.id === plan)!;

  return (
    <form action={formAction} className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">Elige tu plan</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {PLANES.map((p) => {
            const activo = p.id === plan;
            return (
              <label
                key={p.id}
                className={cn(
                  "brillo flex cursor-pointer flex-col gap-3 rounded-2xl bg-card/80 p-5 ring-1 ring-foreground/10 backdrop-blur transition-all hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-ring",
                  activo && "shadow-lg shadow-primary/15 ring-2 ring-primary",
                )}
              >
                <input
                  type="radio"
                  name="plan"
                  value={p.id}
                  checked={activo}
                  onChange={() => setPlan(p.id)}
                  className="sr-only"
                />
                <div className="flex items-start justify-between gap-2">
                  <span className="font-heading text-base font-semibold">{p.nombre}</span>
                  {activo && <Check className="size-4 text-primary" aria-hidden />}
                </div>
                <p>
                  <span className={cn("text-3xl font-semibold tabular-nums", activo && "texto-degradado")}>
                    USD {p.precio}
                  </span>
                  <span className="text-sm text-muted-foreground"> / mes</span>
                </p>
                <p className="text-xs text-muted-foreground">{p.resumen}</p>
                <ul className="space-y-1 text-xs">
                  {p.incluye.map((item) => (
                    <li key={item} className="flex gap-1.5">
                      <Check className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </label>
            );
          })}
        </div>
      </fieldset>

      {simulado && (
        <p className="flex gap-2 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
          <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />
          Modo de prueba: no se cobra nada. Al pagar, la suscripción queda activa por un mes.
        </p>
      )}

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <Button type="submit" size="lg" className="h-11 w-full px-6 sm:w-auto" disabled={pending}>
        <CreditCard className="size-4" aria-hidden />
        {pending ? "Procesando pago…" : `${textoBoton} · USD ${elegido.precio}`}
      </Button>
    </form>
  );
}
