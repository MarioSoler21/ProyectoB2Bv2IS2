import { formatoRtn, totalEnLetras, type TasaIsv } from "@/lib/domain/factura";
import { formatearMoneda } from "@/lib/portal/formato";

/**
 * Factura fiscal en PDF (régimen con CAI). Corre en el navegador; jsPDF se
 * carga recién al generar. Lleva los datos que el reglamento de facturación
 * pide imprimir: emisor con RTN, CAI, número, rango autorizado y fecha límite
 * de emisión, cliente (RTN o consumidor final), detalle, importes exento /
 * exonerado / gravado 15 % y 18 %, ISV, total y total en letras, y la leyenda
 * "Original: Cliente / Copia: Emisor". Revisar con un contador.
 */

export type FacturaPdf = {
  numeroFiscal: string;
  fecha: string;
  estado: string;
  cai: string;
  rangoTexto: string;
  fechaLimite: string;
  emisor: {
    razonSocial: string | null;
    nombreComercial: string;
    rtn: string | null;
    direccion: string | null;
    telefono: string | null;
    correo: string | null;
  };
  cliente: string;
  clienteRtn: string | null;
  clienteDireccion: string | null;
  condicionPago: string | null;
  numeroPedido: number | null;
  ordenCompraExenta: string | null;
  constanciaExonerado: string | null;
  registroSag: string | null;
  lineas: { descripcion: string; cantidad: number; precioBase: number; importe: number; tasa: TasaIsv }[];
  subtotal: number;
  exento: number;
  exonerado: number;
  gravado15: number;
  gravado18: number;
  isv15: number;
  isv18: number;
  total: number;
};

const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat("es-HN", { timeZone: "America/Tegucigalpa", dateStyle: "long" }).format(new Date(iso));
const fechaCorta = (yyyyMmDd: string) => {
  const [a, m, d] = yyyyMmDd.split("-");
  return `${d}/${m}/${a}`;
};

export async function descargarFacturaPdf(f: FacturaPdf) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const ancho = doc.internal.pageSize.getWidth();
  const margen = 14;
  let y = 16;

  // Emisor
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(f.emisor.razonSocial ?? f.emisor.nombreComercial, margen, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const emisor = [
    f.emisor.razonSocial && f.emisor.nombreComercial !== f.emisor.razonSocial ? f.emisor.nombreComercial : null,
    f.emisor.rtn ? `RTN: ${formatoRtn(f.emisor.rtn)}` : null,
    f.emisor.direccion,
    [f.emisor.telefono && `Tel.: ${f.emisor.telefono}`, f.emisor.correo].filter(Boolean).join(" · ") || null,
  ].filter((l): l is string => Boolean(l));
  for (const linea of emisor) {
    y += 4.5;
    doc.text(linea, margen, y);
  }

  // Recuadro de la factura
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("FACTURA", ancho - margen, 16, { align: "right" });
  doc.setFontSize(11);
  doc.text(`N.º ${f.numeroFiscal}`, ancho - margen, 22, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Fecha: ${fechaLarga(f.fecha)}`, ancho - margen, 27, { align: "right" });
  if (f.estado === "anulada") {
    doc.setTextColor(200, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.text("ANULADA", ancho - margen, 32, { align: "right" });
    doc.setTextColor(0);
    doc.setFont("helvetica", "normal");
  }

  y = Math.max(y, 32) + 6;
  doc.setFontSize(8.5);
  doc.text(`CAI: ${f.cai}`, margen, y);
  y += 4.5;
  doc.text(`Rango autorizado: ${f.rangoTexto}`, margen, y);
  y += 4.5;
  doc.text(`Fecha límite de emisión: ${fechaCorta(f.fechaLimite)}`, margen, y);

  // Cliente
  y += 7;
  doc.setDrawColor(200);
  doc.line(margen, y - 3.5, ancho - margen, y - 3.5);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("Cliente:", margen, y);
  doc.setFont("helvetica", "normal");
  doc.text(f.cliente || "Consumidor final", margen + 16, y);
  y += 4.5;
  doc.text(`RTN: ${f.clienteRtn ? formatoRtn(f.clienteRtn) : "Consumidor final"}`, margen, y);
  if (f.clienteDireccion) {
    y += 4.5;
    doc.text(`Dirección: ${f.clienteDireccion}`, margen, y, { maxWidth: ancho - 2 * margen });
  }
  const extra = [
    f.condicionPago ? `Condición: ${f.condicionPago === "credito" ? "Crédito" : "Contado"}` : null,
    f.numeroPedido ? `Pedido #${f.numeroPedido}` : null,
  ].filter(Boolean);
  if (extra.length) {
    y += 4.5;
    doc.text(extra.join(" · "), margen, y);
  }
  y += 4.5;
  doc.text(`N.º orden de compra exenta: ${f.ordenCompraExenta ?? ""}`, margen, y);
  y += 4.5;
  doc.text(`N.º constancia de registro de exonerado: ${f.constanciaExonerado ?? ""}`, margen, y);
  y += 4.5;
  doc.text(`N.º registro de la SAG: ${f.registroSag ?? ""}`, margen, y);

  // Detalle
  autoTable(doc, {
    startY: y + 4,
    head: [["Cant.", "Descripción", "ISV", "Precio unit.", "Importe"]],
    body: f.lineas.map((l) => [
      new Intl.NumberFormat("es-HN", { maximumFractionDigits: 2 }).format(l.cantidad),
      l.descripcion,
      l.tasa === 0 ? "E" : `${l.tasa}%`,
      formatearMoneda(l.precioBase),
      formatearMoneda(l.importe),
    ]),
    headStyles: { fillColor: [30, 41, 59] },
    styles: { fontSize: 8.5 },
    columnStyles: { 0: { halign: "right", cellWidth: 16 }, 2: { cellWidth: 14 }, 3: { halign: "right" }, 4: { halign: "right" } },
    margin: { left: margen, right: margen },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

  // Totales
  const filas: [string, number][] = [
    ["Importe exonerado", f.exonerado],
    ["Importe exento", f.exento],
    ["Importe gravado 15 %", f.gravado15],
    ["Importe gravado 18 %", f.gravado18],
    ["ISV 15 %", f.isv15],
    ["ISV 18 %", f.isv18],
  ];
  autoTable(doc, {
    startY: y,
    body: [...filas.map(([k, v]) => [k, formatearMoneda(v)]), ["TOTAL A PAGAR", formatearMoneda(f.total)]],
    theme: "plain",
    styles: { fontSize: 9, cellPadding: 1 },
    columnStyles: { 0: { halign: "right" }, 1: { halign: "right", cellWidth: 32 } },
    margin: { left: ancho / 2, right: margen },
    didParseCell: (d) => {
      if (d.row.index === filas.length) d.cell.styles.fontStyle = "bold";
    },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  doc.setFontSize(9);
  doc.text(`Son: ${totalEnLetras(f.total)}`, margen, y, { maxWidth: ancho - 2 * margen });
  y += 10;
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text("Original: Cliente · Copia: Emisor", ancho / 2, y, { align: "center" });
  doc.setTextColor(0);

  doc.save(`factura-${f.numeroFiscal}.pdf`);
}
