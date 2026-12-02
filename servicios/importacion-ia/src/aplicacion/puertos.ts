/**
 * CAPA: Puertos.
 *
 * Lo que el caso de uso necesita del mundo exterior, sin decir cómo se hace.
 * Los adaptadores de src/infra los implementan (Gemini, exceljs/mammoth) y
 * los tests usan fakes en memoria.
 */

/** El archivo tal como llegó por HTTP. */
export type ArchivoSubido = { nombre: string; bytes: Uint8Array };

/** El archivo ya convertido a algo que un modelo pueda leer. */
export type ContenidoDocumento =
  | { tipo: "pdf"; base64: string }
  | { tipo: "texto"; texto: string };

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

export interface ModeloIA {
  /** Lanza FallaLectura (límite, ocupado, no configurada) si el proveedor falla. */
  extraer(pedido: PedidoAlModelo): Promise<RespuestaModelo>;
}
