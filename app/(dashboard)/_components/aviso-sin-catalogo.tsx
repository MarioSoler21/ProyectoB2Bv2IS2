"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";

/**
 * Franja arriba del panel para el admin de una empresa sin productos: lo lleva
 * a importar el catálogo con IA. En la propia página de importar no se muestra.
 */
export function AvisoSinCatalogo({ href }: { href: string }) {
  const pathname = usePathname();
  if (pathname === href || pathname.startsWith(`${href}/`)) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-900 dark:text-amber-200">
      <p className="flex items-center gap-2">
        <Sparkles className="size-4 shrink-0" aria-hidden />
        Todavía no tienes catálogo: tus clientes no pueden pedir hasta que lo cargues.
      </p>
      <Link
        href={href}
        className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
      >
        Subirlo con IA
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
