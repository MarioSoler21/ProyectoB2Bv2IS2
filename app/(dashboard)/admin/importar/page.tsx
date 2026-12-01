import Link from "next/link";

import { ImportadorCsv } from "@/components/importacion/importador-csv";
import { ZonaCursor } from "@/components/zona-cursor";
import { exigirPermiso } from "@/lib/auth/acceso";
import { DEFINICIONES, type TipoImportacion } from "@/lib/importacion/tipos";
import { cn } from "@/lib/utils";
import { AdminTabs } from "../_components/admin-tabs";

/**
 * Carga masiva por CSV, la misma de la bienvenida, para cuando la empresa ya
 * está andando: agregar productos nuevos, actualizar precios por SKU, sumar
 * clientes o gente al equipo.
 */
const TIPOS: TipoImportacion[] = ["productos", "clientes", "usuarios"];

export default async function ImportarPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  await exigirPermiso("administrar");
  const { tipo: tipoParam } = await searchParams;
  const tipo = TIPOS.find((t) => t === tipoParam) ?? "productos";
  const def = DEFINICIONES[tipo];

  return (
    <main className="p-6 lg:p-8">
      <AdminTabs />
      <ZonaCursor className="tema-entrada fondo-entrada -mx-2 rounded-3xl px-2 py-4 sm:-mx-4 sm:px-4">
        <div className="mx-auto max-w-3xl space-y-6">
          <div>
            <h1 className="font-heading text-3xl font-semibold tracking-tight">
              Importar <span className="texto-degradado">con IA</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Sube tu archivo como lo tengas; la IA lo ordena y tú revisas antes de guardar.
            </p>
          </div>

          <nav
            aria-label="Qué importar"
            className="inline-flex rounded-full bg-card/70 p-1 ring-1 ring-foreground/10 backdrop-blur"
          >
            {TIPOS.map((t) => (
              <Link
                key={t}
                href={`/admin/importar?tipo=${t}`}
                aria-current={t === tipo ? "page" : undefined}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-all",
                  t === tipo
                    ? "bg-linear-to-r from-[var(--azul)] to-[var(--morado)] text-white shadow-md shadow-primary/20"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {DEFINICIONES[t].titulo}
              </Link>
            ))}
          </nav>

          <section className="brillo space-y-5 rounded-2xl bg-card/80 p-5 shadow-xl shadow-primary/5 ring-1 ring-foreground/10 backdrop-blur sm:p-8">
            <div>
              <h2 className="font-heading text-lg font-semibold">{def.titulo}</h2>
              <p className="text-sm text-muted-foreground">{def.descripcion}</p>
            </div>
            {/* key: al cambiar de tipo, el importador arranca de cero. */}
            <ImportadorCsv key={tipo} tipo={tipo} />
          </section>
        </div>
      </ZonaCursor>
    </main>
  );
}
