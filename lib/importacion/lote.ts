import {
  DEFINICIONES,
  prepararImportacion,
  type FilaDe,
  type TipoImportacion,
} from "./tipos";

/**
 * Varios archivos a la vez: cada archivo aporta una o más lecturas (un Excel
 * puede traer equipo, catálogo y clientes en hojas distintas) y acá se juntan
 * en una sola tabla por tipo, como se va a guardar. Código puro: lo usa la
 * vista previa del navegador y se prueba sin red.
 */

/** Orden en que se guardan: el equipo primero, porque los clientes se asignan a su vendedor por correo. */
export const ORDEN_TIPOS: readonly TipoImportacion[] = ["usuarios", "productos", "clientes"];

/** Un CSV (de plantilla o armado por la IA) y de qué archivo salió. */
export type Lectura = { archivo: string; tipo: TipoImportacion; texto: string };

export type FilaDelLote<T extends TipoImportacion> = {
  /** Identifica la fila (SKU, correo, nombre del negocio): sirve para quitarla de la carga. */
  clave: string;
  archivo: string;
  fila: FilaDe<T>;
};

export type ProblemaDelLote = {
  archivo: string;
  /** 0 = el archivo entero (no se pudo leer como tabla). */
  linea: number;
  mensajes: string[];
  valores: Record<string, string>;
};

export type GrupoDelLote<T extends TipoImportacion> = {
  tipo: T;
  filas: FilaDelLote<T>[];
  problemas: ProblemaDelLote[];
  /** Filas que estaban en más de un archivo: queda la del último. */
  repetidas: number;
  /** Si pasa el máximo por carga, no se puede guardar. */
  excede: string | null;
};

export type Lote = { [T in TipoImportacion]?: GrupoDelLote<T> };

function combinarTipo<T extends TipoImportacion>(tipo: T, lecturas: readonly Lectura[]): GrupoDelLote<T> {
  const def = DEFINICIONES[tipo];
  const porClave = new Map<string, FilaDelLote<T>>();
  const problemas: ProblemaDelLote[] = [];
  let repetidas = 0;

  for (const { archivo, texto } of lecturas) {
    const prep = prepararImportacion(tipo, texto);
    if (prep.errorGeneral || prep.columnasFaltantes.length > 0) {
      const motivo = prep.errorGeneral ?? `Faltan columnas obligatorias: ${prep.columnasFaltantes.join(", ")}`;
      problemas.push({ archivo, linea: 0, mensajes: [motivo], valores: {} });
      continue;
    }
    for (const e of prep.errores) problemas.push({ archivo, ...e });
    for (const fila of prep.filas) {
      const clave = (def.clave as (f: FilaDe<T>) => string)(fila);
      if (porClave.has(clave)) {
        repetidas++;
        porClave.delete(clave); // la del último archivo queda, en su propio lugar
      }
      porClave.set(clave, { clave, archivo, fila });
    }
  }

  const filas = [...porClave.values()];
  const excede =
    filas.length > def.maxFilas
      ? `Son ${filas.length.toLocaleString("es-HN")} filas; el máximo por carga es ${def.maxFilas.toLocaleString("es-HN")}.`
      : null;

  return { tipo, filas, problemas, repetidas, excede };
}

export function combinarLecturas(lecturas: readonly Lectura[]): Lote {
  const lote: Record<string, GrupoDelLote<TipoImportacion>> = {};
  for (const tipo of ORDEN_TIPOS) {
    const propias = lecturas.filter((l) => l.tipo === tipo);
    if (propias.length > 0) lote[tipo] = combinarTipo(tipo, propias);
  }
  return lote as Lote;
}

/** Las filas que se mandan a guardar: todas menos las que la persona quitó. */
export function filasParaGuardar<T extends TipoImportacion>(
  grupo: GrupoDelLote<T>,
  quitadas: ReadonlySet<string>,
): FilaDe<T>[] {
  return grupo.filas.filter((f) => !quitadas.has(f.clave)).map((f) => f.fila);
}
