"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { RUBROS } from "./contenido";

/** Cada cuánto cambia solo de rubro (si nadie lo tocó). */
const INTERVALO_MS = 6000;

/**
 * Rubros en pestañas: van rotando solos hasta que la persona elige uno (o
 * pone el cursor encima). Con "reducir movimiento" no rotan.
 */
export function Rubros() {
  const [activo, setActivo] = useState(0);
  const [automatico, setAutomatico] = useState(true);
  const [pausado, setPausado] = useState(false);
  const pestanasRef = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAutomatico(false);
    }
  }, []);

  useEffect(() => {
    if (!automatico || pausado) return;
    const id = window.setTimeout(() => setActivo((i) => (i + 1) % RUBROS.length), INTERVALO_MS);
    return () => window.clearTimeout(id);
  }, [activo, automatico, pausado]);

  function elegir(i: number, enfocar = false) {
    setAutomatico(false);
    setActivo(i);
    if (enfocar) pestanasRef.current[i]?.focus();
  }

  /** Flechas del teclado entre pestañas (patrón de tabs de WAI-ARIA). */
  function alTeclear(e: React.KeyboardEvent, i: number) {
    const n = RUBROS.length;
    const destino =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (i + 1) % n
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? (i - 1 + n) % n
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : null;
    if (destino === null) return;
    e.preventDefault();
    elegir(destino, true);
  }

  const rubro = RUBROS[activo];
  const Icono = rubro.icono;

  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
    >
      <div
        role="tablist"
        aria-label="Rubros"
        aria-orientation="vertical"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {RUBROS.map((r, i) => {
          const IconoPestana = r.icono;
          const seleccionado = i === activo;
          return (
            <button
              key={r.id}
              ref={(el) => {
                pestanasRef.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`rubro-${r.id}`}
              aria-selected={seleccionado}
              aria-controls="rubro-panel"
              tabIndex={seleccionado ? 0 : -1}
              onClick={() => elegir(i)}
              onKeyDown={(e) => alTeclear(e, i)}
              className={cn(
                "relative flex shrink-0 items-center gap-3 overflow-hidden rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all",
                "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                seleccionado
                  ? "border-transparent bg-card text-foreground shadow-lg shadow-[color-mix(in_oklch,var(--morado)_18%,transparent)]"
                  : "border-border/60 bg-background/40 text-muted-foreground hover:border-border hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-lg transition-colors",
                  seleccionado ? "fondo-marino text-white" : "bg-muted",
                )}
              >
                <IconoPestana className="size-4" aria-hidden />
              </span>
              <span className="whitespace-nowrap">{r.nombre}</span>
              {seleccionado && automatico && (
                <span
                  key={`${r.id}-${pausado}`}
                  aria-hidden
                  className="barra-rubro absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[var(--azul)]"
                  style={{ animationDuration: `${INTERVALO_MS}ms`, animationPlayState: pausado ? "paused" : "running" }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        id="rubro-panel"
        role="tabpanel"
        aria-labelledby={`rubro-${rubro.id}`}
        aria-live={automatico ? "off" : "polite"}
        className="brillo rounded-2xl border bg-card/80 p-6 shadow-sm backdrop-blur sm:p-8"
      >
        <div key={rubro.id} className="grid gap-8 duration-500 animate-in fade-in slide-in-from-bottom-2 md:grid-cols-2">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-xl fondo-marino text-white shadow-md">
                <Icono className="size-6" aria-hidden />
              </span>
              <div>
                <h3 className="text-xl font-semibold">{rubro.nombre}</h3>
                <p className="text-sm text-muted-foreground">{rubro.frase}</p>
              </div>
            </div>

            <div className="rounded-xl bg-muted/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">El reto</p>
              <p className="mt-1 text-sm">{rubro.reto}</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Con Pedidly</p>
              <ul className="mt-2 space-y-2">
                {rubro.comoAyuda.map((t) => (
                  <li key={t} className="flex gap-2 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0 text-[var(--morado)]" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Ejemplo de pedido del rubro: ilustrativo, no datos reales. */}
          <div className="self-start rounded-xl border bg-background/70 p-4 shadow-sm">
            <div className="flex items-center justify-between border-b pb-3">
              <p className="text-sm font-semibold">Pedido de ejemplo</p>
              <span className="rounded-full bg-[color-mix(in_oklch,var(--azul)_14%,transparent)] px-2 py-0.5 text-xs font-medium text-[var(--azul)]">
                Confirmado
              </span>
            </div>
            <ul className="divide-y">
              {rubro.ejemplo.map((l) => (
                <li key={l.producto} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{l.producto}</p>
                    <p className="text-xs text-muted-foreground">{l.unidad}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-muted px-2 py-1 font-mono text-xs tabular-nums">
                    × {l.cantidad}
                  </span>
                </li>
              ))}
            </ul>
            <p className="pt-3 text-xs text-muted-foreground">
              El cliente lo arma desde su enlace y llega directo a tu tablero de despacho.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
