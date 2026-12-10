import { exigirPermiso } from "@/lib/auth/acceso";
import { listProductos, listCategorias } from "@/lib/data/admin";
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
import { FotoProducto } from "@/components/producto/foto-producto";
import { AdminTabs } from "../_components/admin-tabs";
import { ActivoToggle } from "../_components/activo-toggle";
import { ProductoDialog } from "./producto-dialog";
import { setActivoProducto } from "./actions";
import { MovimientoStockDialog } from "./movimiento-stock-dialog";

export default async function ProductosAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const tenant = await exigirPermiso("administrar");
  const [todos, categorias] = await Promise.all([
    listProductos(tenant.id),
    listCategorias(tenant.id),
  ]);

  const catNombre = new Map(categorias.map((c) => [c.id, c.nombre]));
  const productos = todos.filter((p) =>
    coincideConsulta(
      [p.sku, p.nombre, p.categoria_id ? catNombre.get(p.categoria_id) : "sin categoría"],
      q,
    ),
  );

  return (
    <main className="p-6 lg:p-8">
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

      <BuscadorUrl
        etiqueta="Buscar producto"
        placeholder="Buscar por nombre, código o categoría…"
        className="mb-4"
      />

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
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
              <TableHead className="text-right">Stock</TableHead>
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
                  <FotoProducto
                    url={p.imagen_url}
                    nombre={p.nombre}
                    categoria={p.categoria_id ? catNombre.get(p.categoria_id) : null}
                    className="size-10" />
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
                <TableCell>
                  <ActivoToggle
                    id={p.id}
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
        El stock baja solo al despachar un pedido (y vuelve si se deshace el despacho). Las entradas de
        mercadería y los ajustes por conteo se registran con el botón junto al stock.
      </p>
    </main>
  );
}
