"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Enciende el borde de las tarjetas .brillo donde está el cursor. Es lo mismo
 * que hace <ZonaCursor>, pero sin el canvas de flechas: en una página larga
 * el canvas quedaría enorme.
 */
export function SeguirBrillo({ children, className }: { children: React.ReactNode; className?: string }) {
  function alMover(e: React.PointerEvent) {
    const tarjeta = (e.target as Element).closest?.(".brillo") as HTMLElement | null;
    if (!tarjeta) return;
    const r = tarjeta.getBoundingClientRect();
    tarjeta.style.setProperty("--x", `${e.clientX - r.left}px`);
    tarjeta.style.setProperty("--y", `${e.clientY - r.top}px`);
  }
  return (
    <div className={className} onPointerMove={alMover}>
      {children}
    </div>
  );
}

/**
 * Aparece suave al entrar en pantalla. Sin JavaScript (o con "reducir
 * movimiento") el contenido se ve igual, solo que sin animación.
 */
export function Aparecer({
  children,
  className,
  retraso = 0,
}: {
  children: React.ReactNode;
  className?: string;
  /** Milisegundos, para escalonar tarjetas de una misma fila. */
  retraso?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [animar, setAnimar] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Lo que ya está en pantalla al cargar se queda quieto (sin parpadeo).
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight) return;
    setAnimar(true);
    const obs = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={animar ? { transitionDelay: `${retraso}ms` } : undefined}
      className={cn(
        animar && "transition-all duration-700 ease-out",
        animar && !visible && "translate-y-6 opacity-0",
        className,
      )}
    >
      {children}
    </div>
  );
}
