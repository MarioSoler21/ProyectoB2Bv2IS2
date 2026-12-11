import { exigirPermiso } from "@/lib/auth/acceso";
import Link from "next/link";

import { listProductos, listCategorias } from "@/lib/data/admin";
import { getModoExistencias } from "@/lib/data/existencias";
import { money } from "@/lib/admin-labels";
import { coincideConsulta } from "@/lib/filtro-texto";
import { BuscadorUrl } from "@/components/buscador-url";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminTabs } from "../_components/admin-tabs";
import { ActivoToggle } from "../_components/activo-toggle";
import { FotoRapida } from "./foto-rapida";
import { ProductoDialog } from "./producto-dialog";
import { setActivoProducto } from "./actions";
import { MovimientoStockDialog } from "./movimiento-stock-dialog";
import { DisponibleToggle, ID_FILTRO_AGOTADOS } from "./disponible-toggle";

export default async function ProductosAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string }>;
}) {
  const { q, estado } = await searchParams;
  const tenant = await exigirPermiso("administrar");
  const [listaCompleta, categorias, modo] = await Promise.all([
    listProductos(tenant.id),
    listCategorias(tenant.id),
    getModoExistencias(tenant.id),
  ]);
  const manual = modo.efectivo === "manual";
  // ?estado=agotado viene del enlace del dashboard.
  const soloAgotados = manual && estado === "agotado";
  const todos = soloAgotados ? listaCompleta.filter((p) => p.activo && !p.disponible) : listaCompleta;

  const catNombre = new Map(categorias.map((c) => [c.id, c.nombre]));
  const productos = todos.filter((p) =>
    coincideConsulta(
      [p.sku, p.nombre, p.categoria_id ? catNombre.get(p.categoria_id) : "sin categoría"],
      q,
    ),
  );

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <AdminTabs />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold text-foreground">
            Productos
          </h1>
          <p className="text-sm text-muted-foreground">
            {q ? `${productos.length} de ${todos.length}` : todos.length} en {tenant.nombreEmpresa}
          </p>
        </div>
        <ProductoDialog categorias={categorias} />
      </div>

      {soloAgotados && (
        <p id={ID_FILTRO_AGOTADOS} tabIndex={-1} className="mb-3 text-sm text-muted-foreground outline-none">
          Mostrando solo los agotados.{" "}
          <Link href="/admin/productos" className="font-medium text-primary underline underline-offset-2">
            Ver todos los productos
          </Link>
        </p>
      )}

      <BuscadorUrl
        etiqueta="Buscar producto"
        placeholder="Buscar por nombre, código o categoría…"
        className="mb-4"
      />

      {/* Celular: tarjetas. Tocar la foto abre la cámara y la guarda en el producto. */}
      <ul className="space-y-2 md:hidden">
        {productos.length === 0 && (
          <li className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
            {q ? `Ningún producto coincide con «${q}».` : "Sin productos todavía."}
          </li>
        )}
        {productos.map((p) => {
          const bajo = p.stock_actual <= p.stock_minimo;
          return (
            <li
              key={p.id}
              className={`flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10 ${p.activo ? "" : "opacity-55"}`}
            >
              <FotoRapida
                id={p.id}
                url={p.imagen_url}
                nombre={p.nombre}
                categoria={p.categoria_id ? catNombre.get(p.categoria_id) : null}
                className="size-16"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">{p.nombre}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {p.sku}
                  {p.categoria_id && catNombre.get(p.categoria_id) ? ` · ${catNombre.get(p.categoria_id)}` : ""}
                </p>
                <div className="mt-1 flex items-center gap-3 text-sm">
                  <span className="font-semibold tabular-nums">{money.format(p.precio)}</span>
                  {manual ? (
                    <DisponibleToggle id={p.id} nombre={p.nombre} disponible={p.disponible} />
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-muted-foreground tabular-nums">
                      <span className={bajo ? "font-medium text-destructive" : undefined}>
                        {p.stock_actual}
                      </span>
                      <span className="text-xs">en stock</span>
                      <MovimientoStockDialog producto={p} />
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <ProductoDialog producto={p} categorias={categorias} />
                <ActivoToggle id={p.id} nombre={p.nombre} activo={p.activo} action={setActivoProducto} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl ring-1 ring-foreground/10 md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-14">
                <span className="sr-only">Foto</span>
              </TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead className="text-right">Precio</TableHead>
              <TableHead className={manual ? undefined : "text-right"}>{manual ? "Disponible" : "Stock"}</TableHead>
              <TableHead className="w-20">Activo</TableHead>
              <TableHead className="w-16 text-right">Editar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {productos.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {q ? `Ningún producto coincide con «${q}».` : "Sin productos todavía."}
                </TableCell>
              </TableRow>
            )}
            {productos.map((p) => (
              <TableRow key={p.id} className={p.activo ? "" : "opacity-55"}>
                <TableCell className="py-1.5">
                  <FotoRapida
                    id={p.id}
                    url={p.imagen_url}
                    nombre={p.nombre}
                    categoria={p.categoria_id ? catNombre.get(p.categoria_id) : null}
                  />
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {p.sku}
                </TableCell>
                <TableCell className="font-medium text-foreground">
                  {p.nombre}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.categoria_id ? (catNombre.get(p.categoria_id) ?? "—") : "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {money.format(p.precio)}
                </TableCell>
                {manual ? (
                  <TableCell>
                    <DisponibleToggle id={p.id} nombre={p.nombre} disponible={p.disponible} />
                  </TableCell>
                ) : (
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span className={p.stock_actual <= p.stock_minimo ? "font-medium text-destructive" : undefined}>
                      {p.stock_actual}
                    </span>
                    {p.stock_actual <= p.stock_minimo && (
                      <span className="sr-only">(debajo del mínimo)</span>
                    )}
                    <MovimientoStockDialog producto={p} />
                  </span>
                </TableCell>
                )}
                <TableCell>
                  <ActivoToggle
                    id={p.id}
                    nombre={p.nombre}
                    activo={p.activo}
                    action={setActivoProducto}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <ProductoDialog producto={p} categorias={categorias} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {manual
          ? "Control manual: lo marcado como agotado se sigue viendo en el catálogo, pero el cliente y el vendedor no lo pueden pedir. Se cambia en Configuración → Control de existencias."
          : "El stock baja solo al despachar un pedido (y vuelve si se deshace el despacho). Las entradas de mercadería y los ajustes por conteo se registran con el botón junto al stock."}
      </p>
    </main>
  );
}
