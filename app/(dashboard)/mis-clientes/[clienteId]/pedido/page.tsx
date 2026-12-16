import { notFound } from "next/navigation";

import { exigirPermiso } from "@/lib/auth/acceso";
import { getClienteDeCartera, getProductos } from "@/lib/data/catalogo";
import { condicionesCliente } from "@/lib/data/condiciones-cliente";
import { condicionDeCliente } from "@/lib/data/cuentas";
import { estadosDeEmpresa, getModoExistencias } from "@/lib/data/existencias";
import { aplicarCondiciones } from "@/lib/domain/condiciones-cliente";
import { historialCliente, plantillasCliente } from "@/lib/data/sugerencias";
import { diaSemana, hoyISO, sumarDias } from "@/lib/portal/fechas";
import { NOMBRES_DIA, sugerenciaDelDia } from "@/lib/portal/sugerencias";
import { FormularioPedido } from "./formulario-pedido";

export default async function NuevoPedidoPage({
  params,
}: {
  params: Promise<{ clienteId: string }>;
}) {
  const { clienteId } = await params;
  const tenant = await exigirPermiso("tomar_pedidos");
  const [cliente, todos, estadoDe, modo] = await Promise.all([
    getClienteDeCartera(tenant, Number(clienteId)),
    getProductos(tenant.id),
    estadosDeEmpresa(tenant.id),
    getModoExistencias(tenant.id),
  ]);
  if (!cliente) return notFound();
  // Lo que este cliente puede pedir y a su precio (el servidor cobra igual).
  const productos = aplicarCondiciones(
    todos.map((p) => {
      const stock = Number(p.stock_actual);
      const estado = estadoDe({ id: p.id, stock });
      return {
        ...p,
        precio: Number(p.precio),
        stock_actual: modo.efectivo === "manual" ? null : stock,
        agotado: estado === "agotado",
        bajoPedido: estado === "bajo_pedido",
      };
    }),
    await condicionesCliente(tenant.id, cliente.id),
  );

  // El pedido del vendedor suele ser para mañana: se ofrece lo de ese día.
  const dia = diaSemana(sumarDias(hoyISO(), 1));
  const [plantillas, historial, condicionPago] = await Promise.all([
    plantillasCliente(tenant.id, cliente.id),
    historialCliente(tenant.id, cliente.id),
    condicionDeCliente(tenant.id, cliente.id),
  ]);
  // La sugerencia no ofrece agotados.
  const ids = new Set(productos.filter((p) => !p.agotado).map((p) => p.id));
  const sugerencia = sugerenciaDelDia(dia, plantillas, historial, (id) => ids.has(id));
  const losDias = `los ${NOMBRES_DIA[dia].toLowerCase()}${dia === 0 || dia === 6 ? "s" : ""}`;
  const detalle =
    sugerencia.origen === "plantilla"
      ? `El pedido de ${losDias} que armó el administrador.`
      : sugerencia.origen === "historial"
        ? `Lo que suele pedir ${losDias}, según su historial.`
        : "Su último pedido.";

  return (
    <main className="p-4 sm:p-6 lg:p-8">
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
        productos={productos}
        sugerencia={sugerencia.lineas}
        detalleSugerencia={detalle}
        condicionInicial={condicionPago}
      />
    </main>
  );
}
