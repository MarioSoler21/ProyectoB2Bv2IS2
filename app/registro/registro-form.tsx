"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";

import { BotonesOAuth, SeparadorOAuth } from "@/components/auth/botones-oauth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProveedorOAuth } from "@/lib/auth/oauth";
import { registrarEmpresa, type RegistroState } from "./actions";

const initialState: RegistroState = { ok: false };

const CAMPOS = [
  { name: "nombre", label: "Tu nombre", type: "text", autoComplete: "name", placeholder: "Ana López" },
  { name: "empresa", label: "Nombre de tu empresa", type: "text", autoComplete: "organization", placeholder: "Distribuidora El Sol" },
  { name: "email", label: "Correo", type: "email", autoComplete: "email", placeholder: "tu@empresa.com" },
  { name: "password", label: "Contraseña", type: "password", autoComplete: "new-password", placeholder: "Mínimo 8 caracteres" },
] as const;

export function RegistroForm({ proveedores }: { proveedores: ProveedorOAuth[] }) {
  const [state, formAction, pending] = useActionState(registrarEmpresa, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  // Tras un envío con errores, el foco va al primer campo marcado.
  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus();
  }, [state]);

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
          Crea tu <span className="texto-degradado">cuenta</span>
        </CardTitle>
        <CardDescription>En 3 pasos: tu cuenta, tu plan y tus datos.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <BotonesOAuth proveedores={proveedores} accion="Crear cuenta" />
        {proveedores.length > 0 && <SeparadorOAuth />}
        <form ref={formRef} action={formAction} className="space-y-4" noValidate>
          {CAMPOS.map((c) => {
            const error = state.fieldErrors?.[c.name];
            const errorId = `${c.name}-error`;
            return (
              <div key={c.name} className="space-y-1.5">
                <Label htmlFor={c.name}>{c.label}</Label>
                <Input
                  id={c.name}
                  name={c.name}
                  type={c.type}
                  autoComplete={c.autoComplete}
                  placeholder={c.placeholder}
                  defaultValue={c.name === "password" ? undefined : state.valores?.[c.name]}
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
            {pending ? "Creando tu cuenta…" : "Crear cuenta"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
              Inicia sesión
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
