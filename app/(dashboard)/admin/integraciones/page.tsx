import { exigirPermiso } from "@/lib/auth/acceso";
import { cifradoErpConfigurado, getIntegracionErp } from "@/lib/data/erp";
import { getIntegracionSheets } from "@/lib/data/sheets";
import { NOMBRE_ERP } from "@/lib/domain/erp";
import { LOGO_ERP, SISTEMAS_COMPATIBLES } from "@/lib/integraciones/logos";
import { AdminTabs } from "../_components/admin-tabs";
import {
  Desconectar,
  ID_TITULO_INTEGRACIONES,
  IntegracionErpForm,
  SincronizarAhora,
} from "./integracion-erp-form";
import { LogoChip } from "./piezas";
import { SeccionSheets } from "./seccion-sheets";

// "Sincronizar ahora" puede tardar con catálogos grandes.
export const maxDuration = 60;

const formatoMomento = new Intl.DateTimeFormat("es", {
  timeZone: "America/Tegucigalpa",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function IntegracionesAdminPage() {
  const tenant = await exigirPermiso("administrar");
  const [integracion, sheets] = await Promise.all([
    getIntegracionErp(tenant.id),
    getIntegracionSheets(tenant.id),
  ]);
  const cifradoListo = cifradoErpConfigurado();
  const conexion =
    integracion && integracion !== "sin_migracion" ? integracion : null;

  return (
    <main className="p-6 lg:p-8">
      <AdminTabs />
      <div className="mb-6 space-y-3">
        <div>
          <h1
            id={ID_TITULO_INTEGRACIONES}
            tabIndex={-1}
            className="font-heading text-xl font-semibold text-foreground outline-none"
          >
            Integraciones
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Traé el catálogo de productos y las existencias desde tu ERP o desde
            una hoja de Google. Es solo lectura: tu sistema manda y Pedidly no
            escribe nada en él.
          </p>
        </div>
        <ul
          aria-label="Funciona con"
          className="flex flex-wrap gap-x-5 gap-y-2"
        >
          {SISTEMAS_COMPATIBLES.map((s) => (
            <li key={s.nombre} className="flex items-center gap-2">
              <LogoChip src={s.logo} tamano="sm" />
              <span className="text-xs text-muted-foreground">{s.nombre}</span>
            </li>
          ))}
        </ul>
      </div>

      {integracion === "sin_migracion" && (
        <p className="mb-4 max-w-xl rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          Falta aplicar la migración de la integración con ERP en la base de
          datos.
        </p>
      )}
      {!cifradoListo && (
        <p className="mb-4 max-w-xl rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          El servidor todavía no tiene la clave para cifrar credenciales
          (ERP_CREDENCIALES_CLAVE), así que no se puede conectar ningún ERP.
        </p>
      )}

      {conexion && (
        <section className="mb-6 max-w-xl space-y-3 rounded-xl p-4 ring-1 ring-foreground/10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <LogoChip src={LOGO_ERP[conexion.proveedor]} />
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  {NOMBRE_ERP[conexion.proveedor]}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {conexion.activo
                    ? "Se sincroniza automáticamente cada hora."
                    : "Sincronización automática apagada."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <SincronizarAhora />
              <Desconectar />
            </div>
          </div>

          <div className="text-xs text-muted-foreground">
            {conexion.ultimaSincronizacion ? (
              <>
                Última sincronización:{" "}
                {formatoMomento.format(new Date(conexion.ultimaSincronizacion))}{" "}
                ·{" "}
                {conexion.ultimoEstado === "ok" ? (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    correcta
                  </span>
                ) : (
                  <span className="text-destructive">con error</span>
                )}
              </>
            ) : (
              "Todavía no se sincronizó."
            )}
          </div>

          {conexion.ultimoEstado === "error" && conexion.ultimoError && (
            <p className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
              {conexion.ultimoError}
            </p>
          )}

          {conexion.ultimoResumen && (
            <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              {[
                ["Recibidos del ERP", conexion.ultimoResumen.recibidos],
                ["Productos nuevos", conexion.ultimoResumen.creados],
                ["Actualizados", conexion.ultimoResumen.actualizados],
                [
                  "Existencias ajustadas",
                  conexion.ultimoResumen.stock_ajustados,
                ],
                [
                  "Categorías creadas",
                  conexion.ultimoResumen.categorias_creadas,
                ],
                [
                  "Descartados (sin código o nombre)",
                  conexion.ultimoResumen.descartados,
                ],
              ].map(([etiqueta, n]) => (
                <div key={etiqueta} className="rounded-lg bg-muted/50 p-2">
                  <dt className="text-muted-foreground">{etiqueta}</dt>
                  <dd className="text-sm font-semibold text-foreground">{n}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      )}

      <IntegracionErpForm
        proveedorGuardado={conexion?.proveedor ?? null}
        config={conexion?.config ?? {}}
        activo={conexion?.activo ?? true}
      />

      <div className="mt-8">
        {sheets === "sin_migracion" ? (
          <p className="max-w-xl rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            Google Sheets: falta aplicar la migración{" "}
            <code>20261214100001_integracion_sheets.sql</code> en la base de
            datos.
          </p>
        ) : (
          <SeccionSheets estado={sheets} cifradoListo={cifradoListo} />
        )}
      </div>
    </main>
  );
}
