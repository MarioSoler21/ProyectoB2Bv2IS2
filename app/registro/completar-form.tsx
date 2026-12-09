"use client";

import { useActionState, useEffect, useRef } from "react";
import { Building2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completarRegistro, usarOtraCuenta, type CompletarRegistroState } from "./actions";

/**
 * Para quien entró con Google o Microsoft y todavía no tiene empresa: ya tiene
 * la cuenta de acceso, solo falta el nombre de la empresa.
 */
export function CompletarRegistroForm({ email, nombre }: { email: string; nombre: string }) {
  const [state, formAction, pending] = useActionState<CompletarRegistroState, FormData>(
    completarRegistro,
    { valores: { nombre, empresa: "" } },
  );
  const formRef = useRef<HTMLFormElement>(null);

  // Tras un envío con errores, el foco va al primer campo marcado.
  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  const campos = [
    { name: "nombre", label: "Tu nombre", autoComplete: "name", placeholder: "Ana López" },
    {
      name: "empresa",
      label: "Nombre de tu empresa",
      autoComplete: "organization",
      placeholder: "Distribuidora El Sol",
    },
  ] as const;

  return (
    <Card className="brillo bg-card/80 shadow-xl shadow-primary/5 backdrop-blur">
      <CardHeader className="text-center">
        <span
          className="mx-auto mb-2 flex size-11 items-center justify-center rounded-2xl bg-linear-to-br from-[var(--azul)] to-[var(--morado)] text-white shadow-lg shadow-primary/20"
          aria-hidden
        >
          <Building2 className="size-5" />
        </span>
        <CardTitle className="font-heading text-2xl">
          <h2>
            Crea tu <span className="texto-degradado">empresa</span>
          </h2>
        </CardTitle>
        <CardDescription>
          Entraste como <span className="font-medium text-foreground">{email}</span>. Solo falta el
          nombre de tu empresa.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form ref={formRef} action={formAction} className="space-y-4" noValidate>
          {campos.map((c) => {
            const error = state.fieldErrors?.[c.name];
            const errorId = `${c.name}-error`;
            return (
              <div key={c.name} className="space-y-1.5">
                <Label htmlFor={c.name}>{c.label}</Label>
                <Input
                  id={c.name}
                  name={c.name}
                  type="text"
                  autoComplete={c.autoComplete}
                  placeholder={c.placeholder}
                  defaultValue={state.valores?.[c.name]}
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                />
                {error && (
                  <p id={errorId} className="text-sm text-destructive">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
          {state.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" size="lg" className="h-10 w-full" disabled={pending}>
            {pending ? "Creando tu empresa…" : "Crear mi empresa"}
          </Button>
        </form>
        <form action={usarOtraCuenta}>
          <Button type="submit" variant="ghost" className="w-full">
            Usar otra cuenta
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
