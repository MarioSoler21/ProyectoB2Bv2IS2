/**
 * CAPA: Adaptador (infraestructura).
 *
 * Implementa PedidoRepository contra Supabase con el cliente admin
 * (service_role, bypassa RLS). Solo usar desde código de servidor.
 */

import { createAdminClient } from "@/lib/supabase/admin";
import type { ProductoCatalogo } from "@/lib/domain/pedido";
import type {
  NuevoPedido,
  PedidoGuardado,
  PedidoRepository,
} from "@/lib/domain/puertos";

export function repoSupabase(): PedidoRepository {
  const supabase = createAdminClient();

  return {
    async catalogoActivo(tenantId: string): Promise<ProductoCatalogo[]> {
      const { data, error } = await supabase
        .from("productos")
        .select("id, precio")
        .eq("tenant_id", tenantId)
        .eq("activo", true);
      if (error) throw error;
      return (data ?? []).map((p) => ({
        id: Number(p.id),
        precio: Number(p.precio),
      }));
    },

    async guardar(pedido: NuevoPedido): Promise<PedidoGuardado> {
      // numero_pedido lo asigna el trigger de la base (correlativo por tenant).
      const { data, error } = await supabase
        .from("pedidos")
        .insert({
          tenant_id: pedido.tenantId,
          cliente_id: pedido.clienteId,
          zona_id: pedido.zonaId,
          vendedor_id: pedido.vendedorId,
          origen: pedido.origen,
          estado: pedido.estado,
          subtotal: pedido.subtotal,
          descuento: pedido.descuento,
          total: pedido.total,
        })
        .select("id, numero_pedido")
        .single();
      if (error) throw error;

      const { error: itemsError } = await supabase.from("pedido_items").insert(
        pedido.lineas.map((linea) => ({
          tenant_id: pedido.tenantId,
          pedido_id: data.id,
          producto_id: linea.productoId,
          cantidad: linea.cantidad,
          precio_unitario: linea.precioUnitario,
          subtotal: linea.subtotal,
        })),
      );
      if (itemsError) {
        // Sin transacción vía PostgREST: se anula (nunca DELETE) para no dejar
        // un pedido vivo sin líneas en el tablero de despacho.
        await supabase
          .from("pedidos")
          .update({ estado: "anulado" })
          .eq("id", data.id)
          .eq("tenant_id", pedido.tenantId);
        throw itemsError;
      }

      await supabase.from("pedido_historial").insert({
        tenant_id: pedido.tenantId,
        pedido_id: data.id,
        estado_anterior: null,
        estado_nuevo: pedido.estado,
        empleado_id: pedido.historial.empleadoId,
        comentario: pedido.historial.comentario,
      });

      return { id: Number(data.id), numeroPedido: Number(data.numero_pedido) };
    },
  };
}
