import { Bell, PackageCheck, Truck } from "lucide-react";

/**
 * Dibujo del panel para la portada: pedidos de hoy con su estado. Es
 * ilustrativo (clientes inventados), no una captura de datos reales.
 */
const PEDIDOS = [
  { cliente: "Pulpería La Esquina", items: 12, total: "L 4,380", estado: "Nuevo" },
  { cliente: "Ferretería El Tornillo", items: 31, total: "L 18,920", estado: "En preparación" },
  { cliente: "Farmacia Central", items: 8, total: "L 6,150", estado: "Despachado" },
  { cliente: "Minisuper Don Beto", items: 17, total: "L 7,640", estado: "Nuevo" },
] as const;

const ESTILO_ESTADO: Record<(typeof PEDIDOS)[number]["estado"], string> = {
  Nuevo: "bg-[color-mix(in_oklch,var(--morado)_15%,transparent)] text-[var(--morado)]",
  "En preparación": "bg-today/15 text-today",
  Despachado: "bg-success/15 text-success",
};

export function MaquetaPanel() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-lg select-none">
      {/* Halo de color detrás */}
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] fondo-marino opacity-20 blur-3xl" />

      <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-[color-mix(in_oklch,var(--azul)_25%,transparent)]">
        <div className="flex items-center gap-1.5 border-b bg-muted/50 px-4 py-3">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 truncate rounded-md bg-background px-3 py-0.5 text-[11px] text-muted-foreground">
            pedidly · Despacho
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 p-4">
          {[
            { n: "24", t: "Pedidos hoy" },
            { n: "9", t: "Por preparar" },
            { n: "3", t: "Rutas" },
          ].map((k) => (
            <div key={k.t} className="rounded-xl border bg-background p-3">
              <p className="text-xl font-semibold tabular-nums">{k.n}</p>
              <p className="text-[11px] text-muted-foreground">{k.t}</p>
            </div>
          ))}
        </div>

        <ul className="space-y-2 px-4 pb-4">
          {PEDIDOS.map((p) => (
            <li key={p.cliente} className="flex items-center justify-between gap-3 rounded-xl border bg-background px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{p.cliente}</p>
                <p className="text-[11px] text-muted-foreground">
                  {p.items} productos · {p.total}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${ESTILO_ESTADO[p.estado]}`}>
                {p.estado}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Tarjetas flotantes */}
      <div className="flotar absolute -left-8 -top-7 hidden items-center gap-2 rounded-xl border bg-card px-3 py-2 shadow-lg sm:flex">
        <span className="relative grid size-8 place-items-center rounded-lg fondo-marino text-white">
          <Bell className="size-4" />
          <span className="absolute -right-0.5 -top-0.5 size-2.5 animate-ping rounded-full bg-[var(--morado)]" />
        </span>
        <div>
          <p className="text-xs font-semibold">Nuevo pedido</p>
          <p className="text-[11px] text-muted-foreground">hace 1 min</p>
        </div>
      </div>

      <div className="flotar flotar-tarde absolute -right-8 -bottom-8 hidden items-center gap-2 rounded-xl border bg-card px-3 py-2 shadow-lg sm:flex">
        <span className="grid size-8 place-items-center rounded-lg bg-success/15 text-success">
          <Truck className="size-4" />
        </span>
        <div>
          <p className="text-xs font-semibold">Ruta Norte lista</p>
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <PackageCheck className="size-3" /> 7 pedidos
          </p>
        </div>
      </div>
    </div>
  );
}
