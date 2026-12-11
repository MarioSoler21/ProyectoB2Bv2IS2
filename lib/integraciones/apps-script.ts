/**
 * Código de Google Apps Script que la distribuidora pega en su hoja
 * (Extensiones → Apps Script). Lee la hoja y se la manda a Pedidly; no
 * modifica nada en la hoja. Se arma con la URL y el token de la empresa.
 *
 * Envíos: al editar la hoja (agrupados: como mucho cada 5 minutos) y una vez
 * por hora aunque no haya cambios. Menú "Pedidly → Enviar ahora" para probar.
 */
export function scriptAppsScript(urlRecepcion: string, token: string): string {
  return `/**
 * Pedidly ← Google Sheets: catálogo e inventario.
 *
 * Este script SOLO LEE la hoja y se la manda a Pedidly. No cambia nada acá.
 *
 * Cómo instalarlo:
 *   1. En la hoja: Extensiones → Apps Script. Borra lo que haya y pega todo esto.
 *   2. Guarda (ícono de disquete).
 *   3. Arriba elige la función "instalar" y toca Ejecutar. Acepta los permisos.
 *   Listo: los cambios llegan a Pedidly en unos minutos y además cada hora.
 *
 * La primera fila de la hoja tiene que tener los encabezados:
 *   Código | Nombre | Categoría | Unidad | Precio | Existencias | Activo
 * (Código y Nombre son obligatorios; el resto es opcional.)
 */

// ─────────────────────────────────────────────────────────────
// 1. TUS DATOS DE CONEXIÓN (ya vienen listos: no los cambies)
// ─────────────────────────────────────────────────────────────
const PEDIDLY_URL = ${JSON.stringify(urlRecepcion)};
const PEDIDLY_TOKEN = ${JSON.stringify(token)}; // Secreto: no compartas este script.
const PESTANA = ""; // Nombre de la pestaña con los productos. Vacío = la primera.

// ─────────────────────────────────────────────────────────────
// 2. ENVIAR LA HOJA A PEDIDLY
// ─────────────────────────────────────────────────────────────
/** Manda toda la hoja a Pedidly y muestra el resultado en el registro. */
function enviarAPedidly() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = PESTANA ? libro.getSheetByName(PESTANA) : libro.getSheets()[0];
  if (!hoja) throw new Error("No encontré la pestaña " + PESTANA);

  const valores = hoja.getDataRange().getValues();
  const encabezados = valores[0] || [];
  const filas = valores.slice(1).filter(function (fila) {
    return fila.some(function (celda) { return celda !== ""; });
  });

  const respuesta = UrlFetchApp.fetch(PEDIDLY_URL, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + PEDIDLY_TOKEN },
    payload: JSON.stringify({ encabezados: encabezados, filas: filas }),
    muteHttpExceptions: true,
  });

  const props = PropertiesService.getScriptProperties();
  props.setProperty("ultimo_envio", String(Date.now()));
  props.deleteProperty("pendiente");

  const codigo = respuesta.getResponseCode();
  if (codigo !== 200) {
    throw new Error("Pedidly respondió " + codigo + ": " + respuesta.getContentText());
  }
  Logger.log(respuesta.getContentText());
}

// ─────────────────────────────────────────────────────────────
// 3. ENVÍOS AUTOMÁTICOS (cuando editas y cada hora)
// ─────────────────────────────────────────────────────────────
/** Al editar: solo marca que hay cambios (el envío lo hace revisarCambios). */
function marcarCambios() {
  PropertiesService.getScriptProperties().setProperty("pendiente", "1");
}

/** Cada 5 minutos: envía si hubo cambios o si pasó una hora del último envío. */
function revisarCambios() {
  const props = PropertiesService.getScriptProperties();
  const ultimo = Number(props.getProperty("ultimo_envio") || 0);
  const pasoUnaHora = Date.now() - ultimo > 60 * 60 * 1000;
  if (props.getProperty("pendiente") || pasoUnaHora) enviarAPedidly();
}

// ─────────────────────────────────────────────────────────────
// 4. INSTALAR: ejecuta esta función UNA sola vez
// ─────────────────────────────────────────────────────────────
/** Ejecutar UNA vez: crea los disparadores y hace el primer envío. */
function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.newTrigger("marcarCambios").forSpreadsheet(libro).onEdit().create();
  ScriptApp.newTrigger("revisarCambios").timeBased().everyMinutes(5).create();
  enviarAPedidly();
}

// ─────────────────────────────────────────────────────────────
// 5. MENÚ «Pedidly» EN LA HOJA (para enviar a mano)
// ─────────────────────────────────────────────────────────────
/** Menú en la hoja para enviar a mano. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Pedidly").addItem("Enviar ahora", "enviarAPedidly").addToUi();
}
`;
}
