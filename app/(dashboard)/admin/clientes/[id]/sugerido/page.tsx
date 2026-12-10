import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { exigirPermiso } from "@/lib/auth/acceso";
import { getCatalogoPedido } from "@/lib/data/catalogo-pedido";
import { historialCliente, plantillasCliente } from "@/lib/data/sugerencias";
import { diaSemana } from "@/lib/portal/fechas";
import { ORDEN_DIAS, sugerenciaDelDia } from "@/lib/portal/sugerencias";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTabs } from "../../../_components/admin-tabs";
import { EditorSugerido, type DiaSugerido } from "./editor-sugerido";

export default async function PedidoSugeridoPage({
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

  const [productos, plantillas, historial] = await Promise.all([
    getCatalogoPedido(sesion.id),
    plantillasCliente(sesion.id, clienteId),
    historialCliente(sesion.id, clienteId),
  ]);

  const enCatalogo = new Set(productos.map((p) => p.id));
  const sinPlantillas = new Map();
  const dias: DiaSugerido[] = ORDEN_DIAS.map((dia) => {
    const manual = (plantillas.get(dia) ?? []).filter((l) => enCatalogo.has(l.productoId));
    const automatica = sugerenciaDelDia(dia, sinPlantillas, historial, (p) => enCatalogo.has(p));
    return {
      dia,
      manual,
      automatica: automatica.lineas,
      origenAutomatica: automatica.origen,
      pedidosEseDia: historial.filter((p) => diaSemana(p.fechaEntrega) === dia).length,
    };
  });

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <AdminTabs />
      <Link
        href="/admin/clientes"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Clientes
      </Link>
      <div className="mb-5">
        <h1 className="font-heading text-xl font-semibold text-foreground">Pedido sugerido</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Lo que <span className="font-medium text-foreground">{cliente.nombre_negocio}</span> ve
          ya cargado en su portal según el día de entrega. Si no lo personalizas, se arma solo
          con lo que pide habitualmente ese día.
        </p>
      </div>

      <EditorSugerido clienteId={clienteId} productos={productos} dias={dias} />
    </main>
  );
}
