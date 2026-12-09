/**
 * CAPA: Dominio — errores con significado.
 *
 * Cada falla conocida tiene un código, el mensaje que ve la persona (en
 * español, "tú") y el status HTTP con el que responde el servicio. Las capas
 * de afuera traducen sus errores (Gemini, lectura de archivos) a estos.
 */

export const FALLAS = {
  sin_archivo: { status: 400, mensaje: "Elige un archivo." },
  tipo_invalido: { status: 400, mensaje: "Tipo de carga inválido." },
  muy_pesado: { status: 413, mensaje: "El archivo pesa más de 10 MB. Divídelo en varios." },
  formato_no_soportado: {
    status: 415,
    mensaje: "Formato no soportado. Sube un PDF, Word (.docx), Excel (.xlsx) o CSV.",
  },
  archivo_ilegible: {
    status: 422,
    mensaje: "No pudimos abrir el archivo. Revisa que no esté dañado o protegido con contraseña.",
  },
  sin_texto: { status: 422, mensaje: "No encontramos texto en el archivo." },
  muy_largo: { status: 422, mensaje: "El archivo es demasiado grande para leerlo de una vez. Divídelo en varios." },
  demasiadas_filas: {
    status: 422,
    mensaje: "El archivo tiene demasiadas filas para leerlo de una vez. Divídelo en varios.",
  },
  respuesta_cortada: { status: 422, mensaje: "La IA no pudo procesar este archivo. Usa la plantilla CSV." },
  respuesta_invalida: {
    status: 502,
    mensaje: "No pudimos leer el archivo. Intenta de nuevo o usa la plantilla CSV.",
  },
  no_configurada: {
    status: 503,
    mensaje: "La lectura con IA no está configurada en el servidor. Avísale al equipo de Pedidly.",
  },
  limite: {
    status: 429,
    mensaje: "Llegamos al límite de uso de la IA por ahora. Intenta de nuevo en unos minutos.",
  },
  ocupado: { status: 503, mensaje: "El servicio de IA está ocupado. Intenta de nuevo en un minuto." },
} as const;

export type CodigoFalla = keyof typeof FALLAS;

export class FallaLectura extends Error {
  readonly codigo: CodigoFalla;
  readonly status: number;

  constructor(codigo: CodigoFalla, mensaje: string = FALLAS[codigo].mensaje) {
    super(mensaje);
    this.name = "FallaLectura";
    this.codigo = codigo;
    this.status = FALLAS[codigo].status;
  }
}
