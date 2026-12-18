"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Canal } from "@/lib/domain/recordatorio";
import { SubmitButton } from "../_components/submit-button";
import { enviarPruebaRecordatorio, type EstadoPrueba } from "./actions";

const inicial: EstadoPrueba = { ok: false };

/** Manda el recordatorio a un número para probar el canal sin esperar al cron. */
export function PruebaRecordatorioForm({ canal }: { canal: Canal }) {
  const [state, formAction] = useActionState(enviarPruebaRecordatorio, inicial);
  const nombreCanal = canal === "whatsapp" ? "WhatsApp" : "SMS";

  useEffect(() => {
    if (state.ok && state.aviso) toast.success(state.aviso);
    else if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <form action={formAction} className="max-w-xl space-y-3 rounded-xl p-4 ring-1 ring-foreground/10">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Probar el {nombreCanal}</h2>
        <p className="text-xs text-muted-foreground">
          Manda ahora el recordatorio a un número, con un enlace de ejemplo. No cuenta como envío a un cliente.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <Label htmlFor="telefono_prueba">Celular</Label>
          <Input id="telefono_prueba" name="telefono" type="tel" inputMode="tel" placeholder="9999-0000" required />
        </div>
        <SubmitButton>Enviar prueba</SubmitButton>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.ok && state.aviso && <p className="text-sm text-muted-foreground">{state.aviso}</p>}
    </form>
  );
}
