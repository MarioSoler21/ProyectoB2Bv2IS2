"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { precioParaCliente } from "@/lib/domain/condiciones-cliente";
import { coincideConsulta } from "@/lib/filtro-texto";
import { cn } from "@/lib/utils";

import { guardarClientesDeProducto } from "../actions";

export type ClienteProducto = { id: number; nombre: string; contacto: string; descuentoPct: number };
type Estado = { disponible: boolean; especial: string };
type Filtro = "todos" | "cambios" | "ocultos";

const moneda = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });

function numeroOpcional(texto: string): number | null {
  if (texto.trim() === "") return null;
  const n = Number(texto.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Un producto, todos los clientes: interruptor «lo ve» y precio especial opcional. */
export function EditorClientesProducto({
  productoId,
  nombreProducto,
  precioLista,
  clientes,
  inicial,
}: {
  productoId: number;
  nombreProducto: string;
  precioLista: number;
  clientes: ClienteProducto[];
  inicial: [number, { disponible: boolean; precioEspecial: number | null }][];
}) {
  const estadoInicial = useMemo(() => {
    const porCliente = new Map(inicial);
    return new Map<number, Estado>(
      clientes.map((c) => {
        const x = porCliente.get(c.id);
        return [c.id, { disponible: x?.disponible ?? true, especial: x?.precioEspecial == null ? "" : String(x.precioEspecial) }];
      }),
    );
  }, [inicial, clientes]);

  const [filas, setFilas] = useState(estadoInicial);
  const [consulta, setConsulta] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [guardando, iniciarGuardado] = useTransition();

  const estado = (id: number) => filas.get(id)!;
  const paga = (c: ClienteProducto) => {
    const e = estado(c.id);
    return precioParaCliente(productoId, precioLista, {
      descuentoPct: c.descuentoPct,
      porProducto: new Map([[productoId, { disponible: e.disponible, precioEspecial: numeroOpcional(e.especial) }]]),
    });
  };
  const conCambios = (id: number) => !estado(id).disponible || numeroOpcional(estado(id).especial) !== null;
  const loVen = clientes.filter((c) => estado(c.id).disponible).length;
  const especiales = clientes.filter((c) => estado(c.id).disponible && numeroOpcional(estado(c.id).especial) !== null).length;
  const modificados = clientes.filter((c) => {
    const a = estado(c.id);
    const b = estadoInicial.get(c.id)!;
    return a.disponible !== b.disponible || a.especial.trim() !== b.especial.trim();
  });

  const visibles = clientes.filter(
    (c) =>
      coincideConsulta([c.nombre, c.contacto], consulta) &&
      (filtro === "todos" || (filtro === "ocultos" ? !estado(c.id).disponible : conCambios(c.id))),
  );

  function cambiar(id: number, cambio: Partial<Estado>) {
    setFilas((actual) => new Map(actual).set(id, { ...actual.get(id)!, ...cambio }));
  }

  function todos(disponible: boolean) {
    setFilas((actual) => {
      const nuevo = new Map(actual);
      for (const c of visibles) nuevo.set(c.id, { ...nuevo.get(c.id)!, disponible });
      return nuevo;
    });
  }

  function guardar() {
    const invalido = modificados.find((c) => {
      const t = estado(c.id).especial;
      return t.trim() !== "" && numeroOpcional(t) === null;
    });
    if (invalido) {
      toast.error(`Revisa el precio de «${invalido.nombre}».`);
      return;
    }
    iniciarGuardado(async () => {
      // Solo se mandan los clientes que cambiaron.
      const r = await guardarClientesDeProducto({
        productoId,
        filas: modificados.map((c) => ({
          clienteId: c.id,
          disponible: estado(c.id).disponible,
          precioEspecial: estado(c.id).disponible ? numeroOpcional(estado(c.id).especial) : null,
        })),
      });
      if (r.ok) toast.success(`Listo: ${nombreProducto} quedó actualizado para tus clientes.`);
      else toast.error(r.error);
    });
  }

  if (clientes.length === 0) {
    return (
      <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
        No tienes clientes activos todavía.
      </p>
    );
  }

  return (
    <div className="space-y-4 pb-20">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Buscar cliente"
            placeholder="Buscar cliente…"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            className="pl-9"
          />
        </div>
        {(
          [
            ["todos", "Todos"],
            ["cambios", "Con precio especial u ocultos"],
            ["ocultos", "No lo ven"],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={filtro === valor}
            onClick={() => setFiltro(valor)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              filtro === valor ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
            )}
          >
            {texto}
          </button>
        ))}
        <div className="ml-auto flex gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={() => todos(true)}>
            Mostrar a todos
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => todos(false)}>
            Ocultar a todos
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        Lo ven <span className="font-semibold text-foreground tabular-nums">{loVen}</span> de {clientes.length} clientes ·{" "}
        <span className="font-semibold text-foreground tabular-nums">{especiales}</span> con precio especial
      </p>

      <ul className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {visibles.length === 0 && (
          <li className="py-8 text-center text-sm text-muted-foreground">No hay clientes con ese filtro.</li>
        )}
        {visibles.map((c) => {
          const e = estado(c.id);
          const monto = paga(c);
          return (
            <li
              key={c.id}
              className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 sm:flex-nowrap sm:px-4", !e.disponible && "bg-muted/40")}
            >
              <Switch
                checked={e.disponible}
                onCheckedChange={(v) => cambiar(c.id, { disponible: v })}
                aria-label={`${c.nombre} ve ${nombreProducto}`}
              />
              <div className={cn("min-w-0 flex-1", !e.disponible && "text-muted-foreground")}>
                <p className="truncate font-medium">{c.nombre}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {c.contacto}
                  {c.descuentoPct > 0 ? `${c.contacto ? " · " : ""}Descuento general ${c.descuentoPct} %` : ""}
                </p>
              </div>
              {e.disponible ? (
                <div className="flex w-full items-center justify-between gap-3 pl-12 sm:w-auto sm:justify-end sm:pl-0">
                  <Input
                    inputMode="decimal"
                    aria-label={`Precio de ${nombreProducto} para ${c.nombre}`}
                    placeholder={`Normal ${monto.toFixed(2)}`}
                    value={e.especial}
                    onChange={(ev) => cambiar(c.id, { especial: ev.target.value })}
                    className="h-10 w-36 text-right text-base tabular-nums sm:h-9 sm:text-sm"
                  />
                  <p className="w-28 text-right text-sm">
                    <span className="block text-xs text-muted-foreground">Paga</span>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        monto < precioLista && "text-success",
                        monto > precioLista && "text-amber-600 dark:text-amber-400",
                      )}
                    >
                      {moneda.format(monto)}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="w-full pl-12 text-xs text-muted-foreground sm:w-auto sm:pl-0">No lo ve en su catálogo</p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur md:bottom-4">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {modificados.length > 0
            ? `${modificados.length} ${modificados.length === 1 ? "cliente cambiado" : "clientes cambiados"} sin guardar.`
            : "Todo guardado."}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" disabled={modificados.length === 0 || guardando} onClick={() => setFilas(estadoInicial)}>
            Descartar
          </Button>
          <Button type="button" disabled={modificados.length === 0 || guardando} onClick={guardar}>
            {guardando && <Loader2 className="animate-spin" />}
            Guardar
          </Button>
        </div>
      </div>
    </div>
  );
}
