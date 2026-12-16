import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { exigirPermiso } from "@/lib/auth/acceso";
import { facturaCompleta } from "@/lib/data/facturacion";
import { formatoRtn } from "@/lib/domain/factura";

import { AnularFactura, DescargarPdf } from "../formularios";
import { VistaFactura } from "../vista-factura";

const fecha = new Intl.DateTimeFormat("es-HN", { timeZone: "America/Tegucigalpa", dateStyle: "long", timeStyle: "short" });

export default async function FacturaPage({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await exigirPermiso("facturar");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const f = await facturaCompleta(Number(sesion.id), id);
  if (!f) notFound();

  const anulada = f.estado === "anulada";
  const datos: [string, string | null][] = [
    ["Cliente", f.cliente],
    ["RTN del cliente", f.clienteRtn ? formatoRtn(f.clienteRtn) : "Consumidor final"],
    ["Dirección", f.clienteDireccion],
    ["Condición", f.condicionPago ? (f.condicionPago === "credito" ? "Crédito" : "Contado") : null],
    ["Pedido", f.numeroPedido ? `#${f.numeroPedido}` : null],
    ["Constancia de exonerado", f.constanciaExonerado],
    ["Orden de compra exenta", f.ordenCompraExenta],
    ["Registro SAG", f.registroSag],
  ];

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <Link href="/facturas" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Facturas
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-semibold text-foreground">{f.numeroFiscal}</h1>
          <p className="text-sm text-muted-foreground">Emitida el {fecha.format(new Date(f.fecha))}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DescargarPdf factura={f} />
          {!anulada && <AnularFactura id={f.id} numero={f.numeroFiscal} />}
        </div>
      </div>

      {anulada && (
        <p className="mb-6 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Factura anulada{f.anuladaAt ? ` el ${fecha.format(new Date(f.anuladaAt))}` : ""}
          {f.motivoAnulacion ? `: ${f.motivoAnulacion}` : "."}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <VistaFactura lineas={f.lineas} totales={f} />
        <aside className="space-y-4 text-sm">
          <dl className="space-y-2 rounded-xl p-4 ring-1 ring-foreground/10">
            {datos
              .filter((d): d is [string, string] => Boolean(d[1]))
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          <dl className="space-y-2 rounded-xl p-4 text-xs ring-1 ring-foreground/10">
            <div>
              <dt className="text-muted-foreground">CAI</dt>
              <dd className="break-all font-mono">{f.cai}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Rango autorizado</dt>
              <dd className="font-mono">{f.rangoTexto}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Fecha límite de emisión</dt>
              <dd>{f.fechaLimite.split("-").reverse().join("/")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Emisor</dt>
              <dd>
                {f.emisor.razonSocial ?? f.emisor.nombreComercial}
                {f.emisor.rtn ? ` · RTN ${formatoRtn(f.emisor.rtn)}` : ""}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </main>
  );
}
