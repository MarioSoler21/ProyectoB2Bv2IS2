import "server-only";

import { toBranding } from "@/lib/branding";
import { condicionesCliente } from "@/lib/data/condiciones-cliente";
import { aplicarCondiciones } from "@/lib/domain/condiciones-cliente";
import {
  getCatalogoPedido,
  SIN_CATEGORIA,
  type FilaProducto,
} from "@/lib/data/catalogo-pedido";
import type { EstadoPedido } from "@/lib/data/pedidos";
import { totalEstimado } from "@/lib/portal/borrador";
import type {
  ClientePortal,
  PedidoEnviado,
} from "@/lib/portal/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { historialCliente, plantillasCliente } from "@/lib/data/sugerencias";

import type { PortalRepositorio } from "./repositorio";

/**
 * Implementación real sobre Supabase. Usa service_role (bypassa RLS) porque
 * el portal no tiene usuario autenticado — ver docs/arquitectura-multitenant.md §2 —
 * así que TODA consulta filtra explícitamente por tenant_id y cliente_id
 * resueltos desde el token.
 */

const COLUMNAS_BRANDING =
  "nombre_empresa, nombre_app, subtitulo_app, mensaje_portal, logo_url, color_primario, color_secundario, color_sidebar";

type FilaPedido = {
  id: number;
  numero_pedido: number;
  fecha_entrega: string;
  estado: EstadoPedido;
  created_at: string;
  notas: string | null;
  pedido_items: {
    cantidad: number | string;
    subtotal: number | string;
    productos: Omit<FilaProducto, "id" | "precio" | "stock_actual"> | null;
  }[];
};

function aPedido(fila: FilaPedido): PedidoEnviado {
  return {
    id: fila.id,
    numero: fila.numero_pedido,
    fechaEntrega: fila.fecha_entrega,
    estado: fila.estado,
    creadoAt: fila.created_at,
    notas: fila.notas,
    lineas: fila.pedido_items.map((item) => ({
      sku: item.productos?.sku ?? "",
      nombre: item.productos?.nombre ?? "Producto eliminado",
      unidad: item.productos?.unidad_medida ?? "",
      categoria: item.productos?.categorias_producto?.nombre ?? SIN_CATEGORIA,
      cantidad: Number(item.cantidad),
      subtotal: Number(item.subtotal),
    })),
  };
}

export const supabasePortalRepositorio: PortalRepositorio = {
  async clientePorToken(token) {
    const { data, error } = await createAdminClient()
      .from("clientes")
      .select(`id, nombre_negocio, tenant_id, activo, tenants ( ${COLUMNAS_BRANDING} )`)
      .eq("token_unico", token)
      .maybeSingle();

    if (error) throw error;
    if (!data?.activo) return null;

    const tenant = data.tenants as unknown as Record<string, string | null> | null;
    return {
      id: data.id,
      nombreNegocio: data.nombre_negocio,
      tenantId: data.tenant_id,
      tenantNombre: tenant?.nombre_empresa ?? "",
      branding: toBranding(tenant),
    } satisfies ClientePortal;
  },

  // Lo que ESTE cliente ve y a su precio: el portal lo muestra y crearPedidos
  // cobra con este mismo catálogo.
  async catalogo(cliente) {
    const [productos, condiciones] = await Promise.all([
      getCatalogoPedido(cliente.tenantId),
      condicionesCliente(cliente.tenantId, cliente.id),
    ]);
    return aplicarCondiciones(productos, condiciones);
  },

  async pedidosEntre(cliente, desde, hasta) {
    const { data, error } = await createAdminClient()
      .from("pedidos")
      .select(
        `id, numero_pedido, fecha_entrega, estado, created_at, notas,
         pedido_items ( cantidad, subtotal, productos ( sku, nombre, unidad_medida, categorias_producto ( nombre ) ) )`,
      )
      .eq("tenant_id", cliente.tenantId)
      .eq("cliente_id", cliente.id)
      .neq("estado", "anulado")
      .gte("fecha_entrega", desde)
      .lte("fecha_entrega", hasta)
      .order("created_at");

    if (error) throw error;
    return (data as unknown as FilaPedido[]).map(aPedido);
  },

  plantillasPorDiaSemana(cliente) {
    return plantillasCliente(cliente.tenantId, cliente.id);
  },

  historial(cliente) {
    return historialCliente(cliente.tenantId, cliente.id);
  },

  async crearPedidos(cliente, pedidos, catalogoPorId) {
    const supabase = createAdminClient();
    const numeros: number[] = [];

    for (const pedido of pedidos) {
      const subtotal = totalEstimado(pedido.lineas, catalogoPorId);

      const { data: creado, error: errorPedido } = await supabase
        .from("pedidos")
        .insert({
          tenant_id: cliente.tenantId,
          cliente_id: cliente.id,
          origen: "cliente_portal",
          estado: "pendiente",
          fecha_entrega: pedido.fechaEntrega,
          notas: pedido.notas || null,
          subtotal,
          descuento: 0,
          total: subtotal,
        })
        .select("id, numero_pedido")
        .single();
      if (errorPedido) throw errorPedido;

      const { error: errorItems } = await supabase.from("pedido_items").insert(
        pedido.lineas.map((linea) => {
          const precio = catalogoPorId.get(linea.productoId)?.precio ?? 0;
          return {
            tenant_id: cliente.tenantId,
            pedido_id: creado.id,
            producto_id: linea.productoId,
            cantidad: linea.cantidad,
            precio_unitario: precio,
            subtotal: linea.cantidad * precio,
          };
        }),
      );
      if (errorItems) {
        // Sin transacción vía PostgREST: compensamos anulando (nunca DELETE)
        // para no dejar un pedido vacío pendiente en despacho.
        await supabase.from("pedidos").update({ estado: "anulado" }).eq("id", creado.id);
        throw errorItems;
      }

      numeros.push(creado.numero_pedido);
    }

    return numeros;
  },
};
