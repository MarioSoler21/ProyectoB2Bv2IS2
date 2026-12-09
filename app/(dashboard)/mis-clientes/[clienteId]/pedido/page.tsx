import { notFound } from "next/navigation";

import { exigirPermiso } from "@/lib/auth/acceso";
import { getClienteDeCartera, getProductos } from "@/lib/data/catalogo";
import { FormularioPedido } from "./formulario-pedido";

export default async function NuevoPedidoPage({
  params,
}: {
  params: Promise<{ clienteId: string }>;
}) {
  const { clienteId } = await params;
  const tenant = await exigirPermiso("tomar_pedidos");
  const [cliente, productos] = await Promise.all([
    getClienteDeCartera(tenant, Number(clienteId)),
    getProductos(tenant.id),
  ]);
  if (!cliente) return notFound();

  return (
    <main className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold text-foreground">
          Nuevo pedido
        </h1>
        <p className="text-sm text-muted-foreground">
          Para{" "}
          <span className="font-medium text-foreground">
            {cliente.nombre_negocio}
          </span>{" "}
          · {tenant.nombreEmpresa}
        </p>
      </div>

      <FormularioPedido
        clienteId={cliente.id}
        productos={productos.map((p) => ({ ...p, precio: Number(p.precio), stock_actual: Number(p.stock_actual) }))}
      />
    </main>
  );
}
