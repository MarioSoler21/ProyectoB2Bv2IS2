import { cn } from "@/lib/utils";

/**
 * "Agotado" (control manual de existencias). Siempre con la palabra, nunca
 * solo color. `solida` para ir encima de una foto (el fondo cambia).
 */
export function InsigniaAgotado({ solida = false, className }: { solida?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "rounded px-1.5 py-0.5 text-xs font-semibold uppercase",
        solida ? "bg-destructive text-white" : "bg-destructive/10 text-red-700 dark:text-red-400",
        className,
      )}
    >
      Agotado
    </span>
  );
}
