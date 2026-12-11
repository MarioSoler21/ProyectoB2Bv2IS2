"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Bell, Pause, Play } from "lucide-react";
import { useTheme } from "next-themes";

/**
 * Hero de la portada: una laptop con la pantalla de Despacho y un iPhone con
 * una grabación real del portal del cliente. Las dos cambian con el tema
 * (claro/oscuro). Las capturas de la laptop se alternan solo con CSS
 * (`dark:`) para que no parpadeen al cargar; el video se elige con el tema
 * resuelto, así se descarga uno solo.
 */
const VIDEO = {
  light: { src: "/portada/celular-claro.mp4", poster: "/portada/celular-claro.jpg" },
  dark: { src: "/portada/celular-oscuro.mp4", poster: "/portada/celular-oscuro.jpg" },
} as const;

export function Dispositivos() {
  const { resolvedTheme } = useTheme();
  const videoRef = useRef<HTMLVideoElement>(null);
  // Hasta montar en el cliente no se sabe el tema: se muestran los pósters.
  const [montado, setMontado] = useState(false);
  // `pausado` es la decisión del usuario (botón o "reducir movimiento");
  // `visible` solo detiene el video mientras el hero está fuera de pantalla.
  const [pausado, setPausado] = useState(false);
  const [reducir, setReducir] = useState(false);
  const [visible, setVisible] = useState(true);
  const figuraRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMontado(true);
    // Con "reducir movimiento" el video arranca quieto; el usuario decide.
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => {
      setReducir(mq.matches);
      if (mq.matches) setPausado(true);
    };
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);

  useEffect(() => {
    const el = figuraRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const tema = resolvedTheme === "dark" ? "dark" : "light";

  // Al cambiar de tema cambia el src: se respeta si estaba en pausa.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (pausado || !visible) v.pause();
    else v.play().catch(() => setPausado(true));
  }, [pausado, visible, tema, montado]);

  return (
    <figure ref={figuraRef} className="relative mx-auto w-full max-w-xl select-none pb-10 sm:pb-6">
      <figcaption className="sr-only">
        Captura de la pantalla Despacho de Pedidly en una laptop, con los pedidos agrupados por día de entrega,
        y grabación en un iPhone del portal del cliente, donde elige el día de entrega y revisa sus pedidos.
      </figcaption>

      {/* Halo de color detrás */}
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[2.5rem] fondo-marino opacity-20 blur-3xl" />

      {/* Laptop */}
      <div aria-hidden className="mr-[12%] sm:mr-[14%]">
        <div className="rounded-t-[0.9rem] bg-neutral-800 p-[1.8%] pb-[2.2%] shadow-2xl shadow-[color-mix(in_oklch,var(--azul)_30%,transparent)] ring-1 ring-black/10 dark:bg-neutral-900 dark:ring-white/10">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[0.3rem] bg-background">
            <Image
              src="/portada/despacho-claro.jpg"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 480px, 90vw"
              className="object-cover object-left-top dark:hidden"
            />
            <Image
              src="/portada/despacho-oscuro.jpg"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 480px, 90vw"
              className="hidden object-cover object-left-top dark:block"
            />
          </div>
        </div>
        {/* Base de la laptop */}
        <div className="relative -mx-[7%] h-2.5 rounded-b-xl bg-gradient-to-b from-neutral-300 to-neutral-400 shadow-lg sm:h-3.5 dark:from-neutral-600 dark:to-neutral-700">
          <div className="absolute left-1/2 top-0 h-1 w-[16%] -translate-x-1/2 rounded-b-md bg-neutral-400 sm:h-1.5 dark:bg-neutral-800" />
        </div>
      </div>

      {/* iPhone */}
      <div className="absolute bottom-0 right-0 w-[30%] min-w-28 sm:w-[28%]">
        <div
          aria-hidden
          className="relative rounded-[1.6rem] bg-neutral-900 p-[4%] shadow-2xl shadow-black/40 ring-1 ring-neutral-700 sm:rounded-[2.1rem]"
        >
          <div className="relative aspect-[384/848] overflow-hidden rounded-[1.25rem] bg-black sm:rounded-[1.7rem]">
            <Image
              src={VIDEO.light.poster}
              alt=""
              fill
              sizes="180px"
              className="object-cover object-top dark:hidden"
            />
            <Image
              src={VIDEO.dark.poster}
              alt=""
              fill
              sizes="180px"
              className="hidden object-cover object-top dark:block"
            />
            {montado && (
              <video
                ref={videoRef}
                key={tema}
                src={VIDEO[tema].src}
                poster={VIDEO[tema].poster}
                muted
                loop
                playsInline
                preload={reducir ? "none" : "auto"}
                className="absolute inset-0 size-full object-cover object-top"
              />
            )}
            {/* Isla dinámica */}
            <div className="absolute left-1/2 top-[1.6%] h-[3.2%] w-[32%] -translate-x-1/2 rounded-full bg-black" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPausado((p) => !p)}
          disabled={!montado}
          aria-label={pausado ? "Reproducir el video del celular" : "Pausar el video del celular"}
          className="absolute -bottom-3 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border bg-background/90 text-foreground shadow-md backdrop-blur transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {pausado ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
        </button>
      </div>

      {/* Tarjeta flotante */}
      <div
        aria-hidden
        className="flotar absolute -left-6 -top-6 hidden items-center gap-2 rounded-xl border bg-card px-3 py-2 shadow-lg sm:flex"
      >
        <span className="relative grid size-8 place-items-center rounded-lg fondo-marino text-white">
          <Bell className="size-4" />
          <span className="absolute -right-0.5 -top-0.5 size-2.5 motion-safe:animate-ping rounded-full bg-[var(--morado)]" />
        </span>
        <div>
          <p className="text-xs font-semibold">Nuevo pedido</p>
          <p className="text-[11px] text-muted-foreground">hace 1 min</p>
        </div>
      </div>
    </figure>
  );
}
