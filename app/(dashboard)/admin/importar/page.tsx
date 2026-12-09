import { ImportadorMultiple } from "@/components/importacion/importador-multiple";
import { ZonaCursor } from "@/components/zona-cursor";
import { exigirPermiso } from "@/lib/auth/acceso";
import { AdminTabs } from "../_components/admin-tabs";

/**
 * Carga masiva, la misma de la bienvenida, para cuando la empresa ya está
 * andando: agregar productos nuevos, actualizar precios por SKU, sumar
 * clientes o gente al equipo. Se suben todos los archivos juntos.
 */
export default async function ImportarPage() {
  await exigirPermiso("administrar");

  return (
    <main className="p-6 lg:p-8">
      <AdminTabs />
      <ZonaCursor className="tema-entrada fondo-entrada -mx-2 rounded-3xl px-2 py-4 sm:-mx-4 sm:px-4">
        <div className="mx-auto max-w-4xl space-y-6">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Importar <span className="texto-degradado">con IA</span>
          </h1>
          <ImportadorMultiple />
        </div>
      </ZonaCursor>
    </main>
  );
}
