"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { precioParaCliente, type CondicionesCliente } from "@/lib/domain/condiciones-cliente";
import { coincideConsulta } from "@/lib/filtro-texto";
import { cn } from "@/lib/utils";

import { guardarCondicionesCliente } from "./actions";

export type ProductoCondicion = {
  id: number;
  nombre: string;
  sku: string;
  categoria: string;
  precio: number;
};

type Estado = { disponible: boolean; especial: string };
type Filtro = "todos" | "cambios" | "ocultos";

const moneda = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });

function numeroOpcional(texto: string): number | null {
  if (texto.trim() === "") return null;
  const n = Number(texto.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Qué productos ve este cliente y a qué precio: un descuento general y, por
 * producto, un interruptor de "disponible" y un precio especial opcional.
 */
export function EditorCondiciones({
  clienteId,
  productos,
  inicial,
}: {
  clienteId: number;
  productos: ProductoCondicion[];
  inicial: { descuentoPct: number; porProducto: [number, { disponible: boolean; precioEspecial: number | null }][] };
}) {
  const estadoInicial = useMemo(() => {
    const porProducto = new Map(inicial.porProducto);
    return {
      descuento: inicial.descuentoPct > 0 ? String(inicial.descuentoPct) : "",
      filas: new Map<number, Estado>(
        productos.map((p) => {
          const c = porProducto.get(p.id);
          return [
            p.id,
            { disponible: c?.disponible ?? true, especial: c?.precioEspecial == null ? "" : String(c.precioEspecial) },
          ];
        }),
      ),
    };
  }, [inicial, productos]);

  const [descuento, setDescuento] = useState(estadoInicial.descuento);
  const [filas, setFilas] = useState(estadoInicial.filas);
  const [consulta, setConsulta] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [guardando, iniciarGuardado] = useTransition();

  const descuentoPct = Math.min(Math.max(numeroOpcional(descuento) ?? 0, 0), 100);
  const condiciones: CondicionesCliente = {
    descuentoPct,
    porProducto: new Map(
      [...filas].map(([id, e]) => [id, { disponible: e.disponible, precioEspecial: numeroOpcional(e.especial) }]),
    ),
  };

  const conCambios = (id: number) => {
    const e = filas.get(id)!;
    return !e.disponible || numeroOpcional(e.especial) !== null;
  };
  const ocultos = productos.filter((p) => !filas.get(p.id)!.disponible).length;
  const especiales = productos.filter((p) => numeroOpcional(filas.get(p.id)!.especial) !== null).length;

  const sinGuardar =
    descuento !== estadoInicial.descuento ||
    productos.some((p) => {
      const a = filas.get(p.id)!;
      const b = estadoInicial.filas.get(p.id)!;
      return a.disponible !== b.disponible || a.especial.trim() !== b.especial.trim();
    });

  const visibles = productos.filter(
    (p) =>
      coincideConsulta([p.nombre, p.sku, p.categoria], consulta) &&
      (filtro === "todos" ||
        (filtro === "ocultos" ? !filas.get(p.id)!.disponible : conCambios(p.id))),
  );

  function cambiar(id: number, cambio: Partial<Estado>) {
    setFilas((actual) => new Map(actual).set(id, { ...actual.get(id)!, ...cambio }));
  }

  function guardar() {
    const invalido = productos.find((p) => {
      const texto = filas.get(p.id)!.especial;
      return texto.trim() !== "" && numeroOpcional(texto) === null;
    });
    if (invalido) {
      toast.error(`Revisa el precio especial de «${invalido.nombre}».`);
      return;
    }
    if (descuento.trim() !== "" && numeroOpcional(descuento) === null) {
      toast.error("El descuento tiene que ser un número entre 0 y 100.");
      return;
    }
    iniciarGuardado(async () => {
      const resultado = await guardarCondicionesCliente({
        clienteId,
        descuentoPct,
        filas: productos.map((p) => ({
          productoId: p.id,
          disponible: filas.get(p.id)!.disponible,
          precioEspecial: numeroOpcional(filas.get(p.id)!.especial),
        })),
      });
      if (resultado.ok) toast.success("Condiciones guardadas. El cliente ya las ve en su portal.");
      else toast.error(resultado.error);
    });
  }

  return (
    <div className="space-y-4 pb-20">
      <section className="flex flex-wrap items-end gap-4 rounded-xl border bg-card p-4">
        <div className="space-y-1.5">
          <label htmlFor="descuento" className="text-sm font-medium">
            Descuento general
          </label>
          <div className="relative w-32">
            <Input
              id="descuento"
              inputMode="decimal"
              placeholder="0"
              value={descuento}
              onChange={(e) => setDescuento(e.target.value)}
              className="pr-8 text-right tabular-nums"
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
              %
            </span>
          </div>
        </div>
        <p className="order-last basis-full text-sm text-muted-foreground sm:order-none sm:max-w-md sm:flex-1 sm:basis-auto">
          Se aplica a todo el catálogo de este cliente. Un precio especial en un producto gana sobre el
          descuento.
        </p>
        <dl className="flex gap-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Ocultos</dt>
            <dd className="font-semibold tabular-nums">{ocultos}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Precio especial</dt>
            <dd className="font-semibold tabular-nums">{especiales}</dd>
          </div>
        </dl>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Buscar producto"
            placeholder="Buscar producto…"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            className="pl-9"
          />
        </div>
        {(
          [
            ["todos", "Todos"],
            ["cambios", "Con cambios"],
            ["ocultos", "Ocultos"],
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
      </div>

      {/* Celular: una tarjeta por producto. */}
      <ul className="space-y-2 md:hidden">
        {visibles.length === 0 && (
          <li className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
            No hay productos con ese filtro.
          </li>
        )}
        {visibles.map((p) => {
          const e = filas.get(p.id)!;
          const paga = precioParaCliente(p.id, p.precio, condiciones);
          return (
            <li
              key={p.id}
              className={cn("space-y-2 rounded-xl bg-card p-3 ring-1 ring-foreground/10", !e.disponible && "bg-muted/40")}
            >
              <div className="flex items-start justify-between gap-3">
                <div className={cn("min-w-0", !e.disponible && "text-muted-foreground")}>
                  <p className={cn("font-medium", !e.disponible && "line-through")}>{p.nombre}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.sku} · {p.categoria} · Lista {moneda.format(p.precio)}
                  </p>
                </div>
                <Switch
                  checked={e.disponible}
                  onCheckedChange={(v) => cambiar(p.id, { disponible: v })}
                  aria-label={`${p.nombre} disponible para este cliente`}
                />
              </div>
              {e.disponible ? (
                <div className="flex items-center justify-between gap-3">
                  <Input
                    inputMode="decimal"
                    aria-label={`Precio especial de ${p.nombre}`}
                    placeholder={descuentoPct > 0 ? `Especial (${paga.toFixed(2)})` : "Precio especial"}
                    value={e.especial}
                    onChange={(ev) => cambiar(p.id, { especial: ev.target.value })}
                    className="h-10 w-40 text-base tabular-nums"
                  />
                  <p className="text-right text-sm">
                    <span className="block text-xs text-muted-foreground">Paga</span>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        paga < p.precio && "text-success",
                        paga > p.precio && "text-amber-600 dark:text-amber-400",
                      )}
                    >
                      {moneda.format(paga)}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Este cliente no lo ve.</p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl ring-1 ring-foreground/10 md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="w-24 px-3 py-2 text-left font-medium">
                Disponible
              </th>
              <th scope="col" className="px-3 py-2 text-left font-medium">
                Producto
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Lista
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Precio especial
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Paga
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibles.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted-foreground">
                  No hay productos con ese filtro.
                </td>
              </tr>
            )}
            {visibles.map((p) => {
              const e = filas.get(p.id)!;
              const paga = precioParaCliente(p.id, p.precio, condiciones);
              return (
                <tr key={p.id} className={cn(!e.disponible && "bg-muted/40")}>
                  <td className="px-3 py-2">
                    <Switch
                      checked={e.disponible}
                      onCheckedChange={(v) => cambiar(p.id, { disponible: v })}
                      aria-label={`${p.nombre} disponible para este cliente`}
                    />
                  </td>
                  <td className={cn("px-3 py-2", !e.disponible && "text-muted-foreground line-through")}>
                    <p className="font-medium">{p.nombre}</p>
                    <p className="text-xs text-muted-foreground no-underline">
                      {p.sku} · {p.categoria}
                    </p>
                  </td>
                  <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                    {moneda.format(p.precio)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Input
                      inputMode="decimal"
                      aria-label={`Precio especial de ${p.nombre}`}
                      placeholder={descuentoPct > 0 ? paga.toFixed(2) : "—"}
                      value={e.especial}
                      disabled={!e.disponible}
                      onChange={(ev) => cambiar(p.id, { especial: ev.target.value })}
                      className="ml-auto w-28 text-right tabular-nums"
                    />
                  </td>
                  <td
                    className={cn(
                      "px-3 py-2 text-right font-semibold tabular-nums",
                      e.disponible && paga < p.precio && "text-success",
                      e.disponible && paga > p.precio && "text-amber-600 dark:text-amber-400",
                    )}
                  >
                    {e.disponible ? moneda.format(paga) : "No lo ve"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 z-10 flex items-center justify-between gap-3 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {sinGuardar ? "Tienes cambios sin guardar." : "Todo guardado."}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={!sinGuardar || guardando}
            onClick={() => {
              setDescuento(estadoInicial.descuento);
              setFilas(estadoInicial.filas);
            }}
          >
            Descartar
          </Button>
          <Button type="button" disabled={!sinGuardar || guardando} onClick={guardar}>
            {guardando && <Loader2 className="animate-spin" />}
            Guardar
          </Button>
        </div>
      </div>
    </div>
  );
}
