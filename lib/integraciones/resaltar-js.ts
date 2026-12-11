/**
 * Resaltado de sintaxis mínimo para el código de Apps Script que se muestra
 * en Admin → Integraciones (JavaScript simple: comentarios, textos, números,
 * palabras clave, funciones y los servicios de Google). Sin dependencias: no
 * vale la pena una librería para un solo bloque de código.
 */

export type TipoToken =
  | "comentario"
  | "texto"
  | "numero"
  | "clave"
  | "funcion"
  | "servicio"
  | "constante"
  | "plano";

export type Token = { tipo: TipoToken; valor: string };

const CLAVES = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while", "new",
  "throw", "try", "catch", "true", "false", "null", "undefined", "typeof", "this",
]);

/** Servicios de Google Apps Script y objetos globales de JavaScript. */
const SERVICIOS = new Set([
  "SpreadsheetApp", "UrlFetchApp", "PropertiesService", "ScriptApp", "Logger",
  "JSON", "Date", "Number", "String", "Error", "Math",
]);

const PATRON =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(\d[\d_]*(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)/g;

/** Parte el código en tokens; al unir todos los `valor` sale el código original. */
export function tokenizarJs(codigo: string): Token[] {
  const tokens: Token[] = [];
  let ultimo = 0;
  for (const m of codigo.matchAll(PATRON)) {
    const inicio = m.index;
    if (inicio > ultimo) agregar(tokens, "plano", codigo.slice(ultimo, inicio));
    const [texto, comentario, cadena, numero, ident] = m;
    let tipo: TipoToken = "plano";
    if (comentario) tipo = "comentario";
    else if (cadena) tipo = "texto";
    else if (numero) tipo = "numero";
    else if (ident) {
      if (CLAVES.has(ident)) tipo = "clave";
      else if (SERVICIOS.has(ident)) tipo = "servicio";
      else if (/^[A-Z][A-Z0-9_]+$/.test(ident)) tipo = "constante";
      else if (/^\s*\(/.test(codigo.slice(inicio + texto.length))) tipo = "funcion";
    }
    agregar(tokens, tipo, texto);
    ultimo = inicio + texto.length;
  }
  if (ultimo < codigo.length) agregar(tokens, "plano", codigo.slice(ultimo));
  return tokens;
}

/** Junta texto plano seguido para no llenar la página de etiquetas. */
function agregar(tokens: Token[], tipo: TipoToken, valor: string) {
  const previo = tokens.at(-1);
  if (tipo === "plano" && previo?.tipo === "plano") previo.valor += valor;
  else tokens.push({ tipo, valor });
}
