"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";

import type { ModoEmpresa } from "@/lib/data/existencias";
import type { ModoExistencias } from "@/lib/domain/existencias";
import type { FormState } from "@/lib/validation/admin";
import { SubmitButton } from "../_components/submit-button";
import { actualizarControlExistencias } from "./actions";

const initial: FormState = { ok: false };

const OPCIONES: readonly { valor: ModoExistencias; etiqueta: string; detalle: string }[] = [
  {
    valor: "manual",
    etiqueta: "Manual: disponible o agotado",
    detalle:
      "Marcas cada producto en Admin → Productos. Lo agotado se ve en el catálogo pero el cliente y el vendedor no lo pueden pedir.",
  },
  {
    valor: "cantidades",
    etiqueta: "Por cantidades",
    detalle:
      "Pedidly lleva el número: baja al despachar y cargas las entradas. En 0 se puede pedir igual, «bajo pedido».",
  },
];

const NOMBRE_INTEGRACION = { erp: "tu ERP", sheets: "Google Sheets" } as const;

export function ExistenciasForm({ modo }: { modo: ModoEmpresa }) {
  const [state, formAction] = useActionState(actualizarControlExistencias, initial);
  const [valor, setValor] = useState<ModoExistencias>(modo.configurado);

  useEffect(() => {
    if (state.ok) toast.success("Control de existencias guardado.");
    else if (state.error) toast.error(state.error);
  }, [state]);

  // Con integración no se elige: radios deshabilitados confunden, va solo el texto.
  if (modo.integracion) {
    return (
      <section className="max-w-xl space-y-1 rounded-xl p-4 ring-1 ring-foreground/10">
        <h2 className="text-sm font-semibold text-foreground">Control de existencias</h2>
        <p className="text-sm text-muted-foreground">
          Por cantidades: el stock lo manda la integración con {NOMBRE_INTEGRACION[modo.integracion]}.{" "}
          <Link href="/admin/integraciones" className="font-medium text-primary underline underline-offset-2">
            Ir a Integraciones
          </Link>
        </p>
      </section>
    );
  }

  return (
    <form action={formAction} className="max-w-xl space-y-4 rounded-xl p-4 ring-1 ring-foreground/10">
      <h2 className="sr-only">Control de existencias</h2>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-foreground">Control de existencias</legend>
        <p className="text-xs text-muted-foreground">
          Si no tienes un ERP o Google Sheets conectado, elige cómo llevas lo que hay en bodega.
        </p>
        {OPCIONES.map((o) => (
          <label
            key={o.valor}
            className="group relative flex min-h-11 cursor-pointer flex-col gap-1 rounded-lg p-3 pr-8 ring-1 ring-foreground/30 transition-shadow hover:bg-muted/50 has-[:checked]:bg-primary/5 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
          >
            <input
              type="radio"
              name="control_existencias"
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => setValor(o.valor)}
              aria-labelledby={`existencias-${o.valor}-etiqueta`}
              aria-describedby={`existencias-${o.valor}-detalle`}
              className="sr-only"
            />
            <Check
              aria-hidden="true"
              className="absolute top-3 right-3 hidden size-4 text-primary group-has-[:checked]:block"
            />
            <span id={`existencias-${o.valor}-etiqueta`} className="text-sm font-medium">
              {o.etiqueta}
            </span>
            <span id={`existencias-${o.valor}-detalle`} className="text-xs text-muted-foreground">
              {o.detalle}
            </span>
          </label>
        ))}
      </fieldset>
      {!modo.disponibleEnBase && (
        <p className="text-xs text-muted-foreground">
          Falta aplicar la migración de control de existencias en la base: hasta entonces se usa «por cantidades».
        </p>
      )}
      <SubmitButton />
    </form>
  );
}
