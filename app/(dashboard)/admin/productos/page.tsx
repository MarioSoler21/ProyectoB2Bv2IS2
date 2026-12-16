import { exigirPermiso } from "@/lib/auth/acceso";
import Link from "next/link";
import { Users } from "lucide-react";

import { listProductos, listCategorias } from "@/lib/data/admin";
import { tasasIsv } from "@/lib/data/facturacion";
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

export default async function ProductosAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const tenant = await exigirPermiso("administrar");
  const [todos, categorias, tasas] = await Promise.all([
    listProductos(tenant.id),
    listCategorias(tenant.id),
    tasasIsv(Number(tenant.id)),
  ]);
  // undefined = falta la migración de facturación: el formulario no muestra el ISV.
  const tasaDe = (id?: number) => (tasas ? (id ? (tasas.get(id) ?? 15) : 15) : undefined);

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
        <ProductoDialog categorias={categorias} tasaIsv={tasaDe()} />
      </div>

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
                  <EnlaceClientes id={p.id} nombre={p.nombre} />
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <ProductoDialog producto={p} categorias={categorias} tasaIsv={tasaDe(p.id)} />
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
              <TableHead>Clientes y precios</TableHead>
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
                <TableCell>
                  <EnlaceClientes id={p.id} nombre={p.nombre} />
                </TableCell>
                <TableCell>
                  <ActivoToggle
                    id={p.id}
                    nombre={p.nombre}
                    activo={p.activo}
                    action={setActivoProducto}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <ProductoDialog producto={p} categorias={categorias} tasaIsv={tasaDe(p.id)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Un producto activo se puede pedir. Con «Clientes» eliges qué clientes lo ven y a qué precio;
        también lo pueden hacer los vendedores con sus clientes.
      </p>
    </main>
  );
}

function EnlaceClientes({ id, nombre }: { id: number; nombre: string }) {
  return (
    <Link
      href={`/productos/${id}`}
      aria-label={`Clientes y precios de ${nombre}`}
      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
    >
      <Users className="size-3.5" aria-hidden />
      Clientes
    </Link>
  );
}
