import Link from "next/link";
import { ArrowRight, BellRing, Check, ChevronDown, FileSpreadsheet, Lightbulb, Sparkles } from "lucide-react";

import { LogoPedidly } from "@/components/logo-pedidly";
import { Audiencias } from "@/components/portada/audiencias";
import { DATOS_CLAVE, FUNCIONES, PASOS, PREGUNTAS } from "@/components/portada/contenido";
import { Aparecer, SeguirBrillo } from "@/components/portada/efectos";
import { Dispositivos } from "@/components/portada/dispositivos";
import { Rubros } from "@/components/portada/rubros";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { ZonaCursor } from "@/components/zona-cursor";
import { PRODUCTO } from "@/lib/branding";
import { LOGO_ERP, LOGO_SHEETS } from "@/lib/integraciones/logos";
import { PLANES } from "@/lib/planes";

/**
 * Portada pública: qué es Pedidly, para qué rubros sirve y cómo empezar.
 * Quien ya tiene sesión no la ve: proxy.ts lo manda directo a /home.
 */

/** soloAncho: se ocultan en pantallas medianas para que el menú quepa en una línea. */
const ENLACES: { href: string; texto: string; soloAncho?: boolean }[] = [
  { href: "#ia", texto: "Con IA" },
  { href: "#equipo", texto: "Para tu equipo", soloAncho: true },
  { href: "#como-funciona", texto: "Cómo funciona" },
  { href: "#rubros", texto: "Rubros", soloAncho: true },
  { href: "#funciones", texto: "Funciones" },
  { href: "#integraciones", texto: "Integraciones" },
  { href: "#planes", texto: "Planes" },
  { href: "#preguntas", texto: "Preguntas" },
];

function Encabezado() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/70 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label={`${PRODUCTO.nombre}, inicio`} className="shrink-0">
          <LogoPedidly priority className="h-7 sm:h-8" />
        </Link>
        <nav aria-label="Secciones" className="hidden items-center gap-0.5 lg:flex">
          {ENLACES.map((e) => (
            <a
              key={e.href}
              href={e.href}
              className={`rounded-md px-2.5 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground ${e.soloAncho ? "hidden xl:block" : ""}`}
            >
              {e.texto}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Entrar</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/registro">Crear cuenta</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Titulo({ etiqueta, titulo, texto }: { etiqueta: string; titulo: string; texto?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="texto-degradado text-sm font-semibold uppercase tracking-widest">{etiqueta}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">{titulo}</h2>
      {texto && <p className="mt-4 text-lg text-pretty text-muted-foreground">{texto}</p>}
    </div>
  );
}

/** Sistemas con los que se conecta (sección #integraciones de la portada). */
const INTEGRACIONES = [
  { nombre: "SAP Business One", logo: LOGO_ERP.sap_b1, texto: "Productos y precios directo de tu SAP." },
  { nombre: "Odoo", logo: LOGO_ERP.odoo, alto: "max-h-20", texto: "Tu catálogo de Odoo, sin digitar nada." },
  {
    nombre: "Business Central",
    logo: LOGO_ERP.business_central,
    texto: "Dynamics 365 Business Central conectado en minutos.",
  },
  { nombre: "Google Sheets", logo: LOGO_SHEETS, texto: "¿Llevas tus productos en una hoja? También sirve." },
];

/** Lo que hace la IA, contado sin tecnicismos (sección #ia de la portada). */
const IA = [
  {
    icono: Lightbulb,
    titulo: "Pedido sugerido",
    texto: "Aprende qué compra cada cliente y qué día, y le propone su pedido listo. Él solo ajusta y confirma.",
  },
  {
    icono: FileSpreadsheet,
    titulo: "Tu catálogo en minutos",
    texto: "Sube tu Excel, PDF o Word y la IA saca productos, precios y unidades. Tú solo revisas.",
  },
  {
    icono: BellRing,
    titulo: "Recordatorios a tiempo",
    texto: "Sabe qué día suele pedir cada cliente y le avisa por WhatsApp si todavía no pidió.",
  },
];

const ICONO_DEGRADADO =
  "grid place-items-center rounded-xl fondo-marino text-white shadow-md";

export default function Portada() {
  return (
    <div className="tema-entrada tema-portada flex min-h-screen flex-col bg-background">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow"
      >
        Saltar al contenido
      </a>
      <Encabezado />

      <main id="contenido" className="flex-1">
        {/* Hero */}
        <ZonaCursor className="fondo-entrada">
          <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-2 lg:pb-28 lg:pt-20">
            <div className="text-center lg:text-left">
              <a
                href="#ia"
                className="group inline-flex items-center gap-2 rounded-full border bg-background/70 py-1 pr-3 pl-1 text-xs font-medium shadow-sm backdrop-blur transition-colors hover:border-[var(--azul)]"
              >
                <span className="fondo-marino rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide">IA</span>
                <span className="text-muted-foreground group-hover:text-foreground">Pedidos sugeridos y catálogo automático</span>
                <ArrowRight className="size-3 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </a>
              <h1 className="mt-6 text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                Tus clientes piden solos. <span className="texto-degradado">Tú solo despachas.</span>
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-lg text-pretty text-muted-foreground lg:mx-0">
                Pedidly ordena los pedidos de tu distribuidora: tus clientes y vendedores piden desde el celular, y
                tú los recibes listos para preparar, con el inventario al día.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                <Button asChild size="lg" className="h-12 px-6 text-base">
                  <Link href="/registro">
                    Crear cuenta <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 bg-background/60 px-6 text-base">
                  <a href="#como-funciona">Ver cómo funciona</a>
                </Button>
              </div>
              <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground lg:justify-start">
                {["Sin instalar nada", "Con tu logo y colores", "Catálogo cargado con IA"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Check className="size-4 text-success" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>
            <Dispositivos />
          </section>
        </ZonaCursor>

        {/* Datos clave */}
        <section aria-label="Pedidly en pocas palabras" className="fondo-marino">
          <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-y-8 px-4 py-10 sm:px-6 md:grid-cols-4">
            {DATOS_CLAVE.map((d) => (
              <li key={d.texto} className="text-center">
                <p className="text-4xl font-bold tabular-nums tracking-tight">{d.valor}</p>
                <p className="mt-1 text-sm text-white/75">{d.texto}</p>
              </li>
            ))}
          </ul>
        </section>

        <SeguirBrillo>
          {/* Inteligencia Artificial */}
          <section id="ia" className="scroll-mt-16 px-4 pt-20 sm:px-6 lg:pt-28">
            <Aparecer className="fondo-marino relative mx-auto max-w-6xl overflow-hidden rounded-3xl px-6 py-12 shadow-xl sm:px-10 lg:px-14 lg:py-16">
              {/* Halo de color detrás del título. */}
              <span
                aria-hidden
                className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-[var(--morado)] opacity-30 blur-3xl"
              />
              <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
                <div>
                  <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-widest uppercase ring-1 ring-white/20">
                    <Sparkles className="size-3.5" aria-hidden />
                    Inteligencia Artificial
                  </p>
                  <h2 className="mt-5 text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
                    {PRODUCTO.lema}
                  </h2>
                  <p className="mt-4 max-w-md text-lg text-pretty text-white/75">
                    Pedidly aprende cómo compra cada cliente y hace por ti el trabajo repetitivo.
                  </p>
                  <Button asChild size="lg" className="mt-8 bg-white bg-none! text-[#001c6b] hover:bg-white/90">
                    <Link href="/registro">
                      Probar Pedidly <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </div>
                <ul className="grid gap-3">
                  {IA.map((f, i) => {
                    const Icono = f.icono;
                    return (
                      <li key={f.titulo}>
                        <Aparecer retraso={i * 110}>
                          <div className="flex gap-4 rounded-2xl bg-white/[0.07] p-5 ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/[0.11]">
                            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-[#001c6b]">
                              <Icono className="size-5" aria-hidden />
                            </span>
                            <div>
                              <h3 className="font-semibold">{f.titulo}</h3>
                              <p className="mt-1 text-sm text-white/70">{f.texto}</p>
                            </div>
                          </div>
                        </Aparecer>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Aparecer>
          </section>

          {/* Para tu equipo (marketing por público) */}
          <section id="equipo" className="scroll-mt-16 px-4 py-20 sm:px-6 lg:py-28">
            <Titulo
              etiqueta="Para tu equipo"
              titulo="Cada persona que toca un pedido trabaja mejor"
              texto="Vendedores, clientes, bodega y gerencia usan la misma información, cada uno desde su lugar."
            />
            <div className="mx-auto mt-12 max-w-6xl">
              <Audiencias />
            </div>
          </section>

          {/* Cómo funciona */}
          <section id="como-funciona" className="scroll-mt-16 px-4 py-20 sm:px-6 lg:py-28">
            <Titulo
              etiqueta="Cómo funciona"
              titulo="De la lista de precios al camión, en tres pasos"
              texto="Empiezas con lo que ya tienes. No hace falta cambiar cómo trabaja tu equipo."
            />
            <ol className="mx-auto mt-14 grid max-w-6xl gap-6 md:grid-cols-3">
              {PASOS.map((p, i) => {
                const Icono = p.icono;
                return (
                  <li key={p.titulo}>
                    <Aparecer retraso={i * 120} className="h-full">
                      <div className="brillo h-full rounded-2xl border bg-card p-6 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className={`${ICONO_DEGRADADO} size-12`}>
                            <Icono className="size-6" aria-hidden />
                          </span>
                          <span className="text-5xl font-bold tabular-nums text-muted-foreground/20" aria-hidden>
                            {i + 1}
                          </span>
                        </div>
                        <h3 className="mt-5 text-lg font-semibold">
                          <span className="sr-only">Paso {i + 1}: </span>
                          {p.titulo}
                        </h3>
                        <p className="mt-2 text-muted-foreground">{p.texto}</p>
                      </div>
                    </Aparecer>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Rubros */}
          <section id="rubros" className="fondo-entrada scroll-mt-16 border-y px-4 py-20 sm:px-6 lg:py-28">
            <Titulo
              etiqueta="Rubros"
              titulo="Hecho para distribuidoras de todo tipo"
              texto="Si vendes al por mayor a negocios que te piden seguido, Pedidly se adapta a tu catálogo y a tu forma de despachar."
            />
            <div className="mx-auto mt-14 max-w-6xl">
              <Rubros />
            </div>
          </section>

          {/* Funciones */}
          <section id="funciones" className="scroll-mt-16 px-4 py-20 sm:px-6 lg:py-28">
            <Titulo
              etiqueta="Funciones"
              titulo="Todo tu flujo de pedidos en un solo lugar"
              texto="Desde que el cliente pide hasta que el pedido sale de bodega."
            />
            <ul className="mx-auto mt-14 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FUNCIONES.map((f, i) => {
                const Icono = f.icono;
                return (
                  <li key={f.titulo}>
                    <Aparecer retraso={(i % 4) * 90} className="h-full">
                      <div className="brillo group h-full rounded-2xl border bg-card p-5 shadow-sm transition-transform duration-300 hover:-translate-y-1">
                        <span className="grid size-10 place-items-center rounded-lg bg-[color-mix(in_oklch,var(--azul)_12%,transparent)] text-[var(--azul)] transition-colors group-hover:bg-[#001c6b] group-hover:text-white dark:group-hover:bg-[#1a3a9c]">
                          <Icono className="size-5" aria-hidden />
                        </span>
                        <h3 className="mt-4 font-semibold">{f.titulo}</h3>
                        <p className="mt-1.5 text-sm text-muted-foreground">{f.texto}</p>
                      </div>
                    </Aparecer>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Integraciones: ERP y Google Sheets */}
          <section id="integraciones" className="fondo-entrada scroll-mt-16 border-y px-4 py-20 sm:px-6 lg:py-28">
            <Titulo
              etiqueta="Integraciones"
              titulo="Se conecta con el sistema que ya usas"
              texto="Pedidly trae tu catálogo y tus precios de tu ERP o de una hoja de Google. Solo lee: tu sistema sigue mandando."
            />
            <ul className="mx-auto mt-14 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {INTEGRACIONES.map((s, i) => (
                <li key={s.nombre}>
                  <Aparecer retraso={i * 90} className="h-full">
                    <div className="brillo flex h-full flex-col items-center rounded-2xl border bg-card p-6 text-center shadow-sm transition-transform duration-300 hover:-translate-y-1">
                      {/* Placa blanca: los logos son de color y en oscuro se perderían. */}
                      <span className="grid h-20 w-full place-items-center rounded-xl bg-white px-5 ring-1 ring-black/5">
                        {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático */}
                        <img src={s.logo} alt="" className={`${"alto" in s ? s.alto : "max-h-12"} w-auto max-w-full object-contain`} />
                      </span>
                      <h3 className="mt-5 font-semibold">{s.nombre}</h3>
                      <p className="mt-1.5 text-sm text-muted-foreground">{s.texto}</p>
                    </div>
                  </Aparecer>
                </li>
              ))}
            </ul>
            <ul className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Sincroniza cada hora", "Precios al día en el portal", "Solo lectura: no cambia tu sistema"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="size-4 text-green-600 dark:text-green-400" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-center text-xs text-muted-foreground/80">
              Las marcas y logos pertenecen a sus dueños. Logo de Odoo: Odoo S.A., CC BY 4.0.
            </p>
          </section>

          {/* Antes / después */}
          <section className="px-4 py-20 sm:px-6 lg:py-28">
            <Aparecer className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border shadow-sm md:grid-cols-2">
              <div className="bg-muted/50 p-8">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Sin Pedidly</h2>
                <ul className="mt-5 space-y-3 text-muted-foreground">
                  {[
                    "Pedidos por llamada, mensaje y papel",
                    "Alguien los vuelve a digitar en la oficina",
                    "Errores de producto, cantidad y precio",
                    "Nadie sabe cuánto stock queda",
                  ].map((t) => (
                    <li key={t} className="flex gap-3">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/40" aria-hidden />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="fondo-marino p-8 text-white">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-white/85">Con Pedidly</h2>
                <ul className="mt-5 space-y-3">
                  {[
                    "Cada cliente pide desde su enlace",
                    "Los pedidos llegan ordenados al tablero",
                    "Productos y precios salen de tu catálogo",
                    "El inventario baja solo al despachar",
                  ].map((t) => (
                    <li key={t} className="flex gap-3">
                      <Check className="mt-0.5 size-5 shrink-0" aria-hidden />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </Aparecer>
          </section>

          {/* Planes */}
          <section id="planes" className="fondo-entrada scroll-mt-16 border-y px-4 py-20 sm:px-6 lg:py-28">
            <Titulo
              etiqueta="Planes"
              titulo="Un precio mensual, sin sorpresas"
              texto="Elige según el tamaño de tu equipo. Puedes cambiar de plan cuando quieras."
            />
            <ul className="mx-auto mt-14 grid max-w-5xl gap-6 md:grid-cols-3">
              {PLANES.map((plan, i) => {
                const destacado = plan.id === "profesional";
                return (
                  <li key={plan.id}>
                    <Aparecer retraso={i * 120} className="h-full">
                      <div
                        className={
                          destacado
                            ? "brillo relative flex h-full flex-col rounded-2xl border-2 border-[var(--morado)] bg-card p-6 shadow-xl"
                            : "brillo relative flex h-full flex-col rounded-2xl border bg-card p-6 shadow-sm"
                        }
                      >
                        {destacado && (
                          <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full fondo-marino px-3 py-1 text-xs font-semibold text-white shadow">
                            Recomendado
                          </span>
                        )}
                        <h3 className="text-lg font-semibold">{plan.nombre}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">{plan.resumen}</p>
                        <p className="mt-6 flex items-baseline gap-1">
                          <span className="text-4xl font-bold tabular-nums">USD {plan.precio}</span>
                          <span className="text-sm text-muted-foreground">/ mes</span>
                        </p>
                        <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                          {plan.incluye.map((t) => (
                            <li key={t} className="flex gap-2">
                              <Check className="mt-0.5 size-4 shrink-0 text-[var(--morado)]" aria-hidden />
                              {t}
                            </li>
                          ))}
                        </ul>
                        <Button asChild variant={destacado ? "default" : "outline"} className="mt-8 w-full">
                          <Link href="/registro">Empezar con {plan.nombre}</Link>
                        </Button>
                      </div>
                    </Aparecer>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Preguntas */}
          <section id="preguntas" className="scroll-mt-16 px-4 py-20 sm:px-6 lg:py-28">
            <Titulo etiqueta="Preguntas" titulo="Lo que más nos preguntan" />
            <div className="mx-auto mt-12 max-w-3xl divide-y rounded-2xl border bg-card shadow-sm">
              {PREGUNTAS.map((p) => (
                <details key={p.pregunta} className="group px-6 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium">
                    {p.pregunta}
                    <ChevronDown
                      className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="pb-5 text-muted-foreground">{p.respuesta}</p>
                </details>
              ))}
            </div>
          </section>

          {/* Llamado final */}
          <section className="px-4 pb-24 sm:px-6">
            <Aparecer className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl fondo-marino px-6 py-14 text-center text-white shadow-2xl sm:px-12">
              <div aria-hidden className="absolute -right-20 -top-20 size-72 rounded-full bg-white/10 blur-2xl" />
              <div aria-hidden className="absolute -bottom-24 -left-16 size-72 rounded-full bg-white/10 blur-2xl" />
              <h2 className="relative text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                Ordena los pedidos de tu distribuidora hoy
              </h2>
              <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/85">
                Crea tu cuenta, sube tu catálogo y comparte el primer enlace con un cliente.
              </p>
              <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href="/registro"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-base font-medium text-[#001c6b] shadow-lg transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60"
                >
                  Crear cuenta <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-white/40 px-6 text-base font-medium text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/60"
                >
                  Ya tengo cuenta
                </Link>
              </div>
            </Aparecer>
          </section>
        </SeguirBrillo>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <LogoPedidly className="h-6" />
          </div>
          <nav aria-label="Pie de página" className="flex gap-5">
            <Link href="/login" className="hover:text-foreground">
              Entrar
            </Link>
            <Link href="/registro" className="hover:text-foreground">
              Crear cuenta
            </Link>
          </nav>
          <p>© 2026 {PRODUCTO.nombre}</p>
        </div>
      </footer>
    </div>
  );
}
