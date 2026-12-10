"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Buscador de las listas del panel: escribe la consulta en `?q=` (sin
 * recargar ni mover el scroll) y la página, del servidor, filtra con ella.
 * Así el filtro sobrevive a recargar y se puede compartir el link.
 */
export function BuscadorUrl({
  placeholder,
  etiqueta,
  className,
}: {
  placeholder: string;
  /** Para lectores de pantalla: qué se busca. */
  etiqueta: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [texto, setTexto] = useState(params.get("q") ?? "");
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(espera.current), []);

  function aplicar(valor: string) {
    const siguiente = new URLSearchParams(params.toString());
    if (valor.trim()) siguiente.set("q", valor.trim());
    else siguiente.delete("q");
    const query = siguiente.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function cambiar(valor: string) {
    setTexto(valor);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => aplicar(valor), 250);
  }

  return (
    <div className={cn("relative w-full sm:max-w-sm", className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        aria-label={etiqueta}
        placeholder={placeholder}
        value={texto}
        onChange={(e) => cambiar(e.target.value)}
        className="h-10 pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {texto && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-1/2 right-1.5 -translate-y-1/2"
          aria-label="Limpiar búsqueda"
          onClick={() => {
            clearTimeout(espera.current);
            setTexto("");
            aplicar("");
          }}
        >
          <X />
        </Button>
      )}
    </div>
  );
}
