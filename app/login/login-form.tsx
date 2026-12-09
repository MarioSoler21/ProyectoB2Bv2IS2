"use client";

import { useActionState, useEffect, useRef } from "react";
import { LogIn } from "lucide-react";

import { BotonesOAuth, SeparadorOAuth } from "@/components/auth/botones-oauth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProveedorOAuth } from "@/lib/auth/oauth";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = { ok: false, email: "" };

type Props = {
  /** Credenciales del login de prueba; solo llegan en desarrollo local. */
  credencialesDemo?: { emails: string[]; password: string };
  /** Google / Microsoft, los que estén activos. */
  proveedores: ProveedorOAuth[];
  /** Mensaje si volvió con error del login con Google / Microsoft. */
  errorOAuth?: string;
};

export function LoginForm({ credencialesDemo, proveedores, errorOAuth }: Props) {
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialState,
  );
  const errorOAuthRef = useRef<HTMLParagraphElement>(null);

  // El error del proveedor ya viene en el HTML: un role=alert no se anunciaría,
  // así que se lleva el foco al mensaje para que el lector de pantalla lo lea.
  useEffect(() => {
    if (errorOAuth) errorOAuthRef.current?.focus();
  }, [errorOAuth]);

  const describedBy = state.error ? "login-error" : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LogIn className="size-5" aria-hidden />
          Iniciar sesión
        </CardTitle>
        <CardDescription>Ingresa con tu cuenta de Google, Microsoft o tu correo.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {errorOAuth && (
          <p
            id="oauth-error"
            ref={errorOAuthRef}
            tabIndex={-1}
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive outline-none"
          >
            {errorOAuth}
          </p>
        )}
        <BotonesOAuth proveedores={proveedores} />
        {proveedores.length > 0 && <SeparadorOAuth />}
        <form action={formAction} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={state.email}
              placeholder="tu@correo.com"
              autoComplete="email"
              required
              aria-invalid={state.error ? true : undefined}
              aria-describedby={describedBy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={state.error ? true : undefined}
              aria-describedby={describedBy}
            />
          </div>
          {credencialesDemo && (
            <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Modo prueba ({" "}
              {credencialesDemo.emails.map((email, i) => (
                <span key={email}>
                  {i > 0 && ", "}
                  <span className="font-mono">{email}</span>
                </span>
              ))}{" "}
              ) / <span className="font-mono">{credencialesDemo.password}</span>
            </p>
          )}
          {state.error && (
            <p id="login-error" role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Ingresando…" : "Iniciar sesión"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
