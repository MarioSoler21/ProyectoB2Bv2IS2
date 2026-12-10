"use client";

import { useTransition } from "react";
import { Loader2, Send, ShoppingCart, X } from "lucide-react";
import { toast } from "sonner";

import { SelectorCantidad } from "@/components/pedido/selector-cantidad";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NOTAS_MAX_CARACTERES, totalEstimado } from "@/lib/portal/borrador";
import { contar, formatearMoneda } from "@/lib/portal/formato";
import type { FechaISO, LineaPedido, ProductoPortal } from "@/lib/portal/types";

import { enviarCarrito } from "../actions";

type Props = {
  token: string;
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  fecha: FechaISO;
  /** "Mañana 11 dic.": para qué día es el pedido. */
  entrega: string;
  lineas: LineaPedido[];
  notas: string;
  productosPorId: ReadonlyMap<number, ProductoPortal>;
  /** El día ya tiene un pedido enviado y no se está armando otro. */
  yaEnviado: boolean;
  onCambiarCantidad: (productoId: number, cantidad: number) => void;
  onQuitar: (productoId: number) => void;
  onNotas: (notas: string) => void;
  onHacerOtro: () => void;
  onEnviado: () => void;
  /** Variables de marca del tenant: el Sheet se renderiza fuera del wrapper que las define. */
  style?: React.CSSProperties;
};

/** El pedido del día en una tabla editable, con el botón para enviarlo. */
export function Carrito({
  token,
  abierto,
  onAbiertoChange,
  fecha,
  entrega,
  lineas,
  notas,
  productosPorId,
  yaEnviado,
  onCambiarCantidad,
  onQuitar,
  onNotas,
  onHacerOtro,
  onEnviado,
  style,
}: Props) {
  const [enviando, iniciarEnvio] = useTransition();
  const filas = lineas.flatMap((linea) => {
    const producto = productosPorId.get(linea.productoId);
    return producto ? [{ linea, producto }] : [];
  });
  const total = totalEstimado(lineas, productosPorId);

  function enviar() {
    iniciarEnvio(async () => {
      const pedido = {
        fechaEntrega: fecha,
        notas: notas.trim(),
        lineas: lineas.filter((l) => l.cantidad > 0),
      };
      const resultado = await enviarCarrito(token, [pedido]);
      if (!resultado.ok) {
        toast.error(resultado.error);
        return;
      }
      toast.success(`¡Pedido #${resultado.numeros[0]} enviado!`);
      onEnviado();
    });
  }

  return (
    <Sheet open={abierto} onOpenChange={onAbiertoChange}>
      <SheetContent
        side="bottom"
        style={style}
        className="mx-auto max-h-[90vh] max-w-2xl gap-0 rounded-t-2xl"
      >
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2 text-lg font-bold">
            <ShoppingCart className="size-5 text-primary" aria-hidden /> Tu pedido
          </SheetTitle>
          <SheetDescription>Entrega: {entrega}</SheetDescription>
        </SheetHeader>

        {yaEnviado ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="text-sm text-muted-foreground">Ya enviaste el pedido de este día.</p>
            <Button variant="outline" onClick={onHacerOtro}>
              Hacer otro pedido
            </Button>
          </div>
        ) : filas.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <ShoppingCart className="size-10 text-muted-foreground" aria-hidden />
            <p className="text-sm text-muted-foreground">Tu pedido está vacío.</p>
            <Button variant="outline" onClick={() => onAbiertoChange(false)}>
              Ver catálogo
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-muted/90 text-xs text-muted-foreground backdrop-blur">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left font-medium">
                      Producto
                    </th>
                    <th scope="col" className="px-1 py-2 text-center font-medium">
                      Cantidad
                    </th>
                    <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">
                      Subtotal
                    </th>
                    <th scope="col" className="w-10 px-1 py-2">
                      <span className="sr-only">Quitar</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filas.map(({ linea, producto }) => (
                    <tr key={producto.id}>
                      <td className="max-w-0 px-3 py-2">
                        <p className="truncate font-semibold" title={producto.nombre}>
                          {producto.nombre}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {producto.unidad} · {formatearMoneda(producto.precio)}
                          <span className="sm:hidden">
                            {" "}
                            · {formatearMoneda(linea.cantidad * producto.precio)}
                          </span>
                        </p>
                      </td>
                      <td className="px-1 py-2">
                        <div className="flex justify-center">
                          <SelectorCantidad
                            cantidad={linea.cantidad}
                            producto={producto.nombre}
                            onCambiar={(n) => onCambiarCantidad(producto.id, n)}
                          />
                        </div>
                      </td>
                      <td className="hidden px-2 py-2 text-right font-semibold tabular-nums sm:table-cell">
                        {formatearMoneda(linea.cantidad * producto.precio)}
                      </td>
                      <td className="px-1 py-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Quitar ${producto.nombre}`}
                          onClick={() => onQuitar(producto.id)}
                        >
                          <X />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <SheetFooter className="gap-3 border-t">
              <Input
                aria-label="Nota para la entrega (opcional)"
                placeholder="Nota (opcional)"
                maxLength={NOTAS_MAX_CARACTERES}
                value={notas}
                onChange={(e) => onNotas(e.target.value)}
                className="h-10 rounded-xl"
              />
              <p className="flex justify-between text-sm text-muted-foreground">
                <span>Total · {contar(filas.length, "producto")}</span>
                <span className="text-base font-bold text-foreground tabular-nums">
                  {formatearMoneda(total)}
                </span>
              </p>
              <Button
                size="lg"
                className="h-12 w-full rounded-xl text-base font-bold"
                disabled={enviando}
                onClick={enviar}
              >
                {enviando ? (
                  <>
                    <Loader2 className="animate-spin" /> Enviando…
                  </>
                ) : (
                  <>
                    <Send /> Enviar pedido
                  </>
                )}
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
