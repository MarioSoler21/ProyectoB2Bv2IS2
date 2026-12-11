"use client";

import { useState } from "react";
import { CircleAlert, CircleCheck, Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { EstadoIntegracionSheets } from "@/lib/data/sheets";
import { ENCABEZADOS_EJEMPLO } from "@/lib/domain/sheets";
import { LOGO_SHEETS } from "@/lib/integraciones/logos";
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
      className="max-w-3xl space-y-4 rounded-xl p-4 ring-1 ring-foreground/10"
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

      <div>
        <h3 className="text-xs font-semibold text-foreground">Encabezados de la primera fila</h3>
        <p className="mb-1.5 text-xs text-muted-foreground">
          Código y Nombre son obligatorios; el resto es opcional. Precio vacío = se conserva el de Pedidly.
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {ENCABEZADOS_EJEMPLO.map((e) => (
            <li key={e}>
              <code translate="no" className="rounded bg-muted px-1.5 py-0.5 text-xs">
                {e}
              </code>
            </li>
          ))}
        </ul>
      </div>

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
      {/* Textarea de solo lectura: se enfoca y se desplaza con el teclado, y se puede seleccionar. */}
      <textarea
        readOnly
        value={codigo}
        aria-label="Código de Apps Script"
        translate="no"
        spellCheck={false}
        wrap="off"
        rows={16}
        className="w-full resize-y rounded-lg bg-muted/60 p-3 font-mono text-xs leading-relaxed ring-1 ring-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <ol className="list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
        <li>En tu hoja de Google: Extensiones → Apps Script.</li>
        <li>Borra lo que haya, pega este código y guarda.</li>
        <li>Arriba elige la función «instalar», toca Ejecutar y acepta los permisos.</li>
        <li>Para probar cuando quieras: menú Pedidly → Enviar ahora (en la hoja).</li>
      </ol>
    </div>
  );
}
