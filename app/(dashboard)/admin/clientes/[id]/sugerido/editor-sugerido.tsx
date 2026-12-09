"use client";

import { useMemo, useState, useTransition } from "react";
import { Sparkles, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { BuscadorProductos } from "@/components/pedido/buscador-productos";
import { FotoProducto } from "@/components/producto/foto-producto";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { agregarUno, normalizarCantidad, quitarLinea } from "@/lib/portal/borrador";
import { formatearCantidad } from "@/lib/portal/formato";
import { NOMBRES_DIA, PEDIDOS_POR_DIA, type OrigenSugerencia } from "@/lib/portal/sugerencias";
import type { LineaPedido, ProductoPortal } from "@/lib/portal/types";
import { cn } from "@/lib/utils";
import { guardarSugeridoDia } from "./actions";

export type DiaSugerido = {
  dia: number;
  /** Plantilla manual guardada ([] = el día usa la automática). */
  manual: LineaPedido[];
  automatica: LineaPedido[];
  origenAutomatica: OrigenSugerencia;
  /** Pedidos del historial con entrega ese día de la semana. */
  pedidosEseDia: number;
};

function textoOrigen(d: DiaSugerido): string {
  switch (d.origenAutomatica) {
    case "historial":
      return `Lo que pide habitualmente los ${NOMBRES_DIA[d.dia].toLowerCase()} (últimos ${Math.min(d.pedidosEseDia, PEDIDOS_POR_DIA)} pedidos de ese día).`;
    case "ultimo":
      return `Todavía no tiene pedidos para un ${NOMBRES_DIA[d.dia].toLowerCase()}: se sugiere su último pedido.`;
    default:
      return "Este cliente todavía no tiene pedidos: el portal empieza vacío.";
  }
}

/**
 * Editor del pedido sugerido por día de la semana. Cada día está en modo
 * automático (se calcula del historial) o manual (plantilla del admin).
 */
export function EditorSugerido({
  clienteId,
  productos,
  dias,
}: {
  clienteId: number;
  productos: ProductoPortal[];
  dias: DiaSugerido[];
}) {
  const [seleccionado, setSeleccionado] = useState(dias[0].dia);
  // Borradores por día (solo los días que se están editando).
  const [borradores, setBorradores] = useState<Record<number, LineaPedido[]>>({});
  const [guardando, iniciar] = useTransition();

  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);
  const actual = dias.find((d) => d.dia === seleccionado) ?? dias[0];
  const borrador = borradores[actual.dia];
  const editando = borrador !== undefined;
  const esManual = actual.manual.length > 0;

  function cambiarBorrador(lineas: LineaPedido[]) {
    setBorradores((b) => ({ ...b, [actual.dia]: lineas }));
  }

  function descartar() {
    setBorradores((b) => {
      const resto = { ...b };
      delete resto[actual.dia];
      return resto;
    });
  }

  function guardar(lineas: LineaPedido[], mensaje: string) {
    iniciar(async () => {
      const r = await guardarSugeridoDia({ clienteId, dia: actual.dia, lineas });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      descartar();
      toast.success(mensaje);
    });
  }

  const aGuardar = borrador?.filter((l) => l.cantidad > 0) ?? [];
  const lineasVisibles = editando ? borrador : esManual ? actual.manual : actual.automatica;

  return (
    <div className="max-w-3xl space-y-4">
      <div role="tablist" aria-label="Día de entrega" className="flex flex-wrap gap-2">
        {dias.map((d) => {
          const activo = d.dia === seleccionado;
          return (
            <button
              key={d.dia}
              type="button"
              role="tab"
              aria-selected={activo}
              onClick={() => setSeleccionado(d.dia)}
              className={cn(
                "flex min-w-[5.5rem] flex-col items-center rounded-xl border px-3 py-2 text-sm transition-colors",
                activo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:bg-accent",
              )}
            >
              <span className="font-semibold">{NOMBRES_DIA[d.dia]}</span>
              <span className={cn("text-[11px]", activo ? "opacity-90" : "text-muted-foreground")}>
                {borradores[d.dia] !== undefined
                  ? "Sin guardar"
                  : d.manual.length > 0
                    ? "Manual"
                    : "Automático"}
              </span>
            </button>
          );
        })}
      </div>

      <section className="rounded-xl border bg-card p-4" aria-live="polite">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 font-semibold text-foreground">
              {NOMBRES_DIA[actual.dia]}
              {editando ? (
                <Badge variant="outline">Editando</Badge>
              ) : esManual ? (
                <Badge>Manual</Badge>
              ) : (
                <Badge variant="secondary">
                  <Sparkles aria-hidden /> Automático
                </Badge>
              )}
            </h2>
            <p className="text-sm text-muted-foreground">
              {editando
                ? "Agrega o quita productos y ajusta las cantidades. Se guarda solo para este día."
                : esManual
                  ? "Personalizado por ti. El cliente lo ve tal cual al elegir este día."
                  : textoOrigen(actual)}
            </p>
          </div>

          {!editando && (
            <div className="flex flex-wrap gap-2">
              {esManual && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={guardando}
                  onClick={() => guardar([], `${NOMBRES_DIA[actual.dia]} vuelve a ser automático.`)}
                >
                  <Wand2 /> Volver a automático
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={guardando}
                onClick={() => cambiarBorrador(esManual ? actual.manual : actual.automatica)}
              >
                {esManual ? "Editar" : "Personalizar este día"}
              </Button>
            </div>
          )}
        </div>

        {lineasVisibles.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            {editando ? "Agrega productos con el buscador de abajo." : "Sin productos sugeridos."}
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {lineasVisibles.map((linea) => {
              const producto = porId.get(linea.productoId);
              if (!producto) return null;
              return (
                <li key={linea.productoId} className="flex items-center gap-3 px-3 py-2">
                  <FotoProducto url={producto.imagenUrl} nombre={producto.nombre} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{producto.nombre}</p>
                    <p className="text-xs text-muted-foreground">
                      {producto.sku} · {producto.unidad}
                    </p>
                  </div>
                  {editando ? (
                    <>
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        aria-label={`Cantidad de ${producto.nombre}`}
                        value={linea.cantidad || ""}
                        onChange={(e) =>
                          // Vacío o 0 deja la fila (se está escribiendo); al guardar se descarta.
                          cambiarBorrador(
                            borrador.map((l) =>
                              l.productoId === linea.productoId
                                ? { ...l, cantidad: normalizarCantidad(Number(e.target.value)) }
                                : l,
                            ),
                          )
                        }
                        className="w-20 text-right"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Quitar ${producto.nombre}`}
                        onClick={() => cambiarBorrador(quitarLinea(borrador, linea.productoId))}
                      >
                        <Trash2 />
                      </Button>
                    </>
                  ) : (
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      {formatearCantidad(linea.cantidad)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {editando && (
          <div className="mt-4 space-y-4">
            <BuscadorProductos
              productos={productos}
              lineas={borrador}
              onAgregar={(id) => cambiarBorrador(agregarUno(borrador, id))}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" disabled={guardando} onClick={descartar}>
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={guardando || aGuardar.length === 0}
                onClick={() => guardar(aGuardar, `Pedido sugerido del ${NOMBRES_DIA[actual.dia].toLowerCase()} guardado.`)}
              >
                {guardando ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
