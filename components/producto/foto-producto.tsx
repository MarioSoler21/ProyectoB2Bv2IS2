import {
  Apple,
  Baby,
  Beef,
  BrickWall,
  Candy,
  Car,
  Carrot,
  Coffee,
  Croissant,
  CupSoda,
  Cylinder,
  Drumstick,
  Egg,
  Fish,
  Hammer,
  House,
  IceCreamCone,
  Layers,
  Lightbulb,
  Milk,
  Mountain,
  Nut,
  Package,
  PaintBucket,
  PawPrint,
  Pencil,
  Pill,
  Shirt,
  SprayCan,
  Sprout,
  Trees,
  Wheat,
  Wine,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { ilustracionDeProducto, type IconoIlustracion, type Tono } from "@/lib/producto/ilustracion";
import { cn } from "@/lib/utils";

const ICONOS: Record<IconoIlustracion, LucideIcon> = {
  cemento: Package,
  piedra: Mountain,
  ladrillo: BrickWall,
  acero: Layers,
  tuberia: Cylinder,
  electrico: Zap,
  luz: Lightbulb,
  pintura: PaintBucket,
  herramienta: Hammer,
  tornilleria: Nut,
  techo: House,
  madera: Trees,
  limpieza: SprayCan,
  carne: Beef,
  pollo: Drumstick,
  pescado: Fish,
  lacteo: Milk,
  huevo: Egg,
  grano: Wheat,
  pan: Croissant,
  fruta: Apple,
  verdura: Carrot,
  bebida: CupSoda,
  cafe: Coffee,
  licor: Wine,
  dulce: Candy,
  congelado: IceCreamCone,
  farmacia: Pill,
  bebe: Baby,
  mascota: PawPrint,
  jardin: Sprout,
  ropa: Shirt,
  papeleria: Pencil,
  auto: Car,
  generico: Wrench,
};

/** Fondo suave + ícono del mismo color, legibles en claro y en oscuro. */
const TONOS: Record<Tono, string> = {
  azul: "bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
  ambar: "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
  verde: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
  rojo: "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300",
  violeta: "bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300",
  cian: "bg-cyan-100 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-300",
  gris: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  naranja: "bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-300",
  rosa: "bg-pink-100 text-pink-600 dark:bg-pink-950/60 dark:text-pink-300",
};

/**
 * Foto de un producto o, si no tiene, una ilustración genérica según de qué
 * es (cemento, pintura, carne…), para que el catálogo no tenga huecos. La
 * foto se muestra entera (object-contain): las de catálogo suelen ser de
 * formas distintas y recortarlas esconde la presentación.
 *
 * <img> normal y no next/image: las fotos ya vienen achicadas (la IA las pasa
 * a WEBP de ~800 px) y pueden ser enlaces https de cualquier dominio.
 */
export function FotoProducto({
  url,
  nombre,
  categoria,
  className,
}: {
  url: string | null | undefined;
  nombre: string;
  categoria?: string | null;
  className?: string;
}) {
  if (url) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/60",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={nombre} loading="lazy" decoding="async" className="size-full object-contain" />
      </div>
    );
  }

  const { icono, tono } = ilustracionDeProducto(nombre, categoria);
  const Icono = ICONOS[icono];
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
        className,
        // Después de className: la ilustración siempre lleva su color de fondo.
        TONOS[tono],
      )}
    >
      <Icono className="size-1/2 max-h-16 max-w-16" strokeWidth={1.5} aria-hidden />
    </div>
  );
}
