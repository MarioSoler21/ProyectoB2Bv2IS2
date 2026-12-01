import Image from "next/image";

import { PRODUCTO } from "@/lib/branding";
import { cn } from "@/lib/utils";
import isotipo from "@/public/brand/pedidly-isotipo.png";
import isotipoOscuro from "@/public/brand/pedidly-isotipo-oscuro.png";
import logoClaro from "@/public/brand/pedidly.png";
import logoOscuro from "@/public/brand/pedidly-oscuro.png";

/**
 * Marca del producto (Pedidly), no la del tenant. Fondo transparente: azul
 * marino en tema claro y blanco en tema oscuro, para que contraste siempre.
 */
export function LogoPedidly({ className, priority }: { className?: string; priority?: boolean }) {
  const clases = cn("h-10 w-auto", className);
  return (
    <>
      <Image src={logoClaro} alt={PRODUCTO.nombre} priority={priority} className={cn(clases, "dark:hidden")} />
      <Image
        src={logoOscuro}
        alt={PRODUCTO.nombre}
        priority={priority}
        className={cn(clases, "hidden dark:block")}
      />
    </>
  );
}

/** Solo la "P": para espacios chicos o cuando el tenant no tiene logo. */
export function IsotipoPedidly({ className }: { className?: string }) {
  const clases = cn("size-9", className);
  return (
    <>
      <Image src={isotipo} alt={PRODUCTO.nombre} className={cn(clases, "dark:hidden")} />
      <Image src={isotipoOscuro} alt={PRODUCTO.nombre} className={cn(clases, "hidden dark:block")} />
    </>
  );
}

/** Firma discreta del SaaS dentro de espacios con la marca del tenant. */
export function ConTecnologiaPedidly({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      Con tecnología de
      <Image src={isotipo} alt="" className="size-4 dark:hidden" />
      <Image src={isotipoOscuro} alt="" className="hidden size-4 dark:block" />
      <span className="font-semibold text-foreground">{PRODUCTO.nombre}</span>
    </p>
  );
}
