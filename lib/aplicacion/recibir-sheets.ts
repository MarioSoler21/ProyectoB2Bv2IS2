/**
 * CAPA: Aplicación (caso de uso). Recibe lo que manda el Apps Script de la
 * hoja de Google y lo deja en Pedidly con las mismas reglas que un ERP: alta
 * o actualización por código, existencias como ajuste en el historial, y lo
 * que ya no viene no se borra. Pedidly nunca escribe en la hoja.
 *
 * Sin red ni base: recibe el repositorio por parámetro (se prueba en memoria).
 */

import { enLotes, normalizarProductos, type FilaSincronizacion } from "@/lib/domain/erp";
import { productosDesdeHoja } from "@/lib/domain/sheets";
import { TAMANO_LOTE, type ResumenLote, type ResumenSincronizacion } from "./sincronizar-erp";

export type ResultadoRecepcion = { ok: true; resumen: ResumenSincronizacion } | { ok: false; error: string };

/** Puerto: persistencia de la integración con Sheets. */
export interface IntegracionSheetsRepository {
  /** Empresa dueña de un token activo (por su hash), o null. */
  tenantDelToken(tokenHash: string): Promise<number | null>;
  guardarLote(tenantId: number, filas: FilaSincronizacion[], motivo: string): Promise<ResumenLote>;
  registrarResultado(tenantId: number, resultado: ResultadoRecepcion, momento: Date): Promise<void>;
}

export const MOTIVO_SHEETS = "Sincronización con Google Sheets";

export async function recibirHoja(
  tenantId: number,
  cuerpo: unknown,
  repo: IntegracionSheetsRepository,
  ahora: () => Date = () => new Date(),
): Promise<ResultadoRecepcion> {
  let resultado: ResultadoRecepcion;
  try {
    const hoja = productosDesdeHoja(cuerpo);
    if (!hoja.ok) throw new Error(hoja.error);

    const { filas, descartados } = normalizarProductos(hoja.productos);
    if (filas.length === 0) {
      throw new Error("La hoja no tiene productos con código y nombre. No se cambió nada.");
    }

    const total: ResumenLote = { creados: 0, actualizados: 0, categorias_creadas: 0, stock_ajustados: 0 };
    for (const lote of enLotes(filas, TAMANO_LOTE)) {
      const r = await repo.guardarLote(tenantId, lote, MOTIVO_SHEETS);
      total.creados += r.creados;
      total.actualizados += r.actualizados;
      total.categorias_creadas += r.categorias_creadas;
      total.stock_ajustados += r.stock_ajustados;
    }
    resultado = {
      ok: true,
      resumen: { ...total, recibidos: hoja.productos.length, descartados: descartados.length },
    };
  } catch (e) {
    const texto = e instanceof Error ? e.message : String(e);
    resultado = { ok: false, error: texto.slice(0, 500) || "Error desconocido." };
  }

  await repo.registrarResultado(tenantId, resultado, ahora());
  return resultado;
}
