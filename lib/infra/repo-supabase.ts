/**
 * CAPA: Adaptador (infraestructura).
 *
 * Implementa PedidoRepository contra Supabase con el cliente admin
 * (service_role, bypassa RLS). Solo usar desde código de servidor.
 */

import { condicionesCliente } from "@/lib/data/condiciones-cliente";
import { estadosDeEmpresa } from "@/lib/data/existencias";
import { sePuedePedir } from "@/lib/domain/existencias";
import { aplicarCondiciones } from "@/lib/domain/condiciones-cliente";
import { createAdminClient } from "@/lib/supabase/admin";
import { faltaMigracion } from "./repo-recordatorios-supabase";
import type { ProductoCatalogo } from "@/lib/domain/pedido";
import type {
  NuevoPedido,
  PedidoGuardado,
  PedidoRepository,
} from "@/lib/domain/puertos";

export function repoSupabase(): PedidoRepository {
  const supabase = createAdminClient();

  return {
    async catalogoActivo(tenantId: string, clienteId: number): Promise<ProductoCatalogo[]> {
      const [{ data, error }, condiciones, estadoDe] = await Promise.all([
        supabase
          .from("productos")
          .select("id, precio, nombre, stock_actual")
          .eq("tenant_id", tenantId)
          .eq("activo", true),
        condicionesCliente(tenantId, clienteId),
        estadosDeEmpresa(tenantId),
      ]);
      if (error) throw error;
      const lista = (data ?? []).map((p) => ({
        id: Number(p.id),
        precio: Number(p.precio),
        nombre: String(p.nombre),
        agotado: !sePuedePedir(estadoDe({ id: Number(p.id), stock: Number(p.stock_actual) })),
      }));
      return aplicarCondiciones(lista, condiciones);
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

      // Aparte del insert: si la migración de crédito no está aplicada, el
      // pedido se crea igual (y queda de contado).
      if (pedido.condicionPago) {
        const { error: errorCondicion } = await supabase
          .from("pedidos")
          .update({ condicion_pago: pedido.condicionPago })
          .eq("id", data.id)
          .eq("tenant_id", pedido.tenantId);
        if (errorCondicion && !faltaMigracion(errorCondicion)) throw errorCondicion;
      }

      return { id: Number(data.id), numeroPedido: Number(data.numero_pedido) };
    },
  };
}
