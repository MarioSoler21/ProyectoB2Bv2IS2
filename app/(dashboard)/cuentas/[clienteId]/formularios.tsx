"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { METODOS_ABONO, METODO_LABEL, CONDICION_LABEL, type CondicionPago } from "@/lib/domain/cuentas";
import type { FormState } from "@/lib/validation/admin";
import { anularAbono, cambiarCondicionPedido, registrarAbono } from "../actions";

const inicial: FormState = { ok: false };

function Enviar({ children, variant }: { children: React.ReactNode; variant?: "default" | "outline" | "ghost" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending} size={variant === "ghost" ? "sm" : "default"}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

function ErrorCampo({ state, campo }: { state: FormState; campo: string }) {
  const msg = state.fieldErrors?.[campo]?.[0];
  return msg ? <p className="text-xs text-destructive">{msg}</p> : null;
}

export function FormularioAbono({ clienteId, saldo, hoy }: { clienteId: number; saldo: number; hoy: string }) {
  const [state, action] = useActionState(registrarAbono, inicial);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      toast.success("Abono registrado.");
      form.current?.reset();
    } else if (state.error && !state.fieldErrors) toast.error(state.error);
  }, [state]);

  return (
    <form ref={form} action={action} className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="text-sm font-semibold text-foreground">Registrar abono</h2>
      <input type="hidden" name="clienteId" value={clienteId} />
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="monto">Monto (L)</Label>
          <Input
            id="monto"
            name="monto"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            max={saldo > 0 ? saldo : undefined}
            placeholder={saldo > 0 ? saldo.toFixed(2) : "0.00"}
            required
          />
          <ErrorCampo state={state} campo="monto" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fecha">Fecha</Label>
          <Input id="fecha" name="fecha" type="date" defaultValue={hoy} max={hoy} required />
          <ErrorCampo state={state} campo="fecha" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="metodo">Cómo pagó</Label>
          <select
            id="metodo"
            name="metodo"
            defaultValue="efectivo"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs"
          >
            {METODOS_ABONO.map((m) => (
              <option key={m} value={m}>
                {METODO_LABEL[m]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="referencia">Referencia</Label>
          <Input id="referencia" name="referencia" maxLength={80} placeholder="N.º de transferencia o cheque" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notas">Notas</Label>
        <Input id="notas" name="notas" maxLength={300} placeholder="Opcional" />
      </div>
      {state.error && state.fieldErrors && <p className="text-sm text-destructive">{state.error}</p>}
      <Enviar>Registrar abono</Enviar>
    </form>
  );
}

export function BotonAnularAbono({ id, clienteId }: { id: number; clienteId: number }) {
  const [state, action] = useActionState(anularAbono, inicial);
  useEffect(() => {
    if (state.ok) toast.success("Abono anulado.");
    else if (state.error) toast.error(state.error);
  }, [state]);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="clienteId" value={clienteId} />
      <Enviar variant="ghost">Anular</Enviar>
    </form>
  );
}

export function CondicionPedido({
  pedidoId,
  clienteId,
  condicion,
}: {
  pedidoId: number;
  clienteId: number;
  condicion: CondicionPago;
}) {
  const [state, action] = useActionState(cambiarCondicionPedido, inicial);
  const otra: CondicionPago = condicion === "credito" ? "contado" : "credito";
  useEffect(() => {
    if (state.ok) toast.success("Condición actualizada.");
    else if (state.error) toast.error(state.error);
  }, [state]);
  return (
    <form action={action}>
      <input type="hidden" name="pedidoId" value={pedidoId} />
      <input type="hidden" name="clienteId" value={clienteId} />
      <input type="hidden" name="condicion" value={otra} />
      <Enviar variant="ghost">Pasar a {CONDICION_LABEL[otra].toLowerCase()}</Enviar>
    </form>
  );
}
