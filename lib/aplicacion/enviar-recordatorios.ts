/**
 * CAPA: Caso de uso (aplicación).
 *
 * Manda por WhatsApp (o SMS) el recordatorio "hoy es tu día de pedido" a los
 * clientes que todavía no pidieron. Recibe el repositorio y el enviador por
 * parámetro: Supabase + Twilio en producción, fakes en memoria en los tests.
 */

import {
  HORA_PREDETERMINADA,
  armarMensaje,
  decidirRecordatorio,
  esHoraDeEnviar,
  type Canal,
  type ClienteRecordatorio,
  type DatosRecordatorio,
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
  reservar(tenantId: number, clienteId: number, fecha: FechaISO, telefono: string): Promise<number | null>;
  completar(id: number, estado: EstadoEnvio, detalle: { proveedorId?: string; error?: string }): Promise<void>;
}

export type ResultadoEnvio = { ok: true; id: string } | { ok: false; error: string };

export interface EnviadorMensajes {
  /** true cuando no hay proveedor configurado: no sale ningún mensaje real. */
  readonly simulado: boolean;
  readonly canal: Canal;
  /**
   * Manda `texto`. Si el proveedor usa una plantilla aprobada (WhatsApp),
   * arma el mensaje con `datos` en lugar del texto libre.
   */
  enviar(destino: string, texto: string, datos?: DatosRecordatorio): Promise<ResultadoEnvio>;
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

/** Tope por empresa y corrida, para que un error de datos no dispare miles de mensajes. */
export const LIMITE_POR_EMPRESA = 300;

const formatoHora = new Intl.DateTimeFormat("en-US", { timeZone: ZONA_HORARIA, hour: "numeric", hourCycle: "h23" });

/** Hora (0-23) en Honduras. */
export function horaLocal(ahora: Date): number {
  return Number(formatoHora.format(ahora));
}

export async function enviarRecordatorios(
  deps: { repo: RecordatoriosRepository; mensajero: EnviadorMensajes; enlacePortal: (token: string) => string },
  ahora: Date = new Date(),
): Promise<ResumenRecordatorios> {
  const { repo, mensajero, enlacePortal } = deps;
  const hoy = hoyISO(ahora);
  const hora = horaLocal(ahora);
  const resumen: ResumenRecordatorios = { fecha: hoy, hora, empresas: 0, enviados: 0, simulados: 0, fallidos: 0, omitidos: {} };
  const omitir = (motivo: keyof ResumenRecordatorios["omitidos"]) => {
    resumen.omitidos[motivo] = (resumen.omitidos[motivo] ?? 0) + 1;
  };

  for (const empresa of await repo.empresasConRecordatorios()) {
    if (!esHoraDeEnviar(hora, empresa.hora ?? HORA_PREDETERMINADA)) continue;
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

      const id = await repo.reservar(empresa.tenantId, cliente.id, hoy, decision.telefono);
      if (id === null) {
        omitir("ya_avisado");
        continue;
      }

      const datos: DatosRecordatorio = {
        negocio: cliente.negocio,
        contacto: cliente.contacto,
        empresa: empresa.empresa,
        enlace: enlacePortal(cliente.token),
      };
      const texto = armarMensaje(empresa.mensaje, datos, mensajero.canal);
      const resultado = await mensajero.enviar(decision.telefono, texto, datos);
      mandadosEmpresa++;

      if (resultado.ok) {
        await repo.completar(id, mensajero.simulado ? "simulado" : "enviado", { proveedorId: resultado.id });
        if (mensajero.simulado) resumen.simulados++;
        else resumen.enviados++;
      } else {
        await repo.completar(id, "fallido", { error: resultado.error });
        resumen.fallidos++;
      }
    }
  }
  return resumen;
}
