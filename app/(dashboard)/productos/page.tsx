import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { exigirPermiso } from "@/lib/auth/acceso";
import { listCategorias, listProductos } from "@/lib/data/admin";
import { money } from "@/lib/admin-labels";
import { coincideConsulta } from "@/lib/filtro-texto";
import { BuscadorUrl } from "@/components/buscador-url";
import { FotoProducto } from "@/components/producto/foto-producto";

export const metadata = { title: "Productos" };

/**
 * Catálogo para el vendedor (el admin llega aquí desde Admin → Productos):
 * cada producto abre «Clientes y precios».
 */
export default async function ProductosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const sesion = await exigirPermiso("precios_por_cliente");
  const [todos, categorias] = await Promise.all([listProductos(sesion.id), listCategorias(sesion.id)]);
  const catNombre = new Map(categorias.map((c) => [c.id, c.nombre]));
  const activos = todos.filter((p) => p.activo);
  const productos = activos.filter((p) =>
    coincideConsulta([p.sku, p.nombre, p.categoria_id ? catNombre.get(p.categoria_id) : "sin categoría"], q),
  );

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="mb-4">
        <h1 className="font-heading text-xl font-semibold text-foreground">Productos</h1>
        <p className="text-sm text-muted-foreground">
          Toca un producto para elegir qué clientes lo ven y a qué precio.
        </p>
      </div>
      <BuscadorUrl etiqueta="Buscar producto" placeholder="Buscar por nombre, código o categoría…" className="mb-4" />
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {productos.length === 0 && (
          <li className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground sm:col-span-2 xl:col-span-3">
            {q ? `Ningún producto coincide con «${q}».` : "Todavía no hay productos activos."}
          </li>
        )}
        {productos.map((p) => {
          const categoria = p.categoria_id ? catNombre.get(p.categoria_id) : undefined;
          return (
            <li key={p.id}>
              <Link
                href={`/productos/${p.id}`}
                className="flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10 transition-colors hover:bg-accent"
              >
                <FotoProducto url={p.imagen_url} nombre={p.nombre} categoria={categoria} className="size-14 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">{p.nombre}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    {p.sku}
                    {categoria ? ` · ${categoria}` : ""}
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold tabular-nums">{money.format(p.precio)}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
