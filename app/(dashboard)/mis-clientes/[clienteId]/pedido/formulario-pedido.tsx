"use client";

import { useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { coincideConsulta } from "@/lib/filtro-texto";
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
 * Enter en una cantidad no envía nada: el pedido se crea solo desde el
 * resumen, después de revisarlo.
 */
export function FormularioPedido({
  clienteId,
  productos,
}: {
  clienteId: number;
  productos: ProductoPedido[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [cantidades, setCantidades] = useState<Record<number, number>>({});
  const [consulta, setConsulta] = useState("");
  const [revisando, setRevisando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const lineas = productos.filter((p) => (cantidades[p.id] ?? 0) > 0);
  const total = lineas.reduce((suma, p) => suma + p.precio * cantidades[p.id], 0);
  const visibles = new Set(
    productos.filter((p) => coincideConsulta([p.nombre, p.sku], consulta)).map((p) => p.id),
  );

  function confirmar() {
    setEnviando(true);
    formRef.current?.requestSubmit();
  }

  return (
    <form
      ref={formRef}
      action={crearPedido}
      className="max-w-3xl"
      onKeyDown={(e) => {
        // En celular "Ir" también es Enter: que no cree el pedido sin revisar.
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      <input type="hidden" name="clienteId" value={clienteId} />

      <div className="relative mb-3">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          aria-label="Buscar producto por nombre o código"
          placeholder="Buscar por nombre o código…"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          className="h-11 pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {consulta && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-2 -translate-y-1/2"
            aria-label="Limpiar búsqueda"
            onClick={() => setConsulta("")}
          >
            <X />
          </Button>
        )}
      </div>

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
              {visibles.size === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                    Ningún producto coincide con «{consulta.trim()}».
                  </TableCell>
                </TableRow>
              )}
              {/* Las filas que no coinciden se ocultan, no se quitan: así no se pierde lo cargado. */}
              {productos.map((producto) => (
                <TableRow key={producto.id} hidden={!visibles.has(producto.id)}>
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
                      inputMode="decimal"
                      name={`cantidad_${producto.id}`}
                      aria-label={`Cantidad de ${producto.nombre}`}
                      min={0}
                      max={CANTIDAD_MAXIMA}
                      defaultValue={0}
                      onFocus={(e) => e.target.select()}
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
        <Button type="button" disabled={lineas.length === 0} onClick={() => setRevisando(true)}>
          Revisar pedido
        </Button>
      </div>

      <AlertDialog open={revisando} onOpenChange={(abierto) => !enviando && setRevisando(abierto)}>
        <AlertDialogContent className="max-h-[90vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Crear este pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              Queda confirmado y pasa a despacho.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="divide-y rounded-lg border text-sm">
            {lineas.map((p) => (
              <li key={p.id} className="flex items-baseline gap-3 px-3 py-2">
                <span className="w-12 shrink-0 font-semibold tabular-nums">{cantidades[p.id]}</span>
                <span className="min-w-0 flex-1">{p.nombre}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatoMoneda.format(p.precio * cantidades[p.id])}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatoMoneda.format(total)}</span>
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={enviando}>Seguir editando</AlertDialogCancel>
            <Button type="button" disabled={enviando} onClick={confirmar}>
              {enviando && <Loader2 className="animate-spin" />}
              {enviando ? "Creando…" : "Crear pedido"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
