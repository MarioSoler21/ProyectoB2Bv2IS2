/**
 * CAPA: Caso de uso (aplicación).
 *
 * Manda por SMS o por WhatsApp (lo elige cada empresa) el recordatorio "hoy es tu día de pedido" a los clientes que
 * todavía no pidieron. Recibe el repositorio y el enviador de SMS por
 * parámetro: Supabase + Twilio en producción, fakes en memoria en los tests.
 */

import {
  HORA_PREDETERMINADA,
  armarMensaje,
  decidirRecordatorio,
  esHoraDeEnviar,
  type CanalRecordatorio,
  type ClienteRecordatorio,
  type MotivoOmision,
} from "@/lib/domain/recordatorio";
import { ZONA_HORARIA, hoyISO } from "@/lib/portal/fechas";
import type { FechaISO } from "@/lib/portal/types";

export type EmpresaConRecordatorios = {
  tenantId: number;
  empresa: string;
  /** Hora local (0-23) desde la que se envía. */
  hora: number | null;
  mensaje: string | null;
  /** Por dónde se manda. Por defecto, SMS. */
  canal?: CanalRecordatorio;
};

export type EstadoEnvio = "enviado" | "fallido" | "simulado";

export interface RecordatoriosRepository {
  /** Empresas activas con los recordatorios encendidos. */
  empresasConRecordatorios(): Promise<EmpresaConRecordatorios[]>;
  /** Clientes activos de la empresa con lo necesario para decidir. */
  clientes(tenantId: number, hoy: FechaISO): Promise<ClienteRecordatorio[]>;
  /**
   * Aparta el envío de hoy antes de mandarlo (la base no admite dos por
   * cliente y día). Devuelve el id, o null si otra corrida ya lo tomó.
   */
  reservar(
    tenantId: number,
    clienteId: number,
    fecha: FechaISO,
    telefono: string,
    canal: CanalRecordatorio,
  ): Promise<number | null>;
  completar(id: number, estado: EstadoEnvio, detalle: { proveedorId?: string; error?: string }): Promise<void>;
}

export type ResultadoSms = { ok: true; id: string } | { ok: false; error: string };

/** Plantilla aprobada (WhatsApp): id del contenido y sus variables {"1": …}. */
export type PlantillaMensaje = { contentSid: string; variables: Record<string, string> };

/** Enviador de mensajes (SMS o WhatsApp, según el adaptador). */
export interface EnviadorSms {
  /** true cuando no hay proveedor configurado: no sale ningún mensaje real. */
  readonly simulado: boolean;
  enviar(destino: string, texto: string, plantilla?: PlantillaMensaje): Promise<ResultadoSms>;
}

export type ResumenRecordatorios = {
  fecha: FechaISO;
  hora: number;
  empresas: number;
  enviados: number;
  simulados: number;
  fallidos: number;
  omitidos: Partial<Record<MotivoOmision | "limite", number>>;
};

/** Tope por empresa y corrida, para que un error de datos no dispare miles de SMS. */
export const LIMITE_POR_EMPRESA = 300;

const formatoHora = new Intl.DateTimeFormat("en-US", { timeZone: ZONA_HORARIA, hour: "numeric", hourCycle: "h23" });

/** Hora (0-23) en Honduras. */
export function horaLocal(ahora: Date): number {
  return Number(formatoHora.format(ahora));
}

export async function enviarRecordatorios(
  deps: {
    repo: RecordatoriosRepository;
    sms: EnviadorSms;
    /** Sin enviador de WhatsApp, las empresas con ese canal se saltan. */
    whatsapp?: EnviadorSms;
    /** ContentSid de la plantilla aprobada del recordatorio (WhatsApp). */
    plantillaWhatsApp?: string | null;
    enlacePortal: (token: string) => string;
  },
  ahora: Date = new Date(),
): Promise<ResumenRecordatorios> {
  const { repo, enlacePortal } = deps;
  const hoy = hoyISO(ahora);
  const hora = horaLocal(ahora);
  const resumen: ResumenRecordatorios = { fecha: hoy, hora, empresas: 0, enviados: 0, simulados: 0, fallidos: 0, omitidos: {} };
  const omitir = (motivo: keyof ResumenRecordatorios["omitidos"]) => {
    resumen.omitidos[motivo] = (resumen.omitidos[motivo] ?? 0) + 1;
  };

  for (const empresa of await repo.empresasConRecordatorios()) {
    if (!esHoraDeEnviar(hora, empresa.hora ?? HORA_PREDETERMINADA)) continue;
    const canal = empresa.canal ?? "sms";
    const enviador = canal === "whatsapp" ? deps.whatsapp : deps.sms;
    if (!enviador) continue;
    resumen.empresas++;

    let mandadosEmpresa = 0;
    for (const cliente of await repo.clientes(empresa.tenantId, hoy)) {
      const decision = decidirRecordatorio(cliente, hoy);
      if (!decision.enviar) {
        omitir(decision.motivo);
        continue;
      }
      if (mandadosEmpresa >= LIMITE_POR_EMPRESA) {
        omitir("limite");
        continue;
      }

      const id = await repo.reservar(empresa.tenantId, cliente.id, hoy, decision.telefono, canal);
      if (id === null) {
        omitir("ya_avisado");
        continue;
      }

      const enlace = enlacePortal(cliente.token);
      const texto = armarMensaje(
        empresa.mensaje,
        { negocio: cliente.negocio, contacto: cliente.contacto, empresa: empresa.empresa, enlace },
        canal,
      );
      const plantilla =
        canal === "whatsapp" && deps.plantillaWhatsApp
          ? { contentSid: deps.plantillaWhatsApp, variables: { "1": cliente.negocio, "2": empresa.empresa, "3": enlace } }
          : undefined;
      const resultado = await enviador.enviar(decision.telefono, texto, plantilla);
      mandadosEmpresa++;

      if (resultado.ok) {
        await repo.completar(id, enviador.simulado ? "simulado" : "enviado", { proveedorId: resultado.id });
        if (enviador.simulado) resumen.simulados++;
        else resumen.enviados++;
      } else {
        await repo.completar(id, "fallido", { error: resultado.error });
        resumen.fallidos++;
      }
    }
  }
  return resumen;
}
