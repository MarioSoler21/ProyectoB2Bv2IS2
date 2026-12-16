/**
 * CAPA: Adaptador (infraestructura).
 *
 * Implementa RecordatoriosRepository contra Supabase con el cliente admin
 * (service_role, salta RLS): cada consulta filtra por tenant a mano. Solo
 * para el proceso programado del servidor.
 */

import type {
  EmpresaConRecordatorios,
  EstadoEnvio,
  RecordatoriosRepository,
} from "@/lib/aplicacion/enviar-recordatorios";
import { DIAS_HISTORIAL, type ClienteRecordatorio } from "@/lib/domain/recordatorio";
import { log } from "@/lib/observabilidad/log";
import { hoyISO, sumarDias } from "@/lib/portal/fechas";
import type { FechaISO } from "@/lib/portal/types";
import { createAdminClient } from "@/lib/supabase/admin";

/** Filas por página: PostgREST devuelve como máximo 1000 por consulta. */
const PAGINA = 1000;

/** 42P01/42703/PGRST20x: falta aplicar la migración de recordatorios. */
export function faltaMigracion(error: { code?: string } | null): boolean {
  return ["42P01", "42703", "PGRST200", "PGRST204", "PGRST205"].includes(error?.code ?? "");
}

type Pagina<T> = PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>;

/** Trae todas las filas de una consulta, página por página. */
async function todas<T>(consulta: (desde: number, hasta: number) => Pagina<T>): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta(desde, desde + PAGINA - 1);
    if (error) throw error;
    filas.push(...(data ?? []));
    if (!data || data.length < PAGINA) return filas;
  }
}

/** Medianoche de Honduras (UTC-6, sin horario de verano) de una fecha, en ISO. */
function inicioDelDia(fecha: FechaISO): string {
  return `${fecha}T06:00:00.000Z`;
}

export function repoRecordatoriosSupabase(): RecordatoriosRepository {
  const supabase = createAdminClient();

  return {
    async empresasConRecordatorios(): Promise<EmpresaConRecordatorios[]> {
      const { data, error } = await supabase
        .from("tenants")
        .select("id, nombre_empresa, nombre_app, recordatorios_hora, recordatorios_mensaje, recordatorios_canal")
        .eq("activo", true)
        .eq("recordatorios_activo", true);
      if (error) {
        if (faltaMigracion(error)) {
          log.warn("recordatorios.falta_migracion");
          return [];
        }
        throw error;
      }
      return (data ?? []).map((t) => ({
        tenantId: Number(t.id),
        empresa: t.nombre_app?.trim() || t.nombre_empresa,
        hora: t.recordatorios_hora ?? null,
        mensaje: t.recordatorios_mensaje ?? null,
        canal: t.recordatorios_canal === "whatsapp" ? "whatsapp" : "sms",
      }));
    },

    async clientes(tenantId: number, hoy: FechaISO): Promise<ClienteRecordatorio[]> {
      const desde = inicioDelDia(sumarDias(hoy, -DIAS_HISTORIAL));
      const [clientes, plantillas, pedidos, avisados] = await Promise.all([
        todas((a, b) =>
          supabase
            .from("clientes")
            .select("id, nombre_negocio, nombre_contacto, telefono, token_unico, recibir_recordatorios")
            .eq("tenant_id", tenantId)
            .eq("activo", true)
            .order("id")
            .range(a, b),
        ),
        todas((a, b) =>
          supabase
            .from("plantillas_pedido")
            .select("cliente_id, dia_semana")
            .eq("tenant_id", tenantId)
            .order("id")
            .range(a, b),
        ),
        todas((a, b) =>
          supabase
            .from("pedidos")
            .select("cliente_id, created_at")
            .eq("tenant_id", tenantId)
            .neq("estado", "anulado")
            .gte("created_at", desde)
            .order("id")
            .range(a, b),
        ),
        todas((a, b) =>
          supabase
            .from("recordatorios_sms")
            .select("cliente_id")
            .eq("tenant_id", tenantId)
            .eq("fecha", hoy)
            .order("id")
            .range(a, b),
        ),
      ]);

      const diasPlantilla = new Map<number, Set<number>>();
      for (const p of plantillas) {
        const id = Number(p.cliente_id);
        diasPlantilla.set(id, (diasPlantilla.get(id) ?? new Set()).add(Number(p.dia_semana)));
      }
      const diasDePedido = new Map<number, FechaISO[]>();
      for (const p of pedidos) {
        const id = Number(p.cliente_id);
        diasDePedido.set(id, [...(diasDePedido.get(id) ?? []), hoyISO(new Date(p.created_at))]);
      }
      const yaAvisados = new Set(avisados.map((a) => Number(a.cliente_id)));

      return clientes.map((c) => ({
        id: Number(c.id),
        negocio: c.nombre_negocio,
        contacto: c.nombre_contacto,
        telefono: c.telefono,
        token: c.token_unico,
        recibirRecordatorios: c.recibir_recordatorios !== false,
        diasPlantilla: diasPlantilla.get(Number(c.id)) ?? new Set(),
        diasDePedido: diasDePedido.get(Number(c.id)) ?? [],
        yaAvisadoHoy: yaAvisados.has(Number(c.id)),
      }));
    },

    async reservar(tenantId, clienteId, fecha, telefono, canal) {
      const { data, error } = await supabase
        .from("recordatorios_sms")
        .insert({ tenant_id: tenantId, cliente_id: clienteId, fecha, telefono, canal })
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505") return null; // ya hay uno de hoy
        throw error;
      }
      return Number(data.id);
    },

    async completar(id: number, estado: EstadoEnvio, detalle) {
      const { error } = await supabase
        .from("recordatorios_sms")
        .update({ estado, proveedor_id: detalle.proveedorId ?? null, error: detalle.error ?? null })
        .eq("id", id);
      if (error) throw error;
    },
  };
}
