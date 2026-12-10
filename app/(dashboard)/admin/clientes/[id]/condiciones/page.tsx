import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { exigirPermiso } from "@/lib/auth/acceso";
import { getCatalogoPedido } from "@/lib/data/catalogo-pedido";
import { condicionesCliente } from "@/lib/data/condiciones-cliente";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTabs } from "../../../_components/admin-tabs";
import { EditorCondiciones } from "./editor-condiciones";

export const metadata = { title: "Precios y productos del cliente" };

export default async function CondicionesClientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const clienteId = Number(id);
  if (!Number.isInteger(clienteId) || clienteId <= 0) notFound();

  const sesion = await exigirPermiso("administrar");
  const { data: cliente, error } = await createAdminClient()
    .from("clientes")
    .select("id, nombre_negocio")
    .eq("id", clienteId)
    .eq("tenant_id", sesion.id)
    .maybeSingle();
  if (error) throw error;
  if (!cliente) notFound();

  const [productos, condiciones] = await Promise.all([
    getCatalogoPedido(sesion.id),
    condicionesCliente(sesion.id, clienteId),
  ]);

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <AdminTabs />
      <Link
        href="/admin/clientes"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Clientes
      </Link>
      <div className="mb-4">
        <h1 className="font-heading text-xl font-semibold text-foreground">
          Precios y productos · {cliente.nombre_negocio}
        </h1>
        <p className="text-sm text-muted-foreground">
          Lo que este cliente ve en su portal y lo que paga. El vendedor y despacho usan lo mismo.
        </p>
      </div>

      <EditorCondiciones
        clienteId={clienteId}
        productos={productos.map((p) => ({
          id: p.id,
          nombre: p.nombre,
          sku: p.sku,
          categoria: p.categoria,
          precio: p.precio,
        }))}
        inicial={{ descuentoPct: condiciones.descuentoPct, porProducto: [...condiciones.porProducto] }}
      />
    </main>
  );
}
