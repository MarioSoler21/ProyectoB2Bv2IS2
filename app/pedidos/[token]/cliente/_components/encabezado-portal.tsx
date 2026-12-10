"use client";

import { ShoppingCart } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { ClientePortal } from "@/lib/portal/types";

type Props = {
  cliente: ClientePortal;
  productosEnPedido: number;
  onAbrirCarrito: () => void;
};

export function EncabezadoPortal({ cliente, productosEnPedido, onAbrirCarrito }: Props) {
  const { branding } = cliente;

  return (
    // Marco azul de Pedidly (.marco-pedidly en globals.css) para reconocer la marca.
    <header className="px-3 pt-3 sm:px-4">
      <div className="marco-pedidly mx-auto flex max-w-2xl items-center gap-3 rounded-2xl px-4 pt-5 pb-4">
        <BrandLogo logoUrl={branding.logoUrl} nombre={branding.nombreApp} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl leading-tight font-bold uppercase sm:text-2xl">
            {cliente.tenantNombre}
          </h1>
          <p className="truncate text-sm text-muted-foreground">{cliente.nombreNegocio}</p>
        </div>

        <Button
          variant="ghost"
          size="icon-lg"
          className="relative"
          aria-label={`Ver mi pedido (${productosEnPedido} productos)`}
          onClick={onAbrirCarrito}
        >
          <ShoppingCart className="size-5" />
          {productosEnPedido > 0 && (
            <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
              {productosEnPedido}
            </span>
          )}
        </Button>
        <ThemeToggle />
      </div>
    </header>
  );
}
