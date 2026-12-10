/**
 * Punto de arranque (composition root): lee la configuración, elige los
 * adaptadores, arma la API y la expone con el servidor HTTP de Node.
 * Es el único lugar que sabe qué implementación va detrás de cada puerto.
 */

import { createServer } from "node:http";
import { Readable } from "node:stream";

import type { ModeloIA } from "./aplicacion/puertos.ts";
import { FallaLectura } from "./dominio/errores.ts";
import { crearApi } from "./http/api.ts";
import { conversorArchivos } from "./infra/conversor-archivos.ts";
import { modeloGemini } from "./infra/modelo-gemini.ts";
import { procesadorImagenes } from "./infra/procesador-imagenes.ts";

const puerto = Number(process.env.PORT ?? 4010);
const token = process.env.IMPORTACION_IA_TOKEN ?? "";
const apiKey = process.env.GEMINI_API_KEY ?? "";

if (token.length < 16) {
  console.error("[importacion-ia] Falta IMPORTACION_IA_TOKEN (mínimo 16 caracteres). Ver .env.example.");
  process.exit(1);
}

/** Sin clave el servicio igual arranca: responde "no configurada" y /salud lo avisa. */
const sinModelo: ModeloIA = {
  extraer: () => Promise.reject(new FallaLectura("no_configurada")),
};

const modelo = apiKey
  ? modeloGemini({ apiKey, modelos: process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : undefined })
  : sinModelo;

const manejar = crearApi(
  { conversor: conversorArchivos(), modelo, imagenes: procesadorImagenes() },
  { token, modeloConfigurado: Boolean(apiKey) });

/**
 * Rutas que atiende la API. La URL interna se arma solo con estos valores
 * fijos, nunca con lo que manda el cliente (evita SSRF). La API no usa
 * parámetros de consulta, así que se descartan.
 */
const RUTAS = ["/salud", "/v1/lecturas"] as const;

function rutaConocida(url: string | undefined): string {
  const pathname = (url ?? "/").split("?")[0];
  return RUTAS.find((ruta) => ruta === pathname) ?? "/no-encontrada";
}

const servidor = createServer(async (req, res) => {
  try {
    const request = new Request(`http://localhost${rutaConocida(req.url)}`, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : (Readable.toWeb(req) as ReadableStream),
      duplex: "half",
    } as RequestInit);
    const respuesta = await manejar(request);
    res.writeHead(respuesta.status, Object.fromEntries(respuesta.headers));
    res.end(Buffer.from(await respuesta.arrayBuffer()));
  } catch (e) {
    console.error("[importacion-ia] error no controlado", e);
    if (!res.headersSent) res.writeHead(500, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: false, error: "Error interno." }));
  }
});

servidor.listen(puerto, () => {
  console.log(`[importacion-ia] escuchando en http://localhost:${puerto} (modelo ${apiKey ? "configurado" : "SIN CLAVE"})`);
});
