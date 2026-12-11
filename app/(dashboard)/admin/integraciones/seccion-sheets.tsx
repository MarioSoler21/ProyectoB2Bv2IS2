"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { CircleAlert, CircleCheck, Copy, Maximize2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { EstadoIntegracionSheets } from "@/lib/data/sheets";
import { LOGO_SHEETS } from "@/lib/integraciones/logos";
import { tokenizarJs, type TipoToken } from "@/lib/integraciones/resaltar-js";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/validation/admin";
import { SubmitButton } from "../_components/submit-button";
import { enfocarTitulo } from "./integracion-erp-form";
import { ConfirmarInline, LogoChip } from "./piezas";
import { activarSheets, desconectarSheets } from "./sheets-actions";

const ID_TITULO = "titulo-sheets";

/** Corre la acción, avisa con un toast y deja el foco en el título de la sección. */
async function ejecutar(accion: () => Promise<FormState>, exito: string) {
  const r = await accion();
  if (r.ok) {
    toast.success(exito);
    enfocarTitulo(ID_TITULO);
  } else if (r.error) {
    toast.error(r.error);
  }
}

const formatoMomento = new Intl.DateTimeFormat("es", {
  timeZone: "America/Tegucigalpa",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function SeccionSheets({
  estado,
  cifradoListo,
}: {
  estado: EstadoIntegracionSheets | null;
  cifradoListo: boolean;
}) {
  return (
    <section
      aria-labelledby={ID_TITULO}
      className="max-w-5xl space-y-5 rounded-xl p-4 ring-1 ring-foreground/10 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <LogoChip src={LOGO_SHEETS} />
        <div>
          <h2 id={ID_TITULO} tabIndex={-1} className="text-sm font-semibold text-foreground outline-none">
            Google Sheets
          </h2>
          <p className="text-xs text-muted-foreground">
            Para quien lleva el catálogo y el inventario en una hoja de Google. La hoja le manda los datos a
            Pedidly con un script; Pedidly solo recibe: no lee ni cambia nada en tu hoja.
          </p>
        </div>
      </div>

      <HojaEjemplo />

      {estado ? <Activa estado={estado} /> : <SinActivar cifradoListo={cifradoListo} />}
    </section>
  );
}

function SinActivar({ cifradoListo }: { cifradoListo: boolean }) {
  return (
    <div className="space-y-3">
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Activa Google Sheets acá: Pedidly te da un script con la clave de tu empresa.</li>
        <li>En tu hoja: Extensiones → Apps Script, pegas el script y ejecutas «instalar».</li>
        <li>Listo: los cambios llegan en unos minutos y además se envía todo cada hora.</li>
      </ol>
      <form action={() => ejecutar(activarSheets, "Google Sheets activado. Copia el script.")}>
        {cifradoListo ? (
          <SubmitButton>Activar Google Sheets</SubmitButton>
        ) : (
          <p className="text-xs text-amber-800 dark:text-amber-300">
            Falta la clave de cifrado en el servidor (ERP_CREDENCIALES_CLAVE) para activarlo.
          </p>
        )}
      </form>
    </div>
  );
}

function Activa({ estado }: { estado: EstadoIntegracionSheets }) {
  return (
    <div className="space-y-4">
      <Estado estado={estado} />

      {estado.script ? (
        <Script codigo={estado.script} />
      ) : (
        <p className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          No se puede mostrar el script guardado (cambió la clave de cifrado del servidor). Genera un token nuevo
          y vuelve a pegar el script en la hoja.
        </p>
      )}


      <div className="flex flex-wrap gap-2 border-t pt-4">
        <ConfirmarInline
          etiqueta="Generar token nuevo"
          aviso="El script que ya está en la hoja deja de funcionar: tendrás que pegar el nuevo."
          confirmar="Sí, generar token nuevo"
          action={() => ejecutar(activarSheets, "Token nuevo generado. Vuelve a pegar el script.")}
        />
        <ConfirmarInline
          etiqueta="Desconectar"
          aviso="La hoja deja de enviar datos. Los productos que ya llegaron se quedan."
          confirmar="Sí, desconectar"
          action={() => ejecutar(desconectarSheets, "Google Sheets desconectado.")}
        />
      </div>
    </div>
  );
}

function Estado({ estado }: { estado: EstadoIntegracionSheets }) {
  if (!estado.ultimaRecepcion) {
    return (
      <p className="text-xs text-muted-foreground">
        Todavía no llegó nada de la hoja. Pega el script y ejecuta «instalar».
      </p>
    );
  }
  const ok = estado.ultimoEstado === "ok";
  const Icono = ok ? CircleCheck : CircleAlert;
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icono
          aria-hidden="true"
          className={ok ? "size-4 text-green-700 dark:text-green-400" : "size-4 text-red-700 dark:text-red-400"}
        />
        Último envío de la hoja: {formatoMomento.format(new Date(estado.ultimaRecepcion))} ·{" "}
        <span className={ok ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}>
          {ok ? "correcto" : "con error"}
        </span>
      </p>
      {!ok && estado.ultimoError && (
        <p className="rounded-lg bg-destructive/10 p-3 text-xs text-red-700 dark:text-red-400">
          Error: {estado.ultimoError}
        </p>
      )}
      {estado.ultimoResumen && (
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          {(
            [
              ["Filas recibidas", estado.ultimoResumen.recibidos],
              ["Productos nuevos", estado.ultimoResumen.creados],
              ["Actualizados", estado.ultimoResumen.actualizados],
              ["Existencias ajustadas", estado.ultimoResumen.stock_ajustados],
              ["Categorías creadas", estado.ultimoResumen.categorias_creadas],
              ["Descartadas (sin código o nombre)", estado.ultimoResumen.descartados],
            ] as const
          ).map(([etiqueta, n]) => (
            <div key={etiqueta} className="rounded-lg bg-muted/50 p-2">
              <dt className="text-muted-foreground">{etiqueta}</dt>
              <dd className="text-sm font-semibold text-foreground">{n}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function Script({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      toast.success("Código copiado.");
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("No se pudo copiar. Selecciona el código y cópialo a mano.");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-foreground">Script para tu hoja (Apps Script)</h3>
          <p className="text-xs text-muted-foreground">
            Lleva la clave de tu empresa: no lo compartas fuera de quien maneja la hoja.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={copiar} className="w-32">
          <Copy aria-hidden="true" className="size-4" />
          {copiado ? "Copiado" : "Copiar código"}
        </Button>
      </div>
      <CodigoResaltado codigo={codigo} />
      <ol className="list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
        <li>En tu hoja de Google: Extensiones → Apps Script.</li>
        <li>Borra lo que haya, pega este código y guarda.</li>
        <li>Arriba elige la función «instalar», toca Ejecutar y acepta los permisos.</li>
        <li>Para probar cuando quieras: menú Pedidly → Enviar ahora (en la hoja).</li>
      </ol>
    </div>
  );
}

/** Así tiene que verse la hoja: captura de una hoja de ejemplo que funciona tal cual. */
function HojaEjemplo() {
  return (
    <figure className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <figcaption>
          <h3 className="text-sm font-semibold text-foreground">Así tiene que verse tu hoja</h3>
          <p className="text-xs text-muted-foreground">
            Primera fila con los encabezados y un producto por fila. <strong>Código</strong> y{" "}
            <strong>Nombre</strong> son obligatorios; Categoría, Unidad, Precio, Existencias y Activo son
            opcionales. Precio vacío = se conserva el de Pedidly. Activo «No» = no se muestra.
          </p>
        </figcaption>
        <a
          href="/integraciones/sheets-ejemplo.png"
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <Maximize2 aria-hidden="true" className="size-3.5" />
          Ver en grande
        </a>
      </div>
      <div className="overflow-x-auto rounded-xl bg-white shadow-sm ring-1 ring-foreground/10">
        <Image
          src="/integraciones/sheets-ejemplo.png"
          alt="Hoja de Google de ejemplo con las columnas Código, Nombre, Categoría, Unidad, Precio, Existencias y Activo, y quince productos (rodamientos, chumaceras, bandas, retenes y lubricantes)."
          width={1440}
          height={490}
          sizes="(min-width: 1024px) 64rem, 100vw"
          className="h-auto w-full min-w-[40rem]"
        />
      </div>
    </figure>
  );
}

/** Colores del código (fondo oscuro fijo, igual en tema claro y oscuro). */
const COLOR: Record<TipoToken, string> = {
  comentario: "text-[#8b949e] italic",
  texto: "text-[#a5d6ff]",
  numero: "text-[#79c0ff]",
  clave: "text-[#ff7b72]",
  funcion: "text-[#d2a8ff]",
  servicio: "text-[#ffa657]",
  constante: "font-semibold text-[#f2cc60]",
  plano: "",
};

const LEYENDA: [TipoToken, string][] = [
  ["comentario", "Explicación (no se ejecuta)"],
  ["constante", "Tus datos de conexión"],
  ["funcion", "Pasos del script"],
  ["servicio", "Servicios de Google"],
  ["texto", "Textos"],
];

/** Código con colores; se puede enfocar y desplazar con el teclado, y seleccionar para copiar. */
function CodigoResaltado({ codigo }: { codigo: string }) {
  const tokens = useMemo(() => tokenizarJs(codigo), [codigo]);
  return (
    <div className="overflow-hidden rounded-xl bg-[#0d1117] ring-1 ring-foreground/10">
      <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#febc2e]" />
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-2 font-mono text-xs text-[#8b949e]">Código.gs</span>
      </div>
      <pre
        tabIndex={0}
        role="region"
        aria-label="Código de Apps Script"
        translate="no"
        className="max-h-[32rem] overflow-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#e6edf3] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <code>
          {tokens.map((t, i) =>
            t.tipo === "plano" ? (
              t.valor
            ) : (
              <span key={i} className={COLOR[t.tipo]}>
                {t.valor}
              </span>
            ),
          )}
        </code>
      </pre>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/10 px-4 py-2 text-[11px] text-[#c9d1d9]">
        {LEYENDA.map(([tipo, texto]) => (
          <li key={tipo} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("font-mono font-bold", COLOR[tipo])}>
              ■
            </span>
            {texto}
          </li>
        ))}
      </ul>
    </div>
  );
}
