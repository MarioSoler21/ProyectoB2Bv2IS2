/**
 * CAPA: Dominio. Factura fiscal de Honduras (régimen con CAI): cálculo de
 * ISV, número fiscal, validación de CAI y RTN, estado del rango autorizado y
 * total en letras. Sin base de datos: se prueba en memoria.
 *
 * El cálculo y los datos del documento no dependen de cómo se emite: hoy con
 * CAI (rango autorizado por el SAR); cuando el SAR publique los formatos de la
 * factura electrónica (desde 2027, por etapas), cambia el emisor, no esto.
 * Ver lib/aplicacion/emitir-factura.ts (puerto EmisorFiscal).
 *
 * Revisar con un contador antes de usar con clientes reales.
 */

export const TASAS_ISV = [15, 18, 0] as const;
export type TasaIsv = (typeof TASAS_ISV)[number];

export const TASA_LABEL: Record<TasaIsv, string> = {
  15: "Gravado 15 %",
  18: "Gravado 18 %",
  0: "Exento",
};

export function esTasaIsv(valor: unknown): valor is TasaIsv {
  return (TASAS_ISV as readonly unknown[]).includes(valor);
}

/** Tipo de documento fiscal 01 = factura. */
export const TIPO_FACTURA = "01";

const centavos = (v: number) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------------------
// Identificadores

/** CAI: 6 grupos hexadecimales (5 de 6 y uno de 2), 37 caracteres con guiones. */
export function normalizarCai(texto: string): string | null {
  const limpio = texto.trim().toUpperCase().replace(/\s+/g, "");
  return /^[0-9A-F]{6}(-[0-9A-F]{6}){4}-[0-9A-F]{2}$/.test(limpio) ? limpio : null;
}

/** RTN: 14 dígitos (se aceptan guiones y espacios al escribirlo). */
export function normalizarRtn(texto: string | null | undefined): string | null {
  if (!texto) return null;
  const digitos = texto.replace(/[\s-]/g, "");
  return /^\d{14}$/.test(digitos) ? digitos : null;
}

/** "0801-1990-12345" a partir de 14 dígitos, para mostrar. */
export function formatoRtn(rtn: string): string {
  return /^\d{14}$/.test(rtn) ? `${rtn.slice(0, 4)}-${rtn.slice(4, 8)}-${rtn.slice(8)}` : rtn;
}

/** Establecimiento y punto de emisión: 3 dígitos. */
export function normalizarCodigo3(texto: string): string | null {
  const t = texto.trim();
  return /^\d{1,3}$/.test(t) ? t.padStart(3, "0") : null;
}

/** Número fiscal 000-001-01-00000001 (establecimiento-punto-tipo-correlativo). */
export function numeroFiscal(establecimiento: string, puntoEmision: string, correlativo: number, tipo = TIPO_FACTURA): string {
  return `${establecimiento}-${puntoEmision}-${tipo}-${String(correlativo).padStart(8, "0")}`;
}

// ---------------------------------------------------------------------------
// Rango autorizado

export type RangoCai = {
  cai: string;
  establecimiento: string;
  puntoEmision: string;
  desde: number;
  hasta: number;
  /** Próximo correlativo a usar. */
  siguiente: number;
  /** Último día en que se puede emitir (AAAA-MM-DD). */
  fechaLimite: string;
  activo: boolean;
};

export type EstadoRango = "vigente" | "por_agotarse" | "agotado" | "vencido" | "inactivo";

/** Avisa cuando queda este porcentaje del rango o menos. */
export const AVISO_RANGO = 0.1;

export function estadoRango(rango: RangoCai, hoy: string): EstadoRango {
  if (!rango.activo) return "inactivo";
  if (hoy > rango.fechaLimite) return "vencido";
  if (rango.siguiente > rango.hasta) return "agotado";
  const total = rango.hasta - rango.desde + 1;
  const quedan = rango.hasta - rango.siguiente + 1;
  return quedan <= Math.max(1, Math.floor(total * AVISO_RANGO)) ? "por_agotarse" : "vigente";
}

export function validarRango(r: { desde: number; hasta: number; fechaLimite: string }, hoy: string): string | null {
  if (!Number.isInteger(r.desde) || !Number.isInteger(r.hasta) || r.desde < 1) return "El rango tiene que ser de números enteros desde 1.";
  if (r.hasta < r.desde) return "El final del rango no puede ser menor que el inicio.";
  if (r.hasta > 99_999_999) return "El correlativo tiene como máximo 8 dígitos.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.fechaLimite)) return "Fecha límite inválida.";
  if (r.fechaLimite < hoy) return "La fecha límite de emisión ya pasó.";
  return null;
}

// ---------------------------------------------------------------------------
// Cálculo

export type LineaFactura = {
  descripcion: string;
  cantidad: number;
  /** Precio unitario tal como está en el pedido. */
  precioUnitario: number;
  tasa: TasaIsv;
};

export type LineaCalculada = LineaFactura & {
  /** Precio unitario sin ISV. */
  precioBase: number;
  /** Importe sin ISV. */
  importe: number;
};

export type TotalesFactura = {
  exento: number;
  exonerado: number;
  gravado15: number;
  gravado18: number;
  isv15: number;
  isv18: number;
  /** Suma de importes sin ISV. */
  subtotal: number;
  total: number;
};

/**
 * Calcula los importes de la factura.
 * - preciosIncluyenIsv: el precio del pedido ya trae el ISV (se separa).
 * - exonerado: el cliente presenta constancia de exoneración; lo gravado pasa
 *   a "importe exonerado" y no lleva ISV.
 */
export function calcularFactura(
  lineas: readonly LineaFactura[],
  opciones: { preciosIncluyenIsv: boolean; exonerado: boolean },
): { lineas: LineaCalculada[]; totales: TotalesFactura } {
  const calculadas = lineas.map((l): LineaCalculada => {
    const divisor = opciones.preciosIncluyenIsv && l.tasa > 0 ? 1 + l.tasa / 100 : 1;
    const precioBase = l.precioUnitario / divisor;
    return { ...l, precioBase: centavos(precioBase), importe: centavos(precioBase * l.cantidad) };
  });

  const suma = (filtro: (l: LineaCalculada) => boolean) =>
    centavos(calculadas.filter(filtro).reduce((s, l) => s + l.importe, 0));

  const exento = suma((l) => l.tasa === 0);
  const g15 = suma((l) => l.tasa === 15);
  const g18 = suma((l) => l.tasa === 18);

  const exonerado = opciones.exonerado ? centavos(g15 + g18) : 0;
  const gravado15 = opciones.exonerado ? 0 : g15;
  const gravado18 = opciones.exonerado ? 0 : g18;
  const isv15 = centavos(gravado15 * 0.15);
  const isv18 = centavos(gravado18 * 0.18);
  const subtotal = centavos(exento + g15 + g18);

  return {
    lineas: calculadas,
    totales: {
      exento,
      exonerado,
      gravado15,
      gravado18,
      isv15,
      isv18,
      subtotal,
      total: centavos(subtotal + isv15 + isv18),
    },
  };
}

// ---------------------------------------------------------------------------
// Total en letras

const UNIDADES = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE", "DIEZ",
  "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE", "VEINTE",
  "VEINTIUNO", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO", "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
const DECENAS = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
const CENTENAS = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS",
  "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];

function menorQueMil(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "CIEN";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  let texto = CENTENAS[c];
  if (resto > 0) {
    const parte = resto < 30 ? UNIDADES[resto] : `${DECENAS[Math.floor(resto / 10)]}${resto % 10 ? ` Y ${UNIDADES[resto % 10]}` : ""}`;
    texto = texto ? `${texto} ${parte}` : parte;
  }
  return texto;
}

/** "UNO" → "UN" delante de MIL / MILLONES / LEMPIRAS ("VEINTIUNO" → "VEINTIÚN"). */
function apocopar(texto: string): string {
  return texto.replace(/VEINTIUNO$/, "VEINTIÚN").replace(/UNO$/, "UN");
}

export function enteroEnLetras(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999) throw new RangeError("Fuera de rango");
  if (n === 0) return "CERO";
  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const resto = n % 1000;
  const partes: string[] = [];
  if (millones) partes.push(millones === 1 ? "UN MILLÓN" : `${apocopar(menorQueMil(millones))} MILLONES`);
  if (miles) partes.push(miles === 1 ? "MIL" : `${apocopar(menorQueMil(miles))} MIL`);
  if (resto) partes.push(menorQueMil(resto));
  return partes.join(" ");
}

/** 4500.5 → "CUATRO MIL QUINIENTOS LEMPIRAS CON 50/100". */
export function totalEnLetras(monto: number): string {
  const total = centavos(monto);
  const entero = Math.floor(total);
  const cents = Math.round((total - entero) * 100);
  const letras = apocopar(enteroEnLetras(entero));
  const moneda = entero === 1 ? "LEMPIRA" : "LEMPIRAS";
  const conDe = /MILLÓN$|MILLONES$/.test(letras) ? `${letras} DE` : letras;
  return `${conDe} ${moneda} CON ${String(cents).padStart(2, "0")}/100`;
}
