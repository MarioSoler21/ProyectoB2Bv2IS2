import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { exigirPermiso } from "@/lib/auth/acceso";
import { configFiscal, rangosCai } from "@/lib/data/facturacion";
import { estadoRango, numeroFiscal, type EstadoRango } from "@/lib/domain/factura";

import { BotonActivarRango, FormDatosFiscales, FormRango } from "../formularios";

const ESTADO: Record<EstadoRango, { texto: string; clase: string }> = {
  vigente: { texto: "Vigente", clase: "text-success" },
  por_agotarse: { texto: "Por agotarse", clase: "text-amber-700 dark:text-amber-300" },
  agotado: { texto: "Agotado", clase: "text-destructive" },
  vencido: { texto: "Vencido", clase: "text-destructive" },
  inactivo: { texto: "Desactivado", clase: "text-muted-foreground" },
};

const hoyHn = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa" }).format(new Date());

export default async function ConfiguracionFacturacionPage() {
  const sesion = await exigirPermiso("facturar");
  const tenantId = Number(sesion.id);
  const [config, rangos] = await Promise.all([configFiscal(tenantId), rangosCai(tenantId)]);
  const hoy = hoyHn();

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <Link href="/facturas" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Facturas
      </Link>
      <h1 className="mb-1 font-heading text-2xl font-semibold text-foreground">Configurar facturación</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
        Datos que se imprimen en cada factura y los rangos que autorizó el SAR. Revisa esta configuración con tu
        contador antes de emitir la primera factura.
      </p>

      {config === null || rangos === null ? (
        <p className="rounded-xl p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
          Falta aplicar la migración de facturación en la base de datos.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl p-4 ring-1 ring-foreground/10">
            <h2 className="mb-4 text-sm font-semibold">Datos fiscales de la empresa</h2>
            <FormDatosFiscales config={config} />
          </section>

          <div className="space-y-6">
            <section className="rounded-xl p-4 ring-1 ring-foreground/10">
              <h2 className="mb-3 text-sm font-semibold">Rangos autorizados (CAI)</h2>
              {rangos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no hay rangos.</p>
              ) : (
                <ul className="divide-y">
                  {rangos.map((r) => {
                    const estado = ESTADO[estadoRango(r, hoy)];
                    const quedan = Math.max(0, r.hasta - r.siguiente + 1);
                    return (
                      <li key={r.id} className="flex items-start justify-between gap-3 py-3">
                        <div className="min-w-0 text-sm">
                          <p className="truncate font-mono text-xs">{r.cai}</p>
                          <p className="text-muted-foreground">
                            {numeroFiscal(r.establecimiento, r.puntoEmision, r.desde)} al{" "}
                            {numeroFiscal(r.establecimiento, r.puntoEmision, r.hasta)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            <span className={estado.clase}>{estado.texto}</span> · quedan {quedan} · límite{" "}
                            {r.fechaLimite.split("-").reverse().join("/")}
                          </p>
                        </div>
                        <BotonActivarRango id={r.id} activo={r.activo} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-xl p-4 ring-1 ring-foreground/10">
              <h2 className="mb-4 text-sm font-semibold">Agregar rango</h2>
              <FormRango />
            </section>

            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              El SAR pasa a la factura electrónica desde 2027, por etapas. Mientras a tu empresa no le toque, el
              CAI sigue vigente. Cuando le toque, los rangos que no usaste dejan de servir y hay que reportarlos.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
