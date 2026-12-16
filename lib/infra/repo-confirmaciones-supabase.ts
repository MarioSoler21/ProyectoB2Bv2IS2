/**
 * CAPA: Adaptador (infraestructura).
 *
 * Implementa ConfirmacionesRepository contra Supabase con el cliente admin
 * (service_role, salta RLS): cada consulta filtra por tenant a mano. Se usa
 * en el servidor, después de crear un pedido.
 */

import type { ConfirmacionesRepository, PedidoParaConfirmar } from "@/lib/aplicacion/confirmar-pedido-whatsapp";
import type { EstadoEnvio } from "@/lib/aplicacion/enviar-recordatorios";
import { log } from "@/lib/observabilidad/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { faltaMigracion } from "./repo-recordatorios-supabase";

type Uno<T> = T | T[] | null;
const uno = <T,>(v: Uno<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

type FilaPedido = {
  id: number;
  numero_pedido: number;
  cliente_id: number;
  total: number | string;
  fecha_entrega: string | null;
  clientes: Uno<{ nombre_negocio: string; telefono: string | null; token_unico: string }>;
  pedido_items: { cantidad: number | string; productos: Uno<{ nombre: string }> }[];
};

export function repoConfirmacionesSupabase(): ConfirmacionesRepository {
  const supabase = createAdminClient();

  return {
    async pedido(tenantId, numeroPedido): Promise<PedidoParaConfirmar | null> {
      const [empresa, pedido] = await Promise.all([
        supabase
          .from("tenants")
          .select("nombre_empresa, nombre_app, whatsapp_confirmacion_activo")
          .eq("id", tenantId)
          .maybeSingle(),
        supabase
          .from("pedidos")
          .select(
            `id, numero_pedido, cliente_id, total, fecha_entrega,
             clientes ( nombre_negocio, telefono, token_unico ),
             pedido_items ( cantidad, productos ( nombre ) )`,
          )
          .eq("tenant_id", tenantId)
          .eq("numero_pedido", numeroPedido)
          .maybeSingle(),
      ]);
      if (empresa.error) {
        if (faltaMigracion(empresa.error)) {
          log.warn("whatsapp.falta_migracion");
          return null;
        }
        throw empresa.error;
      }
      if (pedido.error) throw pedido.error;
      if (!empresa.data || !pedido.data) return null;

      const fila = pedido.data as unknown as FilaPedido;
      const cliente = uno(fila.clientes);
      if (!cliente) return null;
      return {
        pedidoId: Number(fila.id),
        numeroPedido: fila.numero_pedido,
        clienteId: Number(fila.cliente_id),
        activo: Boolean(empresa.data.whatsapp_confirmacion_activo),
        empresa: empresa.data.nombre_app?.trim() || empresa.data.nombre_empresa,
        negocio: cliente.nombre_negocio,
        telefono: cliente.telefono,
        token: cliente.token_unico,
        total: Number(fila.total),
        fechaEntrega: fila.fecha_entrega,
        lineas: (fila.pedido_items ?? []).map((i) => ({
          nombre: uno(i.productos)?.nombre ?? "Producto",
          cantidad: Number(i.cantidad),
        })),
      };
    },

    async reservar(tenantId, pedidoId, telefono) {
      const { data, error } = await supabase
        .from("confirmaciones_whatsapp")
        .insert({ tenant_id: tenantId, pedido_id: pedidoId, telefono })
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505") return null; // ya se mandó
        throw error;
      }
      return Number(data.id);
    },

    async completar(id: number, estado: EstadoEnvio, detalle) {
      const { error } = await supabase
        .from("confirmaciones_whatsapp")
        .update({ estado, proveedor_id: detalle.proveedorId ?? null, error: detalle.error ?? null })
        .eq("id", id);
      if (error) throw error;
    },
  };
}
