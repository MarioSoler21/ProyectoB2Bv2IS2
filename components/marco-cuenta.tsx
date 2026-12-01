import { LogoPedidly } from "@/components/logo-pedidly";
import { ThemeToggle } from "@/components/theme-toggle";
import { ZonaCursor } from "@/components/zona-cursor";
import { cn } from "@/lib/utils";

/**
 * Marco de las pantallas de la cuenta (registro, suscripción, bienvenida):
 * llevan la marca de Pedidly, no la de la empresa, porque todavía no hay
 * empresa configurada o no tiene acceso al panel.
 */
export function MarcoCuenta({
  children,
  ancho = "md",
  acciones,
}: {
  children: React.ReactNode;
  ancho?: "sm" | "md" | "lg";
  /** Botones arriba a la derecha (ej. cerrar sesión). */
  acciones?: React.ReactNode;
}) {
  return (
    <ZonaCursor className="tema-entrada fondo-entrada min-h-screen">
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <LogoPedidly className="h-8" />
        <div className="flex items-center gap-2">
          {acciones}
          <ThemeToggle />
        </div>
      </header>
      <main
        className={cn(
          "mx-auto w-full px-4 pb-16 pt-6 sm:px-6",
          { sm: "max-w-md", md: "max-w-3xl", lg: "max-w-5xl" }[ancho],
        )}
      >
        {children}
      </main>
    </ZonaCursor>
  );
}
