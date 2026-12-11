"use client";

import { ShoppingCart } from "lucide-react";

import { CatalogoProductos } from "@/components/pedido/catalogo-productos";
import { OfertaSugerido, type LineaSugerida } from "@/components/pedido/oferta-sugerido";
import { agregarUno, fijarCantidad } from "@/lib/portal/borrador";
import { contar, formatearMoneda } from "@/lib/portal/formato";
import type { LineaPedido, ProductoPortal } from "@/lib/portal/types";

type Props = {
  productos: ProductoPortal[];
  lineas: LineaPedido[];
  total: number;
  /** Pedido sugerido del día; vacío si no hay o ya se agregó. */
  sugerido: LineaSugerida[];
  onAgregarSugerido: () => void;
  onCambiarLineas: (cambio: (actuales: LineaPedido[]) => LineaPedido[]) => void;
  onVerPedido: () => void;
};

/**
 * Armado del pedido de un día: el catálogo para sumar productos. El pedido se
 * revisa, edita y envía en el carrito (tabla), que abre la barra de abajo.
 */
export function ArmadoPedido({
  productos,
  lineas,
  total,
  sugerido,
  onAgregarSugerido,
  onCambiarLineas,
  onVerPedido,
}: Props) {
  // Productos del borrador que el admin marcó agotados después de agregarlos.
  const agotados = new Set(productos.filter((p) => p.estado === "agotado").map((p) => p.id));
  const enBorradorAgotados = lineas.filter((l) => agotados.has(l.productoId)).length;

  return (
    <div className="space-y-6">
      <div role="status">
        {enBorradorAgotados > 0 && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
            {enBorradorAgotados === 1
              ? "Un producto de tu pedido está agotado. Quítalo para poder enviarlo."
              : `${enBorradorAgotados} productos de tu pedido están agotados. Quítalos para poder enviarlo.`}
          </p>
        )}
      </div>

      {sugerido.length > 0 && (
        <OfertaSugerido
          lineas={sugerido}
          detalle="Según lo que sueles pedir este día."
          onAgregar={onAgregarSugerido}
        />
      )}

      <CatalogoProductos
        productos={productos}
        lineas={lineas}
        onAgregar={(id) => {
          if (!agotados.has(id)) onCambiarLineas((ls) => agregarUno(ls, id));
        }}
        onCambiarCantidad={(id, cantidad) => onCambiarLineas((ls) => fijarCantidad(ls, id, cantidad))}
      />

      {lineas.length > 0 && (
        <button
          type="button"
          onClick={onVerPedido}
          className="sticky bottom-4 z-10 mx-auto flex w-fit items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ShoppingCart className="size-4" aria-hidden />
          Ver pedido · {contar(lineas.length, "producto")} · {formatearMoneda(total)}
        </button>
      )}
    </div>
  );
}
