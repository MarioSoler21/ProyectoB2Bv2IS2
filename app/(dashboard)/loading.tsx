import { Skeleton } from "@/components/ui/skeleton";

/**
 * Esqueleto genérico del panel: aparece apenas se toca una sección del menú,
 * mientras el servidor trae los datos (despacho tiene uno propio).
 */
export default function CargandoPanel() {
  return (
    <div className="space-y-6 p-6 lg:p-8" aria-busy="true">
      <span className="sr-only" role="status">
        Cargando…
      </span>
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl border bg-card p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
