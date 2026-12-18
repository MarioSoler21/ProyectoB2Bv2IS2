/**
 * CAPA: Adaptador (infraestructura).
 *
 * - repoFacturacionSupabase: lee el pedido, el cliente, la empresa y los
 *   productos para facturar (cliente admin, filtrado por tenant a mano).
 * - emisorCaiSupabase: EmisorFiscal del régimen con CAI. Llama a
 *   public.emitir_factura, que asigna el número del rango y guarda todo en una
 *   transacción.
 */

import type {
  DocumentoFiscal,
  EmisorFiscal,
  FacturacionRepository,
  PedidoParaFacturar,
} from "@/lib/aplicacion/emitir-factura";
import { esTasaIsv } from "@/lib/domain/factura";
import { createAdminClient } from "@/lib/supabase/admin";

type Uno<T> = T | T[] | null;
const uno = <T,>(v: Uno<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export function repoFacturacionSupabase(): FacturacionRepository {
  const supabase = createAdminClient();
  return {
    async paraFacturar(tenantId, pedidoId): Promise<PedidoParaFacturar | null> {
      const [empresa, pedido, factura] = await Promise.all([
        supabase
          .from("tenants")
          .select("nombre_empresa, nombre_app, razon_social, rtn, direccion_fiscal, telefono_fiscal, correo_fiscal, precios_incluyen_isv")
          .eq("id", tenantId)
          .maybeSingle(),
        supabase
          .from("pedidos")
          .select(
            `id, numero_pedido, estado,
             clientes ( id, nombre_negocio, razon_social, rtn, direccion ),
             pedido_items ( producto_id, cantidad, precio_unitario, productos ( nombre, tasa_isv ) )`,
          )
          .eq("tenant_id", tenantId)
          .eq("id", pedidoId)
          .maybeSingle(),
        supabase
          .from("facturas")
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("pedido_id", pedidoId)
          .neq("estado", "anulada")
          .limit(1),
      ]);
      if (empresa.error) throw empresa.error;
      if (pedido.error) throw pedido.error;
      if (factura.error) throw factura.error;
      if (!empresa.data || !pedido.data) return null;

      // Aparte: la condición de pago viene de la migración de crédito; sin
      // ella, la factura sale sin condición.
      const condicion = await supabase
        .from("pedidos")
        .select("condicion_pago")
        .eq("tenant_id", tenantId)
        .eq("id", pedidoId)
        .maybeSingle();
      const condicionPago = condicion.error ? null : ((condicion.data?.condicion_pago as string | undefined) ?? null);

      const p = pedido.data as unknown as {
        id: number;
        numero_pedido: number;
        estado: string;
        clientes: Uno<{ id: number; nombre_negocio: string; razon_social: string | null; rtn: string | null; direccion: string | null }>;
        pedido_items: {
          producto_id: number;
          cantidad: number | string;
          precio_unitario: number | string;
          productos: Uno<{ nombre: string; tasa_isv: number }>;
        }[];
      };
      const cliente = uno(p.clientes);
      if (!cliente) return null;
      const e = empresa.data;

      return {
        pedido: { id: Number(p.id), numero: p.numero_pedido, estado: p.estado, condicionPago },
        cliente: {
          id: Number(cliente.id),
          negocio: cliente.nombre_negocio,
          razonSocial: cliente.razon_social,
          rtn: cliente.rtn,
          direccion: cliente.direccion,
        },
        emisor: {
          razonSocial: e.razon_social,
          nombreComercial: e.nombre_app?.trim() || e.nombre_empresa,
          rtn: e.rtn,
          direccion: e.direccion_fiscal,
          telefono: e.telefono_fiscal,
          correo: e.correo_fiscal,
        },
        preciosIncluyenIsv: Boolean(e.precios_incluyen_isv),
        lineas: (p.pedido_items ?? []).map((i) => {
          const producto = uno(i.productos);
          const tasa = Number(producto?.tasa_isv ?? 15);
          return {
            productoId: Number(i.producto_id),
            descripcion: producto?.nombre ?? "Producto",
            cantidad: Number(i.cantidad),
            precioUnitario: Number(i.precio_unitario),
            tasa: esTasaIsv(tasa) ? tasa : 15,
          };
        }),
        yaFacturado: (factura.data ?? []).length > 0,
      };
    },
  };
}

export function emisorCaiSupabase(): EmisorFiscal {
  const supabase = createAdminClient();
  return {
    async emitir(doc: DocumentoFiscal, rangoId: number) {
      const t = doc.totales;
      const { data, error } = await supabase.rpc("emitir_factura", {
        p_tenant_id: doc.tenantId,
        p_pedido_id: doc.pedidoId,
        p_rango_id: rangoId,
        p_emitida_por: doc.usuarioId,
        p_datos: {
          cliente_id: doc.clienteId,
          cliente_nombre: doc.clienteNombre,
          cliente_rtn: doc.clienteRtn ?? "",
          cliente_direccion: doc.clienteDireccion ?? "",
          emisor: doc.emisor,
          condicion_pago: doc.condicionPago ?? "",
          subtotal: t.subtotal,
          total: t.total,
          importe_exento: t.exento,
          importe_exonerado: t.exonerado,
          gravado_15: t.gravado15,
          gravado_18: t.gravado18,
          isv_15: t.isv15,
          isv_18: t.isv18,
          orden_compra_exenta: doc.exoneracion?.ordenCompra ?? "",
          constancia_exonerado: doc.exoneracion?.constancia ?? "",
          registro_sag: doc.exoneracion?.registroSag ?? "",
          lineas: doc.lineas.map((l) => ({
            producto_id: l.productoId,
            descripcion: l.descripcion,
            cantidad: l.cantidad,
            precio_unitario: l.precioUnitario,
            precio_base: l.precioBase,
            importe: l.importe,
            tasa_isv: l.tasa,
          })),
        },
      });
      if (error) {
        if (error.code === "23505") throw new Error("YA_FACTURADO");
        throw new Error(error.message);
      }
      const r = data as { id: number; numero_fiscal: string };
      return { id: Number(r.id), numeroFiscal: r.numero_fiscal };
    },
  };
}
