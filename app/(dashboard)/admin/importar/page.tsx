import Link from "next/link";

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
  const sesion = await exigirPermiso("administrar");

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <AdminTabs />
      <ZonaCursor className="tema-entrada fondo-entrada -mx-2 rounded-3xl px-2 py-4 sm:-mx-4 sm:px-4">
        <div className="mx-auto max-w-4xl space-y-6">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Importar <span className="texto-degradado">con IA</span>
          </h1>
          {!sesion.cuenta.tieneCatalogo && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
              Tu empresa todavía no tiene productos. Sube tu catálogo (Excel, CSV, PDF o Word) y
              la IA lo ordena con precios e imágenes. Si prefieres, también puedes{" "}
              <Link href="/admin/productos" className="font-medium underline underline-offset-4">
                cargarlos a mano
              </Link>
              .
            </p>
          )}
          <ImportadorMultiple />
        </div>
      </ZonaCursor>
    </main>
  );
}
