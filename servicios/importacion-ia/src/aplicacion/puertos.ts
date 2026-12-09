/**
 * CAPA: Puertos.
 *
 * Lo que el caso de uso necesita del mundo exterior, sin decir cómo se hace.
 * Los adaptadores de src/infra los implementan (Gemini, exceljs/mammoth) y
 * los tests usan fakes en memoria.
 */

/** El archivo tal como llegó por HTTP. */
export type ArchivoSubido = { nombre: string; bytes: Uint8Array };

/**
 * El archivo ya convertido a algo que un modelo pueda leer. Un texto sacado
 * de Excel o Word trae aparte las fotos que tenía adentro, cada una con la
 * marca ("IMG:1") que quedó en su lugar dentro del texto.
 */
export type ContenidoDocumento =
  | { tipo: "pdf"; base64: string }
  | { tipo: "texto"; texto: string; imagenes?: ReadonlyMap<string, Uint8Array> };

export interface ConversorArchivos {
  /** Lanza FallaLectura si el formato no se soporta o el archivo no se puede abrir. */
  convertir(archivo: ArchivoSubido): Promise<ContenidoDocumento>;
}

export type PedidoAlModelo = {
  instrucciones: string;
  contenido: ContenidoDocumento;
  nombreArchivo: string;
  /** JSON Schema que la respuesta tiene que cumplir. */
  esquema: Record<string, unknown>;
};

export type RespuestaModelo =
  /** Terminó bien: `json` es el texto de la respuesta (todavía sin validar). */
  | { estado: "completa"; json: string }
  /** Se quedó sin espacio de salida: el archivo tiene demasiadas filas. */
  | { estado: "max_tokens" }
  /** El proveedor la bloqueó o la cortó por otro motivo. */
  | { estado: "cortada"; motivo: string };

/**
 * Fotos de producto listas para la app: WEBP, chicas y sin fondo de más.
 * Devuelven null si la foto no se puede leer (formato raro, recuadro vacío).
 */
export interface ProcesadorImagenes {
  /** Una foto que venía adentro del archivo (PNG, JPG, GIF…). */
  normalizar(bytes: Uint8Array): Promise<Uint8Array | null>;
  /** Recorta de una página del PDF el recuadro dado (escala 0–1000). */
  recortarPagina(
    pdf: Uint8Array,
    pagina: number,
    caja: { ymin: number; xmin: number; ymax: number; xmax: number },
  ): Promise<Uint8Array | null>;
}

export interface ModeloIA {
  /** Lanza FallaLectura (límite, ocupado, no configurada) si el proveedor falla. */
  extraer(pedido: PedidoAlModelo): Promise<RespuestaModelo>;
}
