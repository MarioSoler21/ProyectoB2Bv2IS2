/**
 * CAPA: Adaptador — implementa ModeloIA con Google Gemini.
 *
 * Es el único archivo del sistema que conoce el SDK de Google y la clave.
 * Cambiar de proveedor = escribir otro adaptador con la misma interfaz.
 */

import { ApiError, GoogleGenAI, type Part } from "@google/genai";

import { FallaLectura } from "../dominio/errores.ts";
import type { ContenidoDocumento, ModeloIA, PedidoAlModelo, RespuestaModelo } from "../aplicacion/puertos.ts";

/**
 * Modelos en orden de preferencia. El plan gratis devuelve 503 ("high
 * demand") o 429 seguido: si uno está saturado se reintenta y se pasa al
 * siguiente.
 */
export const MODELOS_POR_DEFECTO = ["gemini-2.5-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"];
const ESPERAS_MS = [0, 2500];

type ConfigGemini = { apiKey: string; modelos?: string[] };

const saturado = (e: unknown): e is ApiError =>
  e instanceof ApiError && (e.status === 503 || e.status === 500 || e.status === 429);

function aParte(contenido: ContenidoDocumento): Part {
  if (contenido.tipo === "pdf") return { inlineData: { mimeType: "application/pdf", data: contenido.base64 } };
  return { text: `<documento>\n${contenido.texto}\n</documento>` };
}

/** Traduce los errores del proveedor a fallas del dominio. */
function traducir(e: unknown): unknown {
  if (!(e instanceof ApiError)) return e;
  if (e.status === 401 || e.status === 403 || e.status === 404) return new FallaLectura("no_configurada");
  if (e.status === 429) return new FallaLectura("limite");
  if (e.status >= 500) return new FallaLectura("ocupado");
  if (e.status === 400) return new FallaLectura("archivo_ilegible");
  return e;
}

export function modeloGemini({ apiKey, modelos = MODELOS_POR_DEFECTO }: ConfigGemini): ModeloIA {
  // v1beta: el modo JSON con esquema no está habilitado en v1.
  const cliente = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });

  /** Prueba cada modelo (con un reintento) hasta que uno responda. */
  async function generar(pedido: PedidoAlModelo) {
    let ultimo: unknown;
    for (const model of modelos) {
      for (const espera of ESPERAS_MS) {
        if (espera) await new Promise((r) => setTimeout(r, espera));
        try {
          return await cliente.models.generateContent({
            model,
            contents: [
              {
                role: "user",
                parts: [aParte(pedido.contenido), { text: `Archivo: ${pedido.nombreArchivo}. Extrae todas las filas.` }],
              },
            ],
            config: {
              systemInstruction: pedido.instrucciones,
              responseMimeType: "application/json",
              responseJsonSchema: pedido.esquema,
              maxOutputTokens: 65536,
            },
          });
        } catch (e) {
          if (!saturado(e)) throw traducir(e);
          console.warn(`[importacion-ia] ${model} saturado (${e.status}), reintentando`);
          ultimo = e;
          if (e.status === 429) break; // cuota del modelo: pasar al siguiente
        }
      }
    }
    throw traducir(ultimo);
  }

  return {
    async extraer(pedido: PedidoAlModelo): Promise<RespuestaModelo> {
      const respuesta = await generar(pedido);
      const fin = respuesta.candidates?.[0]?.finishReason;
      if (fin === "MAX_TOKENS") return { estado: "max_tokens" };
      if (respuesta.promptFeedback?.blockReason || (fin && fin !== "STOP")) {
        return { estado: "cortada", motivo: String(respuesta.promptFeedback?.blockReason ?? fin) };
      }
      return { estado: "completa", json: respuesta.text ?? "" };
    },
  };
}
