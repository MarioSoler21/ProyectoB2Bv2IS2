import Link from "next/link";
import { Settings } from "lucide-react";

import { BuscadorUrl } from "@/components/buscador-url";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { exigirPermiso } from "@/lib/auth/acceso";
import { listarFacturas, rangosCai } from "@/lib/data/facturacion";
import { estadoRango, formatoRtn } from "@/lib/domain/factura";
import { formatearMoneda } from "@/lib/portal/formato";

const fecha = new Intl.DateTimeFormat("es-HN", { timeZone: "America/Tegucigalpa", dateStyle: "medium" });
const hoyHn = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa" }).format(new Date());

export default async function FacturasPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sesion = await exigirPermiso("facturar");
  const { q = "" } = await searchParams;
  const tenantId = Number(sesion.id);
  const [facturas, rangos] = await Promise.all([listarFacturas(tenantId, q), rangosCai(tenantId)]);

  const hoy = hoyHn();
  const usables = (rangos ?? []).filter((r) => ["vigente", "por_agotarse"].includes(estadoRango(r, hoy)));
  const avisos = (rangos ?? []).filter((r) => r.activo && estadoRango(r, hoy) !== "vigente");

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-foreground">Facturas</h1>
          <p className="text-sm text-muted-foreground">
            Factura fiscal con CAI. Se emite desde Despacho, en un pedido despachado o entregado.
          </p>
        </div>
        <Link href="/facturas/configuracion" className={buttonVariants({ variant: "outline" })}>
          <Settings className="size-4" />
          Configurar facturación
        </Link>
      </div>

      {facturas === null || rangos === null ? (
        <p className="rounded-xl p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
          Falta aplicar la migración de facturación en la base de datos.
        </p>
      ) : (
        <>
          {usables.length === 0 && (
            <p className="mb-4 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
              No hay un rango de CAI vigente para facturar.{" "}
              <Link href="/facturas/configuracion" className="font-medium underline">
                Agrega el rango que te autorizó el SAR
              </Link>
              .
            </p>
          )}
          {avisos.map((r) => (
            <p key={r.id} className="mb-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
              El rango {r.establecimiento}-{r.puntoEmision} (CAI …{r.cai.slice(-9)}){" "}
              {
                {
                  por_agotarse: `está por agotarse: quedan ${r.hasta - r.siguiente + 1} facturas.`,
                  agotado: "ya se usó completo.",
                  vencido: "pasó su fecha límite de emisión.",
                  vigente: "",
                  inactivo: "",
                }[estadoRango(r, hoy)]
              }{" "}
              Pide un CAI nuevo al SAR con tiempo.
            </p>
          ))}

          <BuscadorUrl placeholder="Buscar por número, cliente o RTN" etiqueta="Buscar facturas" className="mb-4 max-w-md" />

          {facturas.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              {q ? "Ninguna factura coincide con la búsqueda." : "Todavía no hay facturas emitidas."}
            </p>
          ) : (
            <ul className="divide-y rounded-xl ring-1 ring-foreground/10">
              {facturas.map((f) => (
                <li key={f.id}>
                  <Link href={`/facturas/${f.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-medium">{f.numeroFiscal}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {f.cliente}
                        {f.clienteRtn ? ` · RTN ${formatoRtn(f.clienteRtn)}` : " · Consumidor final"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatearMoneda(f.total)}</p>
                      <p className="text-xs text-muted-foreground">
                        {f.estado === "anulada" ? <Badge variant="destructive">Anulada</Badge> : fecha.format(new Date(f.fecha))}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
