import { exigirPermiso } from "@/lib/auth/acceso";
import { getTenant } from "@/lib/data/admin";
import {
  getConfigRecordatorios,
  ultimosRecordatorios,
} from "@/lib/data/recordatorios";
import { canalDesdeEntorno, proveedorConfigurado } from "@/lib/infra/mensajeria-twilio";
import { toBranding } from "@/lib/branding";
import { AdminTabs } from "../_components/admin-tabs";
import { ConfigForm } from "./config-form";
import { LogoUploader } from "./logo-uploader";
import { PruebaRecordatorioForm } from "./prueba-recordatorio-form";
import { RecordatoriosForm } from "./recordatorios-form";

const ESTADO_ENVIO: Record<string, string> = {
  pendiente: "Enviando",
  enviado: "Enviado",
  simulado: "Simulado",
  fallido: "Falló",
};

const formatoMomento = new Intl.DateTimeFormat("es", {
  timeZone: "America/Tegucigalpa",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function ConfiguracionAdminPage() {
  const tenant = await exigirPermiso("administrar");
  const [row, recordatorios, envios] = tenant
    ? await Promise.all([
        getTenant(tenant.id),
        getConfigRecordatorios(tenant.id),
        ultimosRecordatorios(tenant.id),
      ])
    : [null, null, []];
  const branding = toBranding(row);

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <AdminTabs />
      <div className="mb-6">
        <h1 className="font-heading text-xl font-semibold text-foreground">
          Configuración del tenant
        </h1>
        <p className="text-sm text-muted-foreground">
          Datos y marca de {branding.nombreEmpresa || tenant?.nombreEmpresa}.
        </p>
      </div>

      {row ? (
        <div className="space-y-6">
          <div className="max-w-xl rounded-xl p-4 ring-1 ring-foreground/10">
            <p className="mb-3 text-sm font-semibold text-foreground">Logo</p>
            <LogoUploader
              logoUrl={branding.logoUrl}
              nombreApp={branding.nombreApp}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              PNG, JPG, WEBP o SVG. Hasta 2 MB.
            </p>
          </div>
          <ConfigForm tenant={row} />

          {recordatorios ? (
            <>
              <RecordatoriosForm
                config={recordatorios}
                empresa={row.nombre_app?.trim() || row.nombre_empresa}
                proveedorListo={proveedorConfigurado()}
                canal={canalDesdeEntorno()}
              />
              <PruebaRecordatorioForm canal={canalDesdeEntorno()} />
            </>
          ) : (
            <p className="max-w-xl rounded-xl p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
              Recordatorios: falta aplicar la migración en la base de datos.
            </p>
          )}

          {envios.length > 0 && (
            <section className="max-w-xl rounded-xl p-4 ring-1 ring-foreground/10">
              <h2 className="mb-2 text-sm font-semibold text-foreground">Últimos recordatorios</h2>
              <ul className="divide-y text-sm">
                {envios.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 truncate">{e.negocio}</span>
                    <span className="shrink-0 text-xs text-muted-foreground" title={e.error ?? undefined}>
                      {ESTADO_ENVIO[e.estado] ?? e.estado} · {formatoMomento.format(new Date(e.creado))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No se pudo cargar la configuración.
        </p>
      )}
    </main>
  );
}
