"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, Search, X } from "lucide-react";

import { FotoProducto } from "@/components/producto/foto-producto";
import { InsigniaAgotado } from "@/components/producto/insignia-agotado";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { agruparPorCategoria, cantidadDe } from "@/lib/portal/borrador";
import { buscarProductos } from "@/lib/portal/busqueda";
import { contar, formatearCantidad, formatearMoneda } from "@/lib/portal/formato";
import type { LineaPedido, ProductoPortal } from "@/lib/portal/types";
import { cn } from "@/lib/utils";

/** Tarjetas por tanda: un catálogo de miles de productos no se dibuja entero de una vez. */
const POR_TANDA = 24;
const TODAS = "";

type Props = {
  productos: ProductoPortal[];
  lineas: LineaPedido[];
  onAgregar: (productoId: number) => void;
  onCambiarCantidad: (productoId: number, cantidad: number) => void;
};

/**
 * El catálogo a la vista, en tarjetas con foto: no hace falta saber qué
 * buscar para pedir. La cuadrícula pone tantas columnas como quepan (2 en un
 * celular, 4 en una computadora) y cada foto se muestra entera, sea alta o
 * ancha. Al escribir, filtra con búsqueda tolerante a errores de tipeo.
 */
export function CatalogoProductos({ productos, lineas, onAgregar, onCambiarCantidad }: Props) {
  const [consulta, setConsulta] = useState("");
  const [categoria, setCategoria] = useState(TODAS);
  const [mostrados, setMostrados] = useState(POR_TANDA);

  const categorias = useMemo(() => {
    const conteo = new Map<string, number>();
    for (const p of productos) conteo.set(p.categoria, (conteo.get(p.categoria) ?? 0) + 1);
    return [...conteo].sort(([a], [b]) => a.localeCompare(b, "es"));
  }, [productos]);

  const hayConsulta = consulta.trim() !== "";
  const resultados = useMemo(() => {
    const base = hayConsulta
      ? buscarProductos(productos, consulta)
      : [...productos].sort(
          (a, b) => a.categoria.localeCompare(b.categoria, "es") || a.nombre.localeCompare(b.nombre, "es"),
        );
    const filtrados = categoria === TODAS ? base : base.filter((p) => p.categoria === categoria);
    // Agotados al final (sort estable). Solo depende del catálogo y los filtros,
    // no del carrito: el foco nunca salta al agregar.
    return filtrados.sort((a, b) => Number(a.estado === "agotado") - Number(b.estado === "agotado"));
  }, [productos, consulta, hayConsulta, categoria]);

  const visibles = resultados.slice(0, mostrados);
  const faltan = resultados.length - visibles.length;
  // Sin búsqueda, por secciones de categoría; buscando, del mejor resultado al peor.
  const grupos = hayConsulta
    ? [{ categoria: null, items: visibles }]
    : agruparPorCategoria(visibles, (p) => p.categoria);

  function cambiarConsulta(valor: string) {
    setConsulta(valor);
    setMostrados(POR_TANDA);
  }

  function elegirCategoria(nueva: string) {
    setCategoria(nueva);
    setMostrados(POR_TANDA);
  }

  return (
    <section aria-labelledby="titulo-catalogo" className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 id="titulo-catalogo" className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Catálogo
        </h2>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {hayConsulta || categoria !== TODAS
            ? contar(resultados.length, "resultado")
            : contar(productos.length, "producto")}
        </span>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          enterKeyHint="search"
          aria-label="Buscar productos por nombre, código o categoría"
          placeholder="Buscar por nombre o código…"
          value={consulta}
          onChange={(e) => cambiarConsulta(e.target.value)}
          className="h-11 rounded-xl pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {hayConsulta && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-2 -translate-y-1/2"
            aria-label="Limpiar búsqueda"
            onClick={() => cambiarConsulta("")}
          >
            <X />
          </Button>
        )}
      </div>

      {categorias.length > 1 && (
        <div
          role="group"
          aria-label="Filtrar por categoría"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <Chip activo={categoria === TODAS} onClick={() => elegirCategoria(TODAS)}>
            Todas
          </Chip>
          {categorias.map(([nombre, n]) => (
            <Chip key={nombre} activo={categoria === nombre} onClick={() => elegirCategoria(nombre)}>
              {nombre} <span className="opacity-60">{n}</span>
            </Chip>
          ))}
        </div>
      )}

      {resultados.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {hayConsulta
            ? `No hay productos que coincidan con «${consulta.trim()}».`
            : "No hay productos en esta categoría."}
        </p>
      ) : (
        grupos.map(({ categoria: titulo, items }) => (
          <div key={titulo ?? "resultados"} className="space-y-2">
            {titulo && categoria === TODAS && (
              <h3 className="pt-1 text-sm font-semibold text-foreground">{titulo}</h3>
            )}
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2.5 sm:gap-3">
              {items.map((producto) => (
                <TarjetaProducto
                  key={producto.id}
                  producto={producto}
                  cantidad={cantidadDe(lineas, producto.id)}
                  onAgregar={() => onAgregar(producto.id)}
                  onCambiar={(n) => onCambiarCantidad(producto.id, n)}
                />
              ))}
            </ul>
          </div>
        ))
      )}

      {faltan > 0 && (
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full rounded-xl"
          onClick={() => setMostrados((n) => n + POR_TANDA * 2)}
        >
          Ver {Math.min(faltan, POR_TANDA * 2)} más
          <span className="text-muted-foreground">de {faltan.toLocaleString("es-HN")}</span>
        </Button>
      )}
    </section>
  );
}

function Chip({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        activo ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function TarjetaProducto({
  producto,
  cantidad,
  onAgregar,
  onCambiar,
}: {
  producto: ProductoPortal;
  cantidad: number;
  onAgregar: () => void;
  onCambiar: (cantidad: number) => void;
}) {
  // Bajo pedido (por cantidades, en 0) se puede pedir y despacho lo confirma
  // (decisión 2026-12-01). Agotado (marcado por el admin) no.
  const agotado = producto.estado === "agotado";
  const sinStock = producto.estado === "bajo_pedido";
  const enPedido = cantidad > 0;

  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border bg-card transition-colors",
        enPedido && "border-success/50 ring-1 ring-success/30",
      )}
    >
      {agotado ? (
        // Agotado: la foto no es un botón (no deja un tabstop que no hace nada).
        <div className="relative block aspect-square w-full bg-white p-2 dark:bg-muted/40">
          <FotoProducto
            url={producto.imagenUrl}
            nombre={producto.nombre}
            categoria={producto.categoria}
            className="size-full bg-transparent opacity-60"
          />
          <InsigniaAgotado solida className="absolute top-2 left-2" />
          {enPedido && (
            <span className="absolute top-2 right-2 flex min-w-7 items-center justify-center rounded-full bg-success px-1.5 py-0.5 text-xs font-bold text-white tabular-nums shadow-sm">
              {formatearCantidad(cantidad)}
            </span>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onAgregar}
          aria-label={`Agregar ${producto.nombre}${sinStock ? ", bajo pedido" : ""}${enPedido ? `, ya tienes ${formatearCantidad(cantidad)}` : ""}`}
          className="relative block aspect-square w-full bg-white p-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset dark:bg-muted/40"
        >
          <FotoProducto url={producto.imagenUrl} nombre={producto.nombre} categoria={producto.categoria} className="size-full bg-transparent" />
          {sinStock && (
            <span className="absolute top-2 left-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 uppercase backdrop-blur-sm dark:text-amber-400">
              Bajo pedido
            </span>
          )}
          {enPedido && (
            <span className="absolute top-2 right-2 flex min-w-7 items-center justify-center rounded-full bg-success px-1.5 py-0.5 text-xs font-bold text-white tabular-nums shadow-sm">
              {formatearCantidad(cantidad)}
            </span>
          )}
        </button>
      )}

      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <p className="line-clamp-2 text-sm leading-snug font-semibold">{producto.nombre}</p>
        <p className="truncate text-xs text-muted-foreground">
          <span className="font-mono">{producto.sku}</span>
          {" · "}
          <span className="uppercase">{producto.unidad}</span>
        </p>
        <div className="mt-auto flex items-center justify-between gap-1.5 pt-1.5">
          <span className="text-sm font-bold tabular-nums">{formatearMoneda(producto.precio)}</span>
          {enPedido ? (
            <div className="flex items-center gap-0.5">
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="size-8 rounded-full"
                aria-label={cantidad <= 1 ? `Quitar ${producto.nombre} del pedido` : `Quitar uno de ${producto.nombre}`}
                onClick={() => onCambiar(cantidad - 1)}
              >
                <Minus />
              </Button>
              {agotado ? (
                <BotonAgotado nombre={producto.nombre} />
              ) : (
                <Button
                  type="button"
                  size="icon"
                  className="size-8 rounded-full"
                  aria-label={`Agregar uno de ${producto.nombre}`}
                  onClick={onAgregar}
                >
                  <Plus />
                </Button>
              )}
            </div>
          ) : agotado ? (
            <BotonAgotado nombre={producto.nombre} />
          ) : (
            <Button
              type="button"
              size="icon"
              className="size-8 rounded-full"
              aria-label={`Agregar ${producto.nombre}`}
              onClick={onAgregar}
            >
              <Plus />
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * "+" de un agotado: aria-disabled (no disabled) para que con teclado se
 * encuentre y se escuche por qué no se puede pedir.
 */
function BotonAgotado({ nombre }: { nombre: string }) {
  return (
    <Button
      type="button"
      size="icon"
      aria-disabled="true"
      className="size-8 cursor-not-allowed rounded-full opacity-50"
      aria-label={`${nombre}: agotado, no se puede pedir`}
      onClick={(e) => e.preventDefault()}
    >
      <Plus />
    </Button>
  );
}
