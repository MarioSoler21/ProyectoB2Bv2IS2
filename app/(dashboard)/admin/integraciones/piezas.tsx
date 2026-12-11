"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SubmitButton } from "../_components/submit-button";

/**
 * Logo de un sistema sobre fondo blanco (se ve igual en modo claro y
 * oscuro). Decorativo: el nombre siempre va escrito al lado.
 */
export function LogoChip({ src, tamano = "md" }: { src: string; tamano?: "sm" | "md" }) {
  const alto = tamano === "sm" ? 20 : 32;
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-white p-1.5 ring-1 ring-black/10">
      <Image src={src} alt="" width={alto * 2} height={alto} unoptimized style={{ height: alto, width: "auto" }} />
    </span>
  );
}

/**
 * Grupo de opciones como tarjetas: radios nativos (teclado y lector de
 * pantalla funcionan solos), con marca ✓ además del color en la elegida.
 */
export function TarjetasOpcion<T extends string>({
  name,
  leyenda,
  opciones,
  valor,
  onCambio,
  errorId,
  columnas = 3,
}: {
  name: string;
  leyenda: string;
  opciones: readonly { valor: T; etiqueta: string; logo?: string }[];
  valor: T;
  onCambio: (valor: T) => void;
  errorId?: string;
  columnas?: 2 | 3;
}) {
  return (
    <fieldset className="space-y-1.5" aria-describedby={errorId}>
      <legend className="text-sm font-medium">{leyenda}</legend>
      <div className={cn("grid gap-2", columnas === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {opciones.map((o) => (
          <label
            key={o.valor}
            className="group relative flex min-h-11 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg p-3 text-center ring-1 ring-foreground/30 transition-shadow hover:bg-muted/50 has-[:checked]:bg-primary/5 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
          >
            <input
              type="radio"
              name={name}
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => onCambio(o.valor)}
              className="sr-only"
            />
            <Check
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 hidden size-4 text-primary group-has-[:checked]:block"
            />
            {o.logo && <LogoChip src={o.logo} />}
            <span className="text-xs font-medium">{o.etiqueta}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Acción que pide confirmación sin window.confirm: el botón se cambia por un
 * aviso con "Cancelar" (recibe el foco, es lo seguro) y la acción en sí.
 * Al cancelar, el foco vuelve al botón original; Escape también cancela.
 */
export function ConfirmarInline({
  etiqueta,
  aviso,
  confirmar,
  action,
}: {
  etiqueta: string;
  aviso: string;
  confirmar: string;
  action: (formData: FormData) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const disparador = useRef<HTMLButtonElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  const volverAlDisparador = useRef(false);
  const avisoId = useId();

  useEffect(() => {
    if (abierto) cancelar.current?.focus();
    else if (volverAlDisparador.current) {
      volverAlDisparador.current = false;
      disparador.current?.focus();
    }
  }, [abierto]);

  const cerrar = () => {
    volverAlDisparador.current = true;
    setAbierto(false);
  };

  if (!abierto) {
    return (
      <Button ref={disparador} type="button" variant="outline" onClick={() => setAbierto(true)}>
        {etiqueta}
      </Button>
    );
  }
  return (
    <form
      action={action}
      role="group"
      aria-labelledby={avisoId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          cerrar();
        }
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <p id={avisoId} className="text-xs text-muted-foreground">
        {aviso}
      </p>
      <Button ref={cancelar} type="button" variant="ghost" onClick={cerrar}>
        Cancelar
      </Button>
      <SubmitButton className="bg-destructive text-white hover:bg-destructive/90">{confirmar}</SubmitButton>
    </form>
  );
}
