"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/validation/admin";
import { desconectarProveedor } from "./actions";

export type CuentaConectada = {
  identidadId: string;
  /** Nombre en Supabase: "google" o "azure". */
  proveedor: string;
  /** Para mostrar: "Google" o "Microsoft". */
  nombre: string;
  correo: string | null;
};

const initial: FormState = { ok: false };

/**
 * Google / Microsoft conectados a la cuenta. Conectar es un enlace normal a
 * /auth/vincular (redirige al proveedor y vuelve a /cuenta); desconectar es
 * un formulario por fila.
 */
export function CuentasConectadas({
  conectadas,
  porConectar,
  puedeDesconectar,
}: {
  conectadas: CuentaConectada[];
  porConectar: { clave: string; nombre: string }[];
  /** Falso si es la única forma de entrar que tiene. */
  puedeDesconectar: boolean;
}) {
  const [state, formAction] = useActionState(desconectarProveedor, initial);
  const idTitulo = useId();
  const tituloRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.ok) {
      toast.success("Cuenta desconectada.");
      // La fila desaparece: el foco va al título de la sección.
      tituloRef.current?.focus();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state]);

  return (
    <section aria-labelledby={idTitulo} className="rounded-xl p-4 ring-1 ring-foreground/10">
      <h2 id={idTitulo} ref={tituloRef} tabIndex={-1} className="text-sm font-semibold text-foreground outline-none">
        Entrar con Google o Microsoft
      </h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Conecta tu cuenta y entra con un toque, sin escribir la contraseña. Puede ser un correo distinto al
        de Pedidly.
      </p>

      {conectadas.length > 0 && (
        <ul className="mb-4 divide-y rounded-lg ring-1 ring-foreground/10">
          {conectadas.map((c) => (
            <li key={c.identidadId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium">{c.nombre}</p>
                {c.correo && <p className="text-xs break-words text-muted-foreground">{c.correo}</p>}
              </div>
              {puedeDesconectar ? (
                <form action={formAction}>
                  <input type="hidden" name="identidad" value={c.identidadId} />
                  <Button type="submit" variant="outline" size="sm" className="h-8">
                    Desconectar
                    <span className="sr-only">
                      {" "}
                      {c.nombre}
                      {c.correo ? ` (${c.correo})` : ""}
                    </span>
                  </Button>
                </form>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Es tu única forma de entrar. Crea una contraseña antes de desconectarla.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {state.error && !state.ok && <p className="mb-3 text-sm text-destructive">{state.error}</p>}

      {porConectar.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {porConectar.map((p) => (
            // Enlace normal (no <Link>): es una redirección al proveedor, no una página.
            <Button key={p.clave} asChild variant="outline" size="sm" className="h-9">
              <a href={`/auth/vincular?proveedor=${p.clave}`}>Conectar {p.nombre}</a>
            </Button>
          ))}
        </div>
      ) : (
        conectadas.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Entrar con Google o Microsoft no está disponible por ahora.
          </p>
        )
      )}
    </section>
  );
}
