"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CANTIDAD_MAXIMA } from "@/lib/domain/pedido";
import { crearPedido } from "../../actions";

const formatoMoneda = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });

export type ProductoPedido = {
  id: number;
  nombre: string;
  sku: string;
  precio: number;
  stock_actual: number;
};

/**
 * Pedido del vendedor/admin para un cliente de la cartera. Se puede pedir sin
 * stock ("bajo pedido", decisión 2026-12-01): la existencia solo se muestra.
 * La barra de abajo muestra el total mientras se carga y evita enviar dos veces.
 */
export function FormularioPedido({
  clienteId,
  productos,
}: {
  clienteId: number;
  productos: ProductoPedido[];
}) {
  const [cantidades, setCantidades] = useState<Record<number, number>>({});

  const lineas = productos.filter((p) => (cantidades[p.id] ?? 0) > 0);
  const total = lineas.reduce((suma, p) => suma + p.precio * cantidades[p.id], 0);

  return (
    <form action={crearPedido} className="max-w-2xl">
      <input type="hidden" name="clienteId" value={clienteId} />

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Producto</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {productos.map((producto) => (
                <TableRow key={producto.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">{producto.nombre}</p>
                    <p className="text-xs text-muted-foreground">{producto.sku}</p>
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {formatoMoneda.format(producto.precio)}
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {producto.stock_actual > 0 ? (
                      producto.stock_actual
                    ) : (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:text-amber-400">
                        Bajo pedido
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Input
                      type="number"
                      name={`cantidad_${producto.id}`}
                      aria-label={`Cantidad de ${producto.nombre}`}
                      min={0}
                      max={CANTIDAD_MAXIMA}
                      defaultValue={0}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setCantidades((actual) => ({
                          ...actual,
                          [producto.id]: Number.isFinite(n) && n > 0 ? n : 0,
                        }));
                      }}
                      className="ml-auto w-20 text-right"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 mt-4 flex items-center justify-between gap-4 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {lineas.length === 0 ? (
            "Agrega al menos un producto."
          ) : (
            <>
              {lineas.length} {lineas.length === 1 ? "producto" : "productos"} ·{" "}
              <span className="font-semibold text-foreground tabular-nums">
                {formatoMoneda.format(total)}
              </span>
            </>
          )}
        </p>
        <BotonCrear deshabilitado={lineas.length === 0} />
      </div>
    </form>
  );
}

function BotonCrear({ deshabilitado }: { deshabilitado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={deshabilitado || pending}>
      {pending ? "Creando…" : "Crear pedido"}
    </Button>
  );
}
