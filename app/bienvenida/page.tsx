import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";

import { ImportadorMultiple } from "@/components/importacion/importador-multiple";
import { MarcoCuenta } from "@/components/marco-cuenta";
import { Button } from "@/components/ui/button";
import { puede } from "@/lib/auth/permisos";
import { getAdminCounts } from "@/lib/data/admin";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { terminarBienvenida } from "./actions";

export const metadata = { title: "Bienvenida" };

/**
 * Carga inicial de una empresa nueva, después de pagar: la persona sube todos
 * sus archivos juntos (equipo, catálogo, clientes) y la IA los ordena. Se
 * puede omitir y hacer después desde Admin → Importar.
 */
const PASOS = [
  { id: "archivos", titulo: "Tus archivos" },
  { id: "listo", titulo: "Listo" },
] as const;

export default async function BienvenidaPage({
  searchParams,
}: {
  searchParams: Promise<{ paso?: string }>;
}) {
  const sesion = await getSession();
  if (!sesion) redirect("/login");
  if (sesion.cuenta.suscripcion !== "activa") redirect("/suscripcion");
  if (!puede(sesion.rol, "administrar")) redirect("/home");
  if (sesion.cuenta.onboardingCompleto) redirect("/admin/importar");

  const { paso: pasoParam } = await searchParams;
  const indice = Math.max(0, PASOS.findIndex((p) => p.id === pasoParam));
  const paso = PASOS[indice];
  const anterior = PASOS[indice - 1];
  const siguiente = PASOS[indice + 1];

  const conteos = await getAdminCounts(sesion.id);
  const cargados = conteos.usuarios + conteos.productos + conteos.clientes;

  const salir = (
    <form action={terminarBienvenida}>
      <Button type="submit" variant="ghost" size="sm">
        Hacerlo después
      </Button>
    </form>
  );

  return (
    <MarcoCuenta acciones={paso.id !== "listo" ? salir : undefined}>
      <div className="space-y-8">
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            Hola, {sesion.usuarioNombre} · {sesion.nombreEmpresa}
          </p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Carga tu <span className="texto-degradado">empresa</span>
          </h1>
        </div>

        <nav aria-label="Pasos de la carga inicial">
          <ol className="grid grid-cols-2 gap-2">
            {PASOS.map((p, i) => {
              const actual = i === indice;
              const hecho = i < indice;
              return (
                <li key={p.id}>
                  <Link
                    href={`/bienvenida?paso=${p.id}`}
                    aria-current={actual ? "step" : undefined}
                    className="group flex flex-col gap-2 rounded-lg p-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                  >
                    <span
                      className={cn(
                        "h-1.5 rounded-full transition-colors",
                        actual || hecho
                          ? "bg-linear-to-r from-[var(--azul)] to-[var(--morado)]"
                          : "bg-foreground/10 group-hover:bg-foreground/20",
                        hecho && "opacity-60",
                      )}
                      aria-hidden
                    />
                    <span
                      className={cn(
                        "flex items-center gap-1 font-medium",
                        actual ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      {hecho && <Check className="size-3.5 text-primary" aria-hidden />}
                      {p.titulo}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        <section className="brillo space-y-5 rounded-2xl bg-card/80 p-5 shadow-xl shadow-primary/5 ring-1 ring-foreground/10 backdrop-blur sm:p-8">
          {paso.id === "archivos" ? (
            <ImportadorMultiple siguiente={{ href: "/bienvenida?paso=listo", texto: "Ver resumen" }} />
          ) : (
            <Resumen conteos={conteos} />
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {anterior ? (
            <Button asChild variant="outline">
              <Link href={`/bienvenida?paso=${anterior.id}`}>
                <ArrowLeft className="size-4" aria-hidden />
                {anterior.titulo}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          {siguiente ? (
            <Button asChild>
              <Link href={`/bienvenida?paso=${siguiente.id}`}>
                {cargados > 0 ? "Siguiente" : "Omitir este paso"}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          ) : (
            <form action={terminarBienvenida}>
              <Button type="submit">
                Entrar al panel
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </form>
          )}
        </div>
      </div>
    </MarcoCuenta>
  );
}

function Resumen({ conteos }: { conteos: Awaited<ReturnType<typeof getAdminCounts>> }) {
  const filas = [
    { label: "Personas en tu equipo", n: conteos.usuarios },
    { label: "Productos en el catálogo", n: conteos.productos },
    { label: "Categorías", n: conteos.categorias_producto },
    { label: "Clientes", n: conteos.clientes },
    { label: "Zonas", n: conteos.zonas },
  ];
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-lg font-semibold">Todo listo</h2>
        <p className="text-sm text-muted-foreground">
          Esto es lo que tiene tu empresa. Puedes volver a cargar archivos cuando quieras desde
          Admin → Importar.
        </p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        {filas.map((f) => (
          <div key={f.label} className="brillo rounded-xl border bg-card/60 p-4">
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className="texto-degradado text-3xl font-semibold tabular-nums">{f.n}</dd>
          </div>
        ))}
      </dl>
      {conteos.productos === 0 && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          Todavía no tienes productos: tus clientes no van a poder pedir hasta que cargues el catálogo.
        </p>
      )}
    </div>
  );
}
