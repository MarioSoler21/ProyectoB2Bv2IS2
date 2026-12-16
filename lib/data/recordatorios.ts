import "server-only";

import { faltaMigracion } from "@/lib/infra/repo-recordatorios-supabase";
import type { CanalRecordatorio } from "@/lib/domain/recordatorio";
import { whatsappConfigurado } from "@/lib/infra/sms-twilio";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Lecturas de los recordatorios por SMS para el panel. Si la migración
 * 20261211100001 todavía no se aplicó, devuelven null en vez de romper la
 * página.
 */

export type ConfigRecordatorios = {
  activo: boolean;
  hora: number;
  mensaje: string | null;
  canal: CanalRecordatorio;
  /** Confirmación del pedido por WhatsApp al cliente. */
  confirmacionWhatsApp: boolean;
};

export type EnvioRecordatorio = {
  id: number;
  fecha: string;
  negocio: string;
  canal: CanalRecordatorio;
  estado: "pendiente" | "enviado" | "simulado" | "fallido";
  error: string | null;
  creado: string;
};

export async function getConfigRecordatorios(tenantId: string): Promise<ConfigRecordatorios | null> {
  const { data, error } = await createAdminClient()
    .from("tenants")
    .select("recordatorios_activo, recordatorios_hora, recordatorios_mensaje, recordatorios_canal, whatsapp_confirmacion_activo")
    .eq("id", tenantId)
    .maybeSingle();
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  if (!data) return null;
  return {
    activo: data.recordatorios_activo,
    hora: data.recordatorios_hora,
    mensaje: data.recordatorios_mensaje,
    canal: data.recordatorios_canal === "whatsapp" ? "whatsapp" : "sms",
    confirmacionWhatsApp: Boolean(data.whatsapp_confirmacion_activo),
  };
}

export async function ultimosRecordatorios(tenantId: string, limite = 30): Promise<EnvioRecordatorio[]> {
  const { data, error } = await createAdminClient()
    .from("recordatorios_sms")
    .select("id, fecha, estado, canal, error, created_at, clientes ( nombre_negocio )")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) {
    if (faltaMigracion(error)) return [];
    throw error;
  }
  return (data ?? []).map((r) => {
    const cliente = (Array.isArray(r.clientes) ? r.clientes[0] : r.clientes) as { nombre_negocio?: string } | null;
    return {
      id: Number(r.id),
      fecha: r.fecha,
      negocio: cliente?.nombre_negocio ?? "—",
      canal: r.canal === "whatsapp" ? "whatsapp" : "sms",
      estado: r.estado,
      error: r.error,
      creado: r.created_at,
    };
  });
}

/** Qué clientes no quieren recordatorios. null = falta la migración. */
export async function clientesSinRecordatorios(tenantId: string): Promise<Set<number> | null> {
  const { data, error } = await createAdminClient()
    .from("clientes")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("recibir_recordatorios", false);
  if (error) {
    if (faltaMigracion(error)) return null;
    throw error;
  }
  return new Set((data ?? []).map((c) => Number(c.id)));
}

/** true si hay credenciales de Twilio: sin ellas los envíos quedan "simulados". */
export function proveedorSmsConfigurado(): boolean {
  const env = process.env;
  return Boolean(
    env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && (env.TWILIO_FROM || env.TWILIO_MESSAGING_SERVICE_SID),
  );
}

/** true si hay número de WhatsApp Business en Twilio: sin él, los envíos quedan "simulados". */
export function proveedorWhatsAppConfigurado(): boolean {
  return whatsappConfigurado();
}
