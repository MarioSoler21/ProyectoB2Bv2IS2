/**
 * CAPA: Aplicación (caso de uso). Trae del ERP de una empresa el catálogo y
 * las existencias y los deja en Pedidly. Solo lectura: nunca escribe en el
 * ERP. Recibe los puertos por parámetro (sin red ni base): se prueba en
 * memoria.
 *
 * Reglas: el ERP manda. Se crean o actualizan productos por SKU y el stock
 * queda igual al del ERP con un ajuste en el historial de inventario. Los
 * productos que ya no vienen del ERP no se borran (pueden tener pedidos).
 */

import {
  NOMBRE_ERP,
  enLotes,
  normalizarProductos,
  type FilaSincronizacion,
  type ProductoErp,
  type ProveedorErp,
} from "@/lib/domain/erp";

/** Puerto: un ERP conectado, de solo lectura. */
export interface ConectorErp {
  /** Comprueba credenciales y acceso; devuelve una descripción corta (ej. la compañía). */
  probar(): Promise<string>;
  /** Todos los artículos vendibles con sus existencias. */
  productos(): Promise<ProductoErp[]>;
}

/** Conexión tal como está guardada (credenciales todavía cifradas). */
export type ConexionGuardada = {
  tenantId: number;
  proveedor: ProveedorErp;
  config: Record<string, unknown>;
  credenciales: string;
};

export type ResumenLote = {
  creados: number;
  actualizados: number;
  categorias_creadas: number;
  stock_ajustados: number;
};

export type ResumenSincronizacion = ResumenLote & { recibidos: number; descartados: number };

export type ResultadoSincronizacion =
  | { ok: true; resumen: ResumenSincronizacion }
  | { ok: false; error: string };

/** Puerto: persistencia de la integración. */
export interface IntegracionErpRepository {
  /** Conexiones activas de empresas activas, la menos reciente primero. */
  conexionesActivas(): Promise<ConexionGuardada[]>;
  guardarLote(tenantId: number, filas: FilaSincronizacion[], motivo: string): Promise<ResumenLote>;
  registrarResultado(tenantId: number, resultado: ResultadoSincronizacion, momento: Date): Promise<void>;
}

export type DependenciasSincronizacion = {
  repo: IntegracionErpRepository;
  /** Descifra las credenciales y arma el conector del ERP que corresponda. */
  abrir: (conexion: ConexionGuardada) => ConectorErp;
  ahora?: () => Date;
};

/** Filas por transacción en la base. */
export const TAMANO_LOTE = 500;

function mensajeDeError(e: unknown): string {
  const texto = e instanceof Error ? e.message : String(e);
  return texto.slice(0, 500) || "Error desconocido.";
}

export async function sincronizarConexion(
  conexion: ConexionGuardada,
  deps: DependenciasSincronizacion,
): Promise<ResultadoSincronizacion> {
  const ahora = deps.ahora ?? (() => new Date());
  let resultado: ResultadoSincronizacion;
  try {
    const productos = await deps.abrir(conexion).productos();
    const { filas, descartados } = normalizarProductos(productos);
    if (filas.length === 0) {
      throw new Error("El ERP no devolvió artículos vendibles con código y nombre. No se cambió nada.");
    }

    const motivo = `Sincronización con ${NOMBRE_ERP[conexion.proveedor]}`;
    const total: ResumenLote = { creados: 0, actualizados: 0, categorias_creadas: 0, stock_ajustados: 0 };
    for (const lote of enLotes(filas, TAMANO_LOTE)) {
      const r = await deps.repo.guardarLote(conexion.tenantId, lote, motivo);
      total.creados += r.creados;
      total.actualizados += r.actualizados;
      total.categorias_creadas += r.categorias_creadas;
      total.stock_ajustados += r.stock_ajustados;
    }
    resultado = { ok: true, resumen: { ...total, recibidos: productos.length, descartados: descartados.length } };
  } catch (e) {
    resultado = { ok: false, error: mensajeDeError(e) };
  }

  await deps.repo.registrarResultado(conexion.tenantId, resultado, ahora());
  return resultado;
}

export type ResumenCorrida = { empresas: number; correctas: number; fallidas: number; pendientes: number };

/**
 * Sincroniza todas las empresas conectadas, una por una. Si una falla, sigue
 * con las demás. Deja de empezar empresas nuevas al pasar `presupuestoMs`
 * (las que quedan pendientes van primero en la próxima corrida).
 */
export async function sincronizarTodas(
  deps: DependenciasSincronizacion,
  presupuestoMs: number,
  reloj: () => number = Date.now,
): Promise<ResumenCorrida> {
  const inicio = reloj();
  const conexiones = await deps.repo.conexionesActivas();
  const resumen: ResumenCorrida = { empresas: conexiones.length, correctas: 0, fallidas: 0, pendientes: 0 };

  for (const [i, conexion] of conexiones.entries()) {
    if (reloj() - inicio > presupuestoMs) {
      resumen.pendientes = conexiones.length - i;
      break;
    }
    const r = await sincronizarConexion(conexion, deps);
    if (r.ok) resumen.correctas++;
    else resumen.fallidas++;
  }
  return resumen;
}
