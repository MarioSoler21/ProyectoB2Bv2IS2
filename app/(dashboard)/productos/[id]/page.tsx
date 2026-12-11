import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { exigirPermiso } from "@/lib/auth/acceso";
import { puede } from "@/lib/auth/permisos";
import { money } from "@/lib/admin-labels";
import { getCartera } from "@/lib/data/catalogo";
import { condicionesDeProducto, descuentosClientes } from "@/lib/data/condiciones-cliente";
import { createAdminClient } from "@/lib/supabase/admin";
import { FotoProducto } from "@/components/producto/foto-producto";
import { EditorClientesProducto } from "./editor-clientes-producto";

export const metadata = { title: "Clientes y precios del producto" };

export default async function ClientesProductoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const productoId = Number(id);
  if (!Number.isInteger(productoId) || productoId <= 0) notFound();

  const sesion = await exigirPermiso("precios_por_cliente");
  const { data: producto, error } = await createAdminClient()
    .from("productos")
    .select("id, sku, nombre, precio, imagen_url, activo, unidad_medida")
    .eq("tenant_id", sesion.id)
    .eq("id", productoId)
    .maybeSingle();
  if (error) throw error;
  if (!producto) notFound();

  const [cartera, condiciones, descuentos] = await Promise.all([
    getCartera(sesion),
    condicionesDeProducto(sesion.id, productoId),
    descuentosClientes(sesion.id),
  ]);
  const esAdmin = puede(sesion.rol, "administrar");
  const precio = Number(producto.precio);

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <Link
        href={esAdmin ? "/admin/productos" : "/productos"}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Productos
      </Link>

      <div className="mb-5 flex items-center gap-4">
        <FotoProducto url={producto.imagen_url} nombre={producto.nombre} className="size-16 shrink-0 rounded-xl sm:size-20" />
        <div className="min-w-0">
          <h1 className="font-heading text-xl font-semibold text-foreground">{producto.nombre}</h1>
          <p className="text-sm text-muted-foreground">
            <span className="font-mono">{producto.sku}</span> · Precio de lista{" "}
            <span className="font-medium text-foreground tabular-nums">{money.format(precio)}</span> /{" "}
            {producto.unidad_medida}
          </p>
          {!producto.activo && (
            <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              Este producto está inactivo: ningún cliente lo ve hasta que lo actives.
            </p>
          )}
        </div>
      </div>

      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Elige qué clientes ven este producto y, si quieres, un precio solo para ese cliente. Sin precio
        especial paga el de lista (con su descuento general, si tiene).
        {esAdmin ? "" : " Ves solo los clientes de tu cartera."}
      </p>

      <EditorClientesProducto
        productoId={productoId}
        nombreProducto={producto.nombre}
        precioLista={precio}
        clientes={cartera.map((c) => ({
          id: Number(c.id),
          nombre: c.nombre_negocio,
          contacto: c.nombre_contacto ?? "",
          descuentoPct: descuentos.get(Number(c.id)) ?? 0,
        }))}
        inicial={[...condiciones]}
      />
    </main>
  );
}
