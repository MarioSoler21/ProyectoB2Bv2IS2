"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin", label: "Resumen" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/zonas", label: "Zonas" },
  { href: "/admin/categorias", label: "Categorías" },
  { href: "/admin/importar", label: "Importar" },
  { href: "/admin/integraciones", label: "Integraciones" },
  { href: "/admin/configuracion", label: "Configuración" },
];

export function AdminTabs() {
  const pathname = usePathname();
  const barra = useRef<HTMLDivElement>(null);

  // En el celular las pestañas no entran: que la activa quede a la vista.
  useEffect(() => {
    barra.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <div
      ref={barra}
      className="mb-5 -mx-4 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:-mx-6 sm:mb-6 sm:px-6 lg:-mx-8 lg:px-8 [&::-webkit-scrollbar]:hidden"
    >
      <nav className="flex gap-1">
        {TABS.map((t) => {
          const active =
            t.href === "/admin"
              ? pathname === "/admin"
              : pathname === t.href || pathname.startsWith(`${t.href}/`);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
