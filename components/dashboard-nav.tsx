"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Users,
  Truck,
  Settings,
  BarChart3,
  Download,
  Package,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/home", label: "Inicio", icon: Home },
  { href: "/mis-clientes", label: "Mis clientes", icon: Users },
  { href: "/productos", label: "Productos", icon: Package },
  { href: "/despacho", label: "Despacho", icon: Truck },
  { href: "/cuentas", label: "Cuentas por cobrar", icon: Wallet },
  { href: "/admin", label: "Admin", icon: Settings },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/descargas", label: "Descargas", icon: Download },
];

const NOMBRE_CORTO: Record<string, string> = {
  "/mis-clientes": "Clientes",
  "/dashboard": "Números",
  "/cuentas": "Cobros",
};

function useNavVisible(permitidas: readonly string[]) {
  const pathname = usePathname();
  // Quien administra llega a Productos por Admin: no se repite en el menú.
  const conAdmin = permitidas.includes("/admin");
  const visibles = NAV.filter(
    (item) =>
      item.href === "/home" || (permitidas.includes(item.href) && !(conAdmin && item.href === "/productos")),
  );
  const activo = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return { visibles, activo };
}

/**
 * Barra de pestañas abajo, solo en el celular (como una app): las secciones
 * del rol a un toque con el pulgar. El resto (cuenta, cerrar sesión) sigue en
 * el menú de arriba.
 */
export function NavInferior({ permitidas }: { permitidas: readonly string[] }) {
  const { visibles, activo } = useNavVisible(permitidas);
  if (visibles.length < 2) return null;
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="flex">
        {visibles.map((item) => {
          const Icon = item.icon;
          const on = activo(item.href);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 px-1 pt-2 pb-1.5 text-[11px] font-medium transition-colors",
                  on ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    on && "bg-primary/12",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="max-w-full truncate">{NOMBRE_CORTO[item.href] ?? item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Menú del panel. `permitidas` sale del rol (lib/auth/permisos.ts); Inicio siempre está. */
export function DashboardNav({ permitidas }: { permitidas: readonly string[] }) {
  const { visibles, activo } = useNavVisible(permitidas);

  return (
    <nav className="flex flex-col gap-0.5">
      {visibles.map((item) => {
        const active = activo(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
