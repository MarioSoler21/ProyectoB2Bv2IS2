"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/**
 * Fondo de flechas azules que giran para apuntar al cursor (o al dedo en el
 * celular) y se encienden en morado cerca de él. Además enciende el borde de
 * las tarjetas .brillo donde está el puntero.
 *
 * Se dibuja en un <canvas> y solo anima mientras las flechas están girando:
 * cuando llegan a su ángulo el ciclo se detiene (no gasta batería quieto).
 * Con "reducir movimiento" las flechas quedan quietas.
 */

const PASO = 46; // separación entre flechas (px)
const RADIO = 320; // hasta dónde llega el efecto del cursor (px)
const ANGULO_REPOSO = -Math.PI / 4; // sin cursor: todas hacia arriba-derecha
const SUAVIDAD = 0.16;

type Flecha = { x: number; y: number; angulo: number; brillo: number };

function colores(zona: HTMLElement) {
  const css = getComputedStyle(zona);
  return {
    azul: css.getPropertyValue("--azul").trim() || "#3b6fe0",
    morado: css.getPropertyValue("--morado").trim() || "#8b3fd9",
  };
}

export function ZonaCursor({ children, className }: { children: React.ReactNode; className?: string }) {
  const zonaRef = useRef<HTMLDivElement>(null);
  const lienzoRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const zona = zonaRef.current;
    const lienzo = lienzoRef.current;
    const ctx = lienzo?.getContext("2d");
    if (!zona || !lienzo || !ctx) return;

    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let flechas: Flecha[] = [];
    let puntero: { x: number; y: number } | null = null;
    let cuadro = 0;
    let paleta = colores(zona);

    function armar() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = zona!.getBoundingClientRect();
      lienzo!.width = Math.round(width * dpr);
      lienzo!.height = Math.round(height * dpr);
      lienzo!.style.width = `${width}px`;
      lienzo!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const previas = new Map(flechas.map((f) => [`${f.x},${f.y}`, f]));
      flechas = [];
      for (let y = PASO / 2; y < height; y += PASO) {
        // Filas alternadas corridas medio paso: se ve menos cuadriculado.
        const corrido = (Math.round(y / PASO) % 2) * (PASO / 2);
        for (let x = PASO / 2 + corrido; x < width; x += PASO) {
          flechas.push(previas.get(`${x},${y}`) ?? { x, y, angulo: ANGULO_REPOSO, brillo: 0 });
        }
      }
    }

    function dibujar() {
      const { width, height } = lienzo!.getBoundingClientRect();
      ctx!.clearRect(0, 0, width, height);
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      for (const f of flechas) {
        const largo = 7 + 6 * f.brillo;
        ctx!.save();
        ctx!.translate(f.x, f.y);
        ctx!.rotate(f.angulo);
        ctx!.globalAlpha = 0.16 + 0.6 * f.brillo;
        ctx!.strokeStyle = f.brillo > 0.45 ? paleta.morado : paleta.azul;
        ctx!.lineWidth = 1.5 + f.brillo;
        ctx!.beginPath();
        ctx!.moveTo(-largo, 0);
        ctx!.lineTo(largo, 0);
        ctx!.moveTo(largo - 4 - 2 * f.brillo, -(3.5 + 2 * f.brillo));
        ctx!.lineTo(largo, 0);
        ctx!.lineTo(largo - 4 - 2 * f.brillo, 3.5 + 2 * f.brillo);
        ctx!.stroke();
        ctx!.restore();
      }
    }

    /** Un paso de la animación; sigue pidiendo cuadros mientras algo se mueva. */
    function paso() {
      cuadro = 0;
      let moviendo = false;
      for (const f of flechas) {
        let objetivo = ANGULO_REPOSO;
        let brilloObjetivo = 0;
        if (puntero) {
          const dx = puntero.x - f.x;
          const dy = puntero.y - f.y;
          objetivo = Math.atan2(dy, dx);
          brilloObjetivo = Math.max(0, 1 - Math.hypot(dx, dy) / RADIO);
        }
        // Giro por el camino corto.
        let diff = objetivo - f.angulo;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const dBrillo = brilloObjetivo - f.brillo;
        if (Math.abs(diff) > 0.002 || Math.abs(dBrillo) > 0.004) {
          f.angulo += diff * SUAVIDAD;
          f.brillo += dBrillo * SUAVIDAD;
          moviendo = true;
        } else {
          f.angulo = objetivo;
          f.brillo = brilloObjetivo;
        }
      }
      dibujar();
      if (moviendo) cuadro = requestAnimationFrame(paso);
    }

    const animar = () => {
      if (!cuadro) cuadro = requestAnimationFrame(paso);
    };

    function apuntar(clientX: number, clientY: number, objetivo: EventTarget | null) {
      const caja = zona!.getBoundingClientRect();
      puntero = { x: clientX - caja.left, y: clientY - caja.top };
      const tarjeta = (objetivo as Element | null)?.closest?.(".brillo") as HTMLElement | null;
      if (tarjeta) {
        const r = tarjeta.getBoundingClientRect();
        tarjeta.style.setProperty("--x", `${clientX - r.left}px`);
        tarjeta.style.setProperty("--y", `${clientY - r.top}px`);
      }
      if (!quieto) animar();
    }

    const alMover = (e: PointerEvent) => apuntar(e.clientX, e.clientY, e.target);
    // En el celular el dedo arrastra la página: pointermove se corta al hacer
    // scroll, así que también se siguen los eventos táctiles.
    const alTocar = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) apuntar(t.clientX, t.clientY, e.target);
    };
    const alSalir = () => {
      puntero = null;
      if (!quieto) animar();
    };

    armar();
    dibujar();

    const alCambiarTamano = new ResizeObserver(() => {
      armar();
      dibujar();
    });
    alCambiarTamano.observe(zona);

    // Modo claro/oscuro: cambian los colores.
    const alCambiarTema = new MutationObserver(() => {
      paleta = colores(zona);
      dibujar();
    });
    alCambiarTema.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    zona.addEventListener("pointermove", alMover);
    zona.addEventListener("pointerdown", alMover);
    zona.addEventListener("pointerleave", alSalir);
    zona.addEventListener("touchstart", alTocar, { passive: true });
    zona.addEventListener("touchmove", alTocar, { passive: true });
    zona.addEventListener("touchend", alSalir, { passive: true });

    return () => {
      cancelAnimationFrame(cuadro);
      alCambiarTamano.disconnect();
      alCambiarTema.disconnect();
      zona.removeEventListener("pointermove", alMover);
      zona.removeEventListener("pointerdown", alMover);
      zona.removeEventListener("pointerleave", alSalir);
      zona.removeEventListener("touchstart", alTocar);
      zona.removeEventListener("touchmove", alTocar);
      zona.removeEventListener("touchend", alSalir);
    };
  }, []);

  return (
    // overflow-clip (no hidden): recorta el canvas sin crear un contenedor de
    // scroll, así los elementos "sticky" de adentro siguen pegándose a la pantalla.
    <div ref={zonaRef} className={cn("relative overflow-clip", className)}>
      <canvas ref={lienzoRef} aria-hidden tabIndex={-1} className="pointer-events-none absolute inset-0" />
      <div className="relative">{children}</div>
    </div>
  );
}
