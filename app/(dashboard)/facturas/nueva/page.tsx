import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { ErrorFactura, armarDocumento } from "@/lib/aplicacion/emitir-factura";
import { exigirPermiso } from "@/lib/auth/acceso";
import { facturaDePedido, rangosCai } from "@/lib/data/facturacion";
import { estadoRango, formatoRtn, numeroFiscal } from "@/lib/domain/factura";
import { repoFacturacionSupabase } from "@/lib/infra/facturacion-supabase";

import { FormEmitir } from "../formularios";
import { VistaFactura } from "../vista-factura";

const hoyHn = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa" }).format(new Date());

export default async function NuevaFacturaPage({ searchParams }: { searchParams: Promise<{ pedido?: string }> }) {
  const sesion = await exigirPermiso("facturar");
  const tenantId = Number(sesion.id);
  const pedidoId = Number((await searchParams).pedido);
  if (!Number.isInteger(pedidoId) || pedidoId <= 0) notFound();

  const existente = await facturaDePedido(tenantId, pedidoId);
  if (existente) redirect(`/facturas/${existente}`);

  const [datos, rangos] = await Promise.all([
    repoFacturacionSupabase().paraFacturar(tenantId, pedidoId).catch(() => null),
    rangosCai(tenantId),
  ]);
  if (!datos) notFound();

  const hoy = hoyHn();
  const usables = (rangos ?? []).filter((r) => ["vigente", "por_agotarse"].includes(estadoRango(r, hoy)));

  let problema: string | null = null;
  let documento: ReturnType<typeof armarDocumento> | null = null;
  try {
    documento = armarDocumento(datos, { tenantId, pedidoId, rangoId: 0, usuarioId: sesion.usuarioId });
  } catch (e) {
    if (!(e instanceof ErrorFactura)) throw e;
    problema = e.message;
  }
  if (!problema && rangos === null) problema = "Falta aplicar la migración de facturación en la base de datos.";
  if (!problema && usables.length === 0) problema = "No hay un rango de CAI vigente. Agrégalo en Configurar facturación.";

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <Link href="/despacho" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Despacho
      </Link>
      <h1 className="font-heading text-2xl font-semibold text-foreground">Facturar pedido #{datos.pedido.numero}</h1>
      <p className="mb-6 text-sm text-muted-foreground">{datos.cliente.negocio}</p>

      {problema && (
        <div className="mb-6 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          {problema}{" "}
          {problema.includes("Configur") && (
            <Link href="/facturas/configuracion" className="font-medium underline">
              Ir a la configuración
            </Link>
          )}
        </div>
      )}

      {documento && (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <section>
            <h2 className="mb-3 text-sm font-semibold">Vista previa</h2>
            <VistaFactura lineas={documento.lineas} totales={documento.totales} />
            <p className="mt-2 text-xs text-muted-foreground">
              {datos.preciosIncluyenIsv
                ? "Los precios del catálogo incluyen ISV: se separa la base."
                : "Los precios del catálogo no incluyen ISV: se suma."}{" "}
              Con un cliente exonerado, lo gravado pasa a exonerado y no lleva ISV.
            </p>
          </section>
          {!problema && (
            <aside className="rounded-xl p-4 ring-1 ring-foreground/10">
              <FormEmitir
                pedidoId={pedidoId}
                rangos={usables.map((r) => ({
                  id: r.id,
                  etiqueta: `${numeroFiscal(r.establecimiento, r.puntoEmision, r.siguiente)} (quedan ${r.hasta - r.siguiente + 1})`,
                }))}
                nombreSugerido={documento.clienteNombre}
                rtnSugerido={datos.cliente.rtn ? formatoRtn(datos.cliente.rtn) : ""}
              />
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
