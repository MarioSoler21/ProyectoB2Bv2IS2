"use client"; // Los límites de error tienen que ser componentes de cliente.

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Si una sección del panel falla (Supabase caído, red lenta…), se ve este
 * aviso dentro del panel —con el menú a mano— en vez de la pantalla de error
 * genérica de Next.
 */
export default function ErrorPanel({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center p-6">
      <div
        role="alert"
        className="w-full max-w-md space-y-4 rounded-xl border bg-card p-6 text-center"
      >
        <TriangleAlert className="mx-auto size-8 text-destructive" aria-hidden />
        <div className="space-y-1">
          <h1 className="font-heading text-lg font-semibold text-foreground">
            No pudimos cargar esta sección
          </h1>
          <p className="text-sm text-muted-foreground">
            Puede ser la conexión. Vuelve a intentarlo; si sigue pasando, avísale al
            administrador.
          </p>
          {error.digest && (
            <p className="font-mono text-xs text-muted-foreground">Código: {error.digest}</p>
          )}
        </div>
        <Button onClick={() => retry()}>Reintentar</Button>
      </div>
    </main>
  );
}
