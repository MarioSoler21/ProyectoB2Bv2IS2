import { Button } from "@/components/ui/button";
import { PROVEEDORES_OAUTH, type ProveedorOAuth } from "@/lib/auth/oauth";

/**
 * Botones "Continuar con Google / Microsoft". Son enlaces normales (GET a
 * /auth/oauth) y no formularios: así funcionan sin JavaScript y no chocan con
 * `form-action 'self'` de la CSP al redirigir al proveedor.
 */
export function BotonesOAuth({
  proveedores,
  accion = "Continuar",
}: {
  proveedores: ProveedorOAuth[];
  accion?: string;
}) {
  if (proveedores.length === 0) return null;
  return (
    <div className="space-y-2">
      {proveedores.map((p) => (
        <Button key={p} asChild variant="outline" size="lg" className="h-10 w-full gap-2.5">
          {/* <a> y no <Link>: Link prefetchearía la ruta y arrancaría el login solo. */}
          <a href={`/auth/oauth?proveedor=${p}`}>
            {p === "google" ? <LogoGoogle /> : <LogoMicrosoft />}
            {accion} con {PROVEEDORES_OAUTH[p].nombre}
          </a>
        </Button>
      ))}
    </div>
  );
}

/** Separador "o con tu correo" entre los botones y el formulario. */
export function SeparadorOAuth({ texto = "o con tu correo" }: { texto?: string }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" aria-hidden />
      <span>{texto}</span>
      <span className="h-px flex-1 bg-border" aria-hidden />
    </div>
  );
}

function LogoGoogle() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden focusable="false">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.28a12 12 0 0 0 0 10.76l4.01-3.1z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.53 11.53 0 0 0 12 0 12 12 0 0 0 1.28 6.62l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z" />
    </svg>
  );
}

function LogoMicrosoft() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden focusable="false">
      <path fill="#F25022" d="M1 1h10.5v10.5H1z" />
      <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
      <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
      <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
    </svg>
  );
}
