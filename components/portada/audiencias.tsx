"use client";

import { useRef, useState } from "react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { AUDIENCIAS } from "./contenido";

/**
 * "¿Para quién es?": un selector por público (vendedores, clientes, bodega,
 * dueños) con lo que gana cada uno y un celular con lo que ve en Pedidly.
 */
export function Audiencias() {
  const [activo, setActivo] = useState(0);
  const botonesRef = useRef<(HTMLButtonElement | null)[]>([]);
  const a = AUDIENCIAS[activo];

  function alTeclear(e: React.KeyboardEvent, i: number) {
    const n = AUDIENCIAS.length;
    const destino =
      e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : null;
    if (destino === null) return;
    e.preventDefault();
    setActivo(destino);
    botonesRef.current[destino]?.focus();
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="Para quién"
        className="mx-auto flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border bg-card p-1.5 shadow-sm"
      >
        {AUDIENCIAS.map((x, i) => {
          const Icono = x.icono;
          const sel = i === activo;
          return (
            <button
              key={x.id}
              ref={(el) => {
                botonesRef.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`aud-${x.id}`}
              aria-selected={sel}
              aria-controls="aud-panel"
              tabIndex={sel ? 0 : -1}
              onClick={() => setActivo(i)}
              onKeyDown={(e) => alTeclear(e, i)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all",
                "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                sel ? "fondo-marino shadow-md" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icono className="size-4" aria-hidden />
              {x.quien}
            </button>
          );
        })}
      </div>

      <div
        id="aud-panel"
        role="tabpanel"
        aria-labelledby={`aud-${a.id}`}
        className="mt-10 grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <div key={a.id} className="duration-500 animate-in fade-in slide-in-from-left-2">
          <p className="text-sm font-semibold uppercase tracking-widest text-[var(--azul)]">
            Para {a.quien.toLowerCase()}
          </p>
          <h3 className="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">{a.titular}</h3>
          <p className="mt-3 max-w-2xl text-lg text-pretty text-muted-foreground">{a.gancho}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {a.beneficios.map((b) => (
              <li key={b.titulo} className="brillo rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
                <p className="font-semibold">{b.titulo}</p>
                <p className="mt-1.5 text-sm text-muted-foreground">{b.texto}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* Celular ilustrativo: lo que esa persona ve en Pedidly. */}
        <div aria-hidden className="mx-auto hidden w-full max-w-[18rem] lg:block">
          <div className="rounded-[2.2rem] border-[6px] border-foreground/85 bg-background p-3 shadow-2xl">
            <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-foreground/20" />
            <div key={a.id} className="fondo-marino rounded-2xl p-4 duration-500 animate-in fade-in zoom-in-95">
              <p className="text-[11px] uppercase tracking-wide text-white/70">Pedidly</p>
              <p className="mt-1 font-semibold">{a.pantalla.titulo}</p>
            </div>
            <ul key={`${a.id}-filas`} className="mt-3 space-y-2">
              {a.pantalla.filas.map((f, i) => (
                <li
                  key={f.texto}
                  style={{ animationDelay: `${120 + i * 90}ms` }}
                  className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2.5 duration-500 animate-in fade-in fill-mode-both slide-in-from-bottom-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{f.texto}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{f.detalle}</p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-xl bg-muted py-2.5 text-center text-xs font-semibold text-[var(--azul)]">
              Ver todo
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
