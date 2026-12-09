/**
 * CAPA: Dominio — contrato del servicio.
 *
 * Qué columnas devuelve el servicio para cada tipo de carga. Es el contrato
 * con la app: la app pasa el CSV resultante por su propia validación
 * (lib/importacion/tipos.ts), así que si una columna cambia allá hay que
 * cambiarla acá también. Cada microservicio es dueño de su copia del
 * contrato: no importa código de la app.
 */

export const TIPOS_IMPORTACION = ["usuarios", "productos", "clientes"] as const;
export type TipoImportacion = (typeof TIPOS_IMPORTACION)[number];

export function esTipoImportacion(valor: unknown): valor is TipoImportacion {
  return typeof valor === "string" && (TIPOS_IMPORTACION as readonly string[]).includes(valor);
}

/**
 * "auto": la persona sube el archivo sin decir qué es y el modelo reparte lo
 * que encuentra entre catálogo, clientes y equipo (un Excel puede traer las
 * tres cosas en hojas distintas).
 */
export type TipoLectura = TipoImportacion | "auto";

export function esTipoLectura(valor: unknown): valor is TipoLectura {
  return valor === "auto" || esTipoImportacion(valor);
}

export const UNIDADES = ["unidad", "caja", "saco", "libra", "kg", "litro", "docena"] as const;
export const TIPOS_CLIENTE = ["pulperia", "minimarket", "mayorista", "contratista", "reventa", "otro"] as const;
export const ROLES_IMPORTABLES = ["admin", "vendedor", "despacho", "operador_bodega"] as const;

type DefinicionCarga = {
  /** Columnas del CSV de salida, en orden. */
  columnas: readonly string[];
  /** Máximo de filas por carga. */
  maxFilas: number;
  /** Cómo se nombran en los mensajes ("No encontramos productos"). */
  plural: string;
};

export const CARGAS: Record<TipoImportacion, DefinicionCarga> = {
  usuarios: {
    columnas: ["nombre", "email", "rol", "telefono", "contrasena", "pin"],
    maxFilas: 200,
    plural: "personas del equipo",
  },
  productos: {
    columnas: ["sku", "nombre", "categoria", "unidad_medida", "precio", "costo", "stock", "stock_minimo", "imagen_url"],
    maxFilas: 5000,
    plural: "productos",
  },
  clientes: {
    columnas: [
      "nombre_negocio",
      "nombre_contacto",
      "telefono",
      "direccion",
      "zona",
      "tipo_cliente",
      "vendedor_email",
      "notas",
    ],
    maxFilas: 5000,
    plural: "clientes",
  },
};

/** Lo que el modelo devuelve: filas con todas las columnas como texto, más notas para quien revisa. */
export type Fila = Record<string, string>;
export type LecturaModelo = { filas: Fila[]; avisos: string[] };

/** Lo que devuelve el modelo en modo auto: filas separadas por tipo. */
export type LecturaModeloAuto = { [T in TipoImportacion]: Fila[] } & { avisos: string[] };

/**
 * Fotos sacadas del archivo: id ("img-1") → WEBP en base64. En el CSV, la
 * columna imagen_url de cada producto trae ese id; la app sube cada foto a su
 * almacenamiento y cambia el id por la URL definitiva.
 */
export type ImagenesLeidas = Record<string, string>;

/** Respuesta del servicio (misma forma que espera la app). */
export type ResultadoLectura =
  | { ok: true; csv: string; avisos: string[]; total: number; imagenes: ImagenesLeidas }
  | { ok: false; error: string };

/** Una parte de la lectura automática: qué tipo es, su CSV y cuántas filas trae. */
export type CargaLeida = { tipo: TipoImportacion; csv: string; total: number };

export type ResultadoLecturaAuto =
  | { ok: true; cargas: CargaLeida[]; avisos: string[]; imagenes: ImagenesLeidas }
  | { ok: false; error: string };
