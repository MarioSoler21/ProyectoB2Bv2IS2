import { TASA_LABEL, totalEnLetras, type TasaIsv } from "@/lib/domain/factura";
import { formatearMoneda } from "@/lib/portal/formato";

type Linea = { descripcion: string; cantidad: number; precioBase: number; importe: number; tasa: TasaIsv };
type Totales = {
  exonerado: number;
  exento: number;
  gravado15: number;
  gravado18: number;
  isv15: number;
  isv18: number;
  total: number;
};

const cantidad = new Intl.NumberFormat("es-HN", { maximumFractionDigits: 2 });

/** Detalle y totales de una factura (vista previa y factura emitida). */
export function VistaFactura({ lineas, totales }: { lineas: Linea[]; totales: Totales }) {
  const filas: [string, number][] = [
    ["Importe exonerado", totales.exonerado],
    ["Importe exento", totales.exento],
    ["Importe gravado 15 %", totales.gravado15],
    ["Importe gravado 18 %", totales.gravado18],
    ["ISV 15 %", totales.isv15],
    ["ISV 18 %", totales.isv18],
  ];
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-right font-medium">Cant.</th>
              <th className="px-3 py-2 font-medium">Descripción</th>
              <th className="px-3 py-2 font-medium">ISV</th>
              <th className="px-3 py-2 text-right font-medium">Precio unit.</th>
              <th className="px-3 py-2 text-right font-medium">Importe</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {lineas.map((l, i) => (
              <tr key={i}>
                <td className="px-3 py-2 text-right tabular-nums">{cantidad.format(l.cantidad)}</td>
                <td className="px-3 py-2">{l.descripcion}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{TASA_LABEL[l.tasa]}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatearMoneda(l.precioBase)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatearMoneda(l.importe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="ml-auto max-w-xs space-y-1 text-sm">
        {filas.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="tabular-nums">{formatearMoneda(v)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t pt-1 font-semibold">
          <dt>Total a pagar</dt>
          <dd className="tabular-nums">{formatearMoneda(totales.total)}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">Son: {totalEnLetras(totales.total)}</p>
    </div>
  );
}
