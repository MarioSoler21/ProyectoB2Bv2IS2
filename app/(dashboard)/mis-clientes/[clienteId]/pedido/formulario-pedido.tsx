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
import { OfertaSugerido } from "@/components/pedido/oferta-sugerido";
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
import { CONDICIONES_PAGO, CONDICION_LABEL, type CondicionPago } from "@/lib/domain/cuentas";
import { CANTIDAD_MAXIMA } from "@/lib/domain/pedido";
import { coincideConsulta } from "@/lib/filtro-texto";
import type { LineaPedido } from "@/lib/portal/types";
import { crearPedido } from "../../actions";

const formatoMoneda = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });

export type ProductoPedido = {
  id: number;
  nombre: string;
  sku: string;
  precio: number;
  /** null en control manual: el número no se lleva, solo disponible/agotado. */
  stock_actual: number | null;
  unidad_medida: string;
  /** Marcado agotado (control manual): no se puede pedir. */
  agotado: boolean;
  /** Control por cantidades: en 0 o menos se pide "bajo pedido". */
  bajoPedido: boolean;
};

/**
 * Pedido del vendedor/admin para un cliente de la cartera. Se puede pedir sin
 * stock ("bajo pedido", decisión 2026-12-01); lo marcado agotado no (el
 * servidor también lo rechaza).
 * Enter en una cantidad no envía nada: el pedido se crea solo desde el
 * resumen, después de revisarlo.
 */
export function FormularioPedido({
  clienteId,
  productos,
  sugerencia,
  detalleSugerencia,
  condicionInicial,
}: {
  clienteId: number;
  /** Condición del cliente. null = el crédito no está disponible (falta la migración). */
  condicionInicial: CondicionPago | null;
  productos: ProductoPedido[];
  /** Pedido sugerido para este cliente: se ofrece arriba, no se carga solo. */
  sugerencia: LineaPedido[];
  detalleSugerencia: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  // Lo que está escrito en cada casilla ("" = nada); la cantidad sale de ahí.
  const [textos, setTextos] = useState<Record<number, string>>({});
  const [sugeridoAgregado, setSugeridoAgregado] = useState(false);
  const cantidades: Record<number, number> = {};
  for (const [id, texto] of Object.entries(textos)) {
    const n = Number(texto);
    if (Number.isFinite(n) && n > 0) cantidades[Number(id)] = n;
  }
  const porId = new Map(productos.map((p) => [p.id, p]));
  const sugerido = sugeridoAgregado
    ? []
    : sugerencia.flatMap((l) => {
        const p = porId.get(l.productoId);
        return p
          ? [{ id: p.id, nombre: p.nombre, cantidad: l.cantidad, unidad: p.unidad_medida, subtotal: l.cantidad * p.precio }]
          : [];
      });

  function agregarSugerido() {
    // Lo que el vendedor ya cargó se respeta; el resto entra con lo sugerido.
    setTextos((actual) => {
      const siguiente = { ...actual };
      for (const l of sugerencia) {
        if (!(Number(siguiente[l.productoId]) > 0)) siguiente[l.productoId] = String(l.cantidad);
      }
      return siguiente;
    });
    setSugeridoAgregado(true);
  }
  const [consulta, setConsulta] = useState("");
  const [revisando, setRevisando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [condicion, setCondicion] = useState<CondicionPago | null>(condicionInicial);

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
      {condicion && <input type="hidden" name="condicion_pago" value={condicion} />}

      {sugerido.length > 0 && (
        <OfertaSugerido
          lineas={sugerido}
          detalle={detalleSugerencia}
          onAgregar={agregarSugerido}
        />
      )}

      <div className="relative my-3">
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
                <TableHead className="hidden sm:table-cell">Precio</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.size === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                    Ningún producto coincide con «{consulta.trim()}».
                  </TableCell>
                </TableRow>
              )}
              {/* Las filas que no coinciden se ocultan, no se quitan: así no se pierde lo cargado. */}
              {productos.map((producto) => (
                <TableRow key={producto.id} hidden={!visibles.has(producto.id)}>
                  <TableCell className="whitespace-normal">
                    <p className="font-medium text-foreground">{producto.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      {producto.sku}
                      {/* En el celular el precio va aquí: no hay ancho para su columna. */}
                      <span className="sm:hidden">
                        {" · "}
                        <span className="tabular-nums">{formatoMoneda.format(producto.precio)}</span>
                      </span>
                    </p>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">
                    {formatoMoneda.format(producto.precio)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Input
                      type="number"
                      inputMode="decimal"
                      name={`cantidad_${producto.id}`}
                      aria-label={`Cantidad de ${producto.nombre}${producto.agotado ? ", agotado" : ""}`}
                      disabled={producto.agotado}
                      min={0}
                      max={CANTIDAD_MAXIMA}
                      placeholder="0"
                      value={textos[producto.id] ?? ""}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const valor = e.target.value;
                        setTextos((actual) => ({ ...actual, [producto.id]: valor }));
                      }}
                      className="ml-auto h-11 w-20 text-right text-base sm:h-9 sm:text-sm"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-0 mt-4 flex items-center justify-between gap-4 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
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
          {condicion && (
            <div role="radiogroup" aria-label="Condición de pago" className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Pago:</span>
              {CONDICIONES_PAGO.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={condicion === c}
                  disabled={enviando}
                  onClick={() => setCondicion(c)}
                  className={`rounded-full px-3 py-1 ring-1 transition-colors ${
                    condicion === c
                      ? "bg-primary text-primary-foreground ring-primary"
                      : "text-foreground ring-foreground/15 hover:bg-muted"
                  }`}
                >
                  {CONDICION_LABEL[c]}
                </button>
              ))}
            </div>
          )}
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
