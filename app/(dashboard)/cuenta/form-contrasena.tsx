"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONTRASENA_MINIMA } from "@/lib/domain/contrasena";
import type { FormState } from "@/lib/validation/admin";
import { Field, campoA11y } from "../admin/_components/entity-dialog";
import { cambiarContrasena } from "./actions";

const initial: FormState = { ok: false };

export function FormContrasena({ email, tieneContrasena }: { email: string; tieneContrasena: boolean }) {
  const [state, formAction] = useActionState(cambiarContrasena, initial);
  const [mostrar, setMostrar] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const idTitulo = useId();
  const idMostrar = useId();
  const errs = state.fieldErrors;
  const titulo = tieneContrasena ? "Cambiar contraseña" : "Crear contraseña";

  useEffect(() => {
    if (state.ok) {
      toast.success("Contraseña actualizada.");
    } else if (state.fieldErrors) {
      // Llevar el foco al primer campo con error.
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state]);

  const tipo = mostrar ? "text" : "password";

  return (
    <section aria-labelledby={idTitulo} className="rounded-xl p-4 ring-1 ring-foreground/10">
      <h2 id={idTitulo} className="text-sm font-semibold text-foreground">
        {titulo}
      </h2>
      <p className="mb-4 text-xs text-muted-foreground">
        {tieneContrasena
          ? "Elige una contraseña que solo tú conozcas. Nadie de tu empresa la puede ver."
          : "Crea una contraseña para entrar también con tu correo."}
      </p>

      <form ref={formRef} action={formAction} className="space-y-4">
        {/* Para que el administrador de contraseñas sepa de qué cuenta es. */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />

        {tieneContrasena && (
          <Field label="Contraseña actual" name="actual" errors={errs}>
            <Input {...campoA11y("actual", errs)} name="actual" type={tipo} autoComplete="current-password" required />
          </Field>
        )}
        <Field
          label="Contraseña nueva"
          name="nueva"
          errors={errs}
          hint={`Mínimo ${CONTRASENA_MINIMA} caracteres. Mejor si mezcla letras y números.`}
        >
          <Input
            {...campoA11y("nueva", errs, true)}
            name="nueva"
            type={tipo}
            autoComplete="new-password"
            minLength={CONTRASENA_MINIMA}
            maxLength={72}
            required
          />
        </Field>
        <Field label="Repetir contraseña nueva" name="confirmacion" errors={errs}>
          <Input
            {...campoA11y("confirmacion", errs)}
            name="confirmacion"
            type={tipo}
            autoComplete="new-password"
            minLength={CONTRASENA_MINIMA}
            maxLength={72}
            required
          />
        </Field>

        <div className="flex items-center gap-2">
          <Checkbox id={idMostrar} checked={mostrar} onCheckedChange={(v) => setMostrar(v === true)} />
          <Label htmlFor={idMostrar} className="font-normal">
            Mostrar contraseñas
          </Label>
        </div>

        {state.error && !state.ok && (
          <p className="text-sm text-destructive">{state.error} Vuelve a escribir las contraseñas.</p>
        )}
        {state.ok && (
          <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
            Contraseña actualizada. La próxima vez entra con la nueva.
          </p>
        )}
        <BotonGuardar>{titulo}</BotonGuardar>
      </form>
    </section>
  );
}

/** Como SubmitButton, pero con aria-disabled: mientras guarda no pierde el foco. */
function BotonGuardar({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      aria-disabled={pending}
      onClick={(e) => {
        if (pending) e.preventDefault();
      }}
      className="aria-disabled:opacity-70"
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  );
}
