import type { Metadata } from "next";
import Link from "next/link";

import { LogoPedidly } from "@/components/logo-pedidly";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Página no encontrada",
  robots: { index: false },
};

/** 404 propia: Next responde con status 404 al usarla. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <LogoPedidly className="h-12" />
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">Error 404</p>
        <h1 className="text-2xl font-semibold">No encontramos esta página</h1>
        <p className="max-w-sm text-muted-foreground">
          El link puede estar mal escrito o la página ya no existe.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">Ir al inicio</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/login">Entrar</Link>
        </Button>
      </div>
    </main>
  );
}
