"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CircleAlert,
  CloudUpload,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FileType,
  KeyRound,
  Loader2,
  Package,
  Sparkles,
  Store,
  TriangleAlert,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { escribirFilaCsv, leerCsv } from "@/lib/importacion/csv";
import {
  importarClientes,
  importarProductos,
  importarUsuarios,
  type Credencial,
  type ResultadoImportacion,
} from "@/lib/importacion/acciones";
import { leerArchivoConIA } from "@/lib/importacion/ia";
import { combinarLecturas, filasParaGuardar, ORDEN_TIPOS, type GrupoDelLote } from "@/lib/importacion/lote";
import { DEFINICIONES, detectarTipoCsv, plantillaCsv, type TipoImportacion } from "@/lib/importacion/tipos";
import { cn } from "@/lib/utils";
import { TablaPrevia } from "./tabla-previa";

/**
 * Carga de la empresa en un solo paso: la persona suelta todos sus archivos
 * juntos (Excel, PDF, Word, CSV) y el sistema decide qué es cada uno. Un CSV
 * con encabezados conocidos se lee al instante en el navegador; lo demás lo
 * lee la IA, que reparte lo que encuentra entre equipo, catálogo y clientes.
 * Todo se ve como va a quedar en Pedidly y se guarda con un solo botón.
 */

const ACCIONES: Record<TipoImportacion, (filas: unknown) => Promise<ResultadoImportacion>> = {
  usuarios: importarUsuarios,
  productos: importarProductos,
  clientes: importarClientes,
};

const TIPO: Record<TipoImportacion, { titulo: string; icono: LucideIcon; color: string }> = {
  usuarios: { titulo: "Equipo", icono: Users, color: "text-sky-600 dark:text-sky-400 bg-sky-500/10" },
  productos: { titulo: "Catálogo", icono: Package, color: "text-violet-600 dark:text-violet-400 bg-violet-500/10" },
  clientes: { titulo: "Clientes", icono: Store, color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10" },
};

const FORMATO: Record<string, { icono: LucideIcon; color: string }> = {
  xlsx: { icono: FileSpreadsheet, color: "text-emerald-600 bg-emerald-500/10" },
  csv: { icono: FileSpreadsheet, color: "text-emerald-600 bg-emerald-500/10" },
  txt: { icono: FileText, color: "text-muted-foreground bg-muted" },
  pdf: { icono: FileText, color: "text-red-600 bg-red-500/10" },
  docx: { icono: FileType, color: "text-blue-600 bg-blue-500/10" },
};

const ACEPTA = ".csv,text/csv,.txt,.pdf,application/pdf,.docx,.xlsx";
const EXT_TEXTO = ["csv", "txt"];
const MAX_BYTES = 10 * 1024 * 1024;
/** Archivos que se leen a la vez: la IA del plan gratis tiene límite por minuto. */
const EN_PARALELO = 2;
const CLAVE_GUARDADO = "pedidly:importacion-lote";

type EstadoArchivo = "leyendo" | "ia" | "listo" | "error";

type ArchivoDelLote = {
  id: string;
  nombre: string;
  ext: string;
  estado: EstadoArchivo;
  error?: string;
  lecturas: { tipo: TipoImportacion; texto: string; total: number }[];
  avisos: string[];
};

type Props = {
  /** En la bienvenida: a dónde seguir después de guardar. */
  siguiente?: { href: string; texto: string };
};

function extension(nombre: string) {
  return nombre.toLowerCase().split(".").pop() ?? "";
}

function descargar(nombre: string, contenido: string) {
  // BOM para que Excel abra bien las tildes.
  const blob = new Blob(["﻿" + contenido], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

/** Excel en Windows guarda los CSV en Windows-1252: si UTF-8 da caracteres inválidos, se relee en 1252. */
async function leerTexto(archivo: File): Promise<string> {
  const bytes = await archivo.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(bytes) : utf8;
}

type Lectura = Pick<ArchivoDelLote, "estado" | "error" | "lecturas" | "avisos">;

/**
 * Lo que se puede resolver en el navegador, al instante: archivos muy pesados
 * y CSV con encabezados conocidos. null = hace falta la IA.
 */
async function leerSinIA(archivo: File): Promise<Lectura | null> {
  if (archivo.size > MAX_BYTES) {
    return { estado: "error", error: "Pesa más de 10 MB. Divídelo en varios.", lecturas: [], avisos: [] };
  }
  if (!EXT_TEXTO.includes(extension(archivo.name))) return null;
  const texto = await leerTexto(archivo);
  const tipo = detectarTipoCsv(texto);
  if (!tipo) return null;
  return { estado: "listo", lecturas: [{ tipo, texto, total: leerCsv(texto).length - 1 }], avisos: [] };
}

async function leerConIA(archivo: File): Promise<Lectura> {
  const datos = new FormData();
  datos.set("archivo", archivo);
  const r = await leerArchivoConIA(datos);
  if (!r.ok) return { estado: "error", error: r.error, lecturas: [], avisos: [] };
  return {
    estado: "listo",
    lecturas: r.cargas.map((c) => ({ tipo: c.tipo, texto: c.csv, total: c.total })),
    avisos: r.avisos,
  };
}

/**
 * Lo leído y todavía no guardado se recuerda en esta pestaña: si la persona
 * recarga, vuelve la misma vista previa sin gastar otra lectura de IA.
 */
function recordar(archivos: ArchivoDelLote[]) {
  try {
    const terminados = archivos.filter((a) => a.estado === "listo" || a.estado === "error");
    if (terminados.length > 0) sessionStorage.setItem(CLAVE_GUARDADO, JSON.stringify(terminados));
    else sessionStorage.removeItem(CLAVE_GUARDADO);
  } catch {
    // Sin almacenamiento (modo privado, lote muy grande): solo no se recuerda.
  }
}

function recuperar(): ArchivoDelLote[] {
  try {
    const guardado = sessionStorage.getItem(CLAVE_GUARDADO);
    return guardado ? (JSON.parse(guardado) as ArchivoDelLote[]) : [];
  } catch {
    return [];
  }
}

export function ImportadorMultiple({ siguiente }: Props) {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivos, setArchivos] = useState<ArchivoDelLote[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [tipoActivo, setTipoActivo] = useState<TipoImportacion | null>(null);
  /** "tipo:clave" de las filas que la persona decidió no guardar. */
  const [quitadas, setQuitadas] = useState<Set<string>>(new Set());
  const [resultados, setResultados] = useState<Partial<Record<TipoImportacion, ResultadoImportacion>>>({});
  const [guardando, startGuardar] = useTransition();
  const restaurado = useRef(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- sessionStorage solo existe en el navegador */
    const previos = recuperar();
    if (previos.length > 0) setArchivos(previos);
    restaurado.current = true;
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (restaurado.current) recordar(archivos);
  }, [archivos]);

  const lote = useMemo(
    () =>
      combinarLecturas(
        archivos.flatMap((a) => a.lecturas.map((l) => ({ archivo: a.nombre, tipo: l.tipo, texto: l.texto }))),
      ),
    [archivos],
  );
  const tiposConDatos = ORDEN_TIPOS.filter((t) => lote[t]);
  const activo = tipoActivo && lote[tipoActivo] ? tipoActivo : (tiposConDatos[0] ?? null);
  const leyendo = archivos.some((a) => a.estado === "leyendo" || a.estado === "ia");
  const avisosIA = archivos.flatMap((a) => a.avisos.map((aviso) => ({ archivo: a.nombre, aviso })));

  const quitadasDe = (tipo: TipoImportacion) =>
    new Set([...quitadas].filter((k) => k.startsWith(`${tipo}:`)).map((k) => k.slice(tipo.length + 1)));

  const aGuardar = tiposConDatos.map((t) => ({
    tipo: t,
    grupo: lote[t] as GrupoDelLote<TipoImportacion>,
    n: filasParaGuardar(lote[t] as GrupoDelLote<TipoImportacion>, quitadasDe(t)).length,
  }));
  const totalAGuardar = aGuardar.reduce((s, g) => s + g.n, 0);
  const excede = aGuardar.find((g) => g.grupo.excede);

  function actualizar(id: string, cambios: Partial<ArchivoDelLote>) {
    setArchivos((prev) => prev.map((a) => (a.id === id ? { ...a, ...cambios } : a)));
  }

  async function agregar(lista: FileList | File[] | null | undefined) {
    const nuevos = Array.from(lista ?? []).map((archivo) => ({
      archivo,
      entrada: {
        id: crypto.randomUUID(),
        nombre: archivo.name,
        ext: extension(archivo.name),
        estado: "leyendo" as const,
        lecturas: [],
        avisos: [],
      } satisfies ArchivoDelLote,
    }));
    if (nuevos.length === 0) return;
    setResultados({});
    setArchivos((prev) => [...prev, ...nuevos.map((n) => n.entrada)]);
    if (inputRef.current) inputRef.current.value = "";

    const fallo = { estado: "error" as const, error: "No pudimos leerlo. Intenta de nuevo." };

    // Primero lo instantáneo (todos a la vez); a la IA va solo lo que hace falta.
    const paraIA: typeof nuevos = [];
    await Promise.all(
      nuevos.map(async (n) => {
        try {
          const directa = await leerSinIA(n.archivo);
          if (directa) actualizar(n.entrada.id, directa);
          else paraIA.push(n);
        } catch {
          actualizar(n.entrada.id, fallo);
        }
      }),
    );

    let siguienteIndice = 0;
    async function trabajador() {
      while (siguienteIndice < paraIA.length) {
        const { archivo, entrada } = paraIA[siguienteIndice++];
        actualizar(entrada.id, { estado: "ia" });
        try {
          actualizar(entrada.id, await leerConIA(archivo));
        } catch {
          actualizar(entrada.id, fallo);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(EN_PARALELO, paraIA.length) }, trabajador));
  }

  function quitarArchivo(id: string) {
    setArchivos((prev) => prev.filter((a) => a.id !== id));
  }

  function alternarFila(tipo: TipoImportacion, clave: string | null) {
    setQuitadas((prev) => {
      const nuevo = new Set(prev);
      if (clave !== null) {
        nuevo.add(`${tipo}:${clave}`);
      } else {
        for (const k of prev) if (k.startsWith(`${tipo}:`)) nuevo.delete(k);
      }
      return nuevo;
    });
  }

  function guardarTodo() {
    startGuardar(async () => {
      const hechos: TipoImportacion[] = [];
      let fallo = false;
      for (const { tipo, grupo, n } of aGuardar) {
        if (n === 0) continue;
        const r = await ACCIONES[tipo](filasParaGuardar(grupo, quitadasDe(tipo)));
        setResultados((prev) => ({ ...prev, [tipo]: r }));
        if (!r.ok) {
          fallo = true;
          break;
        }
        hechos.push(tipo);
      }
      // Lo guardado sale del lote; si algo falló, lo demás queda para reintentar.
      setArchivos((prev) =>
        fallo
          ? prev.map((a) => ({ ...a, lecturas: a.lecturas.filter((l) => !hechos.includes(l.tipo)) }))
          : [],
      );
      setQuitadas(new Set());
      router.refresh();
    });
  }

  const hayResultados = Object.keys(resultados).length > 0;
  const todoGuardado = hayResultados && Object.values(resultados).every((r) => r?.ok) && archivos.length === 0;

  return (
    <div className="space-y-6">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          if (!guardando) void agregar(e.dataTransfer.files);
        }}
        className={cn(
          "brillo flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-primary/30 bg-card/60 px-6 text-center transition-all focus-within:ring-2 focus-within:ring-ring hover:border-primary/60",
          archivos.length > 0 ? "py-6" : "py-12",
          arrastrando && "scale-[1.01] border-primary bg-primary/5",
        )}
      >
        <span
          className="flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-[var(--azul)] to-[var(--morado)] text-white shadow-lg shadow-primary/25"
          aria-hidden
        >
          <CloudUpload className="size-7" />
        </span>
        <span className="text-base font-semibold">
          {archivos.length > 0 ? "Agregar más archivos" : "Suelta aquí todos tus archivos"}
        </span>
        <span className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Formatos: Excel, PDF, Word y CSV">
          {(["xlsx", "pdf", "docx", "csv"] as const).map((ext) => {
            const { icono: Icono, color } = FORMATO[ext];
            return (
              <span key={ext} className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium", color)}>
                <Icono className="size-3.5" aria-hidden />
                {ext === "xlsx" ? "Excel" : ext === "docx" ? "Word" : ext.toUpperCase()}
              </span>
            );
          })}
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" aria-hidden />
          Equipo, catálogo y clientes juntos: la IA los ordena
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept={ACEPTA}
          className="sr-only"
          onChange={(e) => void agregar(e.target.files)}
        />
      </label>

      {archivos.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="Archivos" aria-live="polite">
          {archivos.map((a) => (
            <TarjetaArchivo key={a.id} archivo={a} onQuitar={() => quitarArchivo(a.id)} bloqueado={guardando} />
          ))}
        </ul>
      )}

      {tiposConDatos.length > 0 && activo && (
        <section className="space-y-4" aria-label="Vista previa">
          <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Qué se va a guardar">
            {ORDEN_TIPOS.map((t) => {
              const grupo = lote[t];
              const { titulo, icono: Icono, color } = TIPO[t];
              const n = aGuardar.find((g) => g.tipo === t)?.n ?? 0;
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={t === activo}
                  disabled={!grupo}
                  onClick={() => setTipoActivo(t)}
                  className={cn(
                    "relative flex flex-col items-start gap-1 rounded-xl p-3 text-left ring-1 ring-foreground/10 transition-all disabled:opacity-40",
                    t === activo ? "bg-card shadow-md ring-2 ring-primary/50" : "bg-card/50 hover:bg-card",
                  )}
                >
                  <span className={cn("flex size-8 items-center justify-center rounded-lg", color)}>
                    <Icono className="size-4" aria-hidden />
                  </span>
                  <span className="text-2xl font-semibold tabular-nums">{n.toLocaleString("es-HN")}</span>
                  <span className="text-xs text-muted-foreground">{titulo}</span>
                  {grupo && grupo.problemas.length > 0 && (
                    <span
                      className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-destructive/10 px-1.5 py-0.5 text-[0.65rem] font-medium text-destructive"
                      title={`${grupo.problemas.length} con problemas`}
                    >
                      <TriangleAlert className="size-3" aria-hidden />
                      {grupo.problemas.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Eye className="size-3.5" aria-hidden />
            Así se verá en Pedidly
            {lote[activo]!.repetidas > 0 && (
              <span className="font-normal">
                {" "}
                · {lote[activo]!.repetidas} repetidas entre archivos (queda la del último)
              </span>
            )}
          </p>

          <TablaPrevia
            key={activo}
            grupo={lote[activo] as GrupoDelLote<TipoImportacion>}
            quitadas={quitadasDe(activo)}
            onQuitar={(clave) => alternarFila(activo, clave)}
            onRestaurar={() => alternarFila(activo, null)}
          />

          {avisosIA.length > 0 && (
            <details className="rounded-xl bg-muted/40 px-4 py-2.5 text-sm">
              <summary className="flex cursor-pointer items-center gap-2 font-medium">
                <Sparkles className="size-4 text-primary" aria-hidden />
                Notas de la IA ({avisosIA.length})
              </summary>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {avisosIA.map((a, i) => (
                  <li key={i}>
                    <span className="font-medium text-foreground">{a.archivo}:</span> {a.aviso}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {(totalAGuardar > 0 || guardando) && (
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-xl bg-card p-3 shadow-lg ring-1 ring-primary/30">
          <div className="flex flex-wrap items-center gap-1.5">
            {aGuardar
              .filter((g) => g.n > 0)
              .map(({ tipo, n }) => {
                const { icono: Icono, color } = TIPO[tipo];
                return (
                  <span key={tipo} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", color)}>
                    <Icono className="size-3.5" aria-hidden />
                    {n.toLocaleString("es-HN")}
                    <span className="sr-only"> {TIPO[tipo].titulo}</span>
                  </span>
                );
              })}
          </div>
          {excede && <p className="text-xs text-destructive">{TIPO[excede.tipo].titulo}: {excede.grupo.excede}</p>}
          <Button
            type="button"
            size="lg"
            className="ml-auto h-10"
            onClick={guardarTodo}
            disabled={guardando || leyendo || Boolean(excede) || totalAGuardar === 0}
          >
            {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
            {guardando ? "Guardando…" : leyendo ? "Leyendo archivos…" : "Guardar todo"}
          </Button>
        </div>
      )}

      {hayResultados && <Resultados resultados={resultados} />}

      {todoGuardado && siguiente && (
        <Button asChild size="lg" className="h-11 w-full sm:w-auto">
          <Link href={siguiente.href}>
            {siguiente.texto}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      )}

      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer hover:text-foreground">¿Prefieres usar plantillas? (sin IA, al instante)</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {ORDEN_TIPOS.map((t) => (
            <Button
              key={t}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => descargar(DEFINICIONES[t].archivoPlantilla, plantillaCsv(t))}
            >
              <Download className="size-4" aria-hidden />
              {TIPO[t].titulo}
            </Button>
          ))}
        </div>
      </details>
    </div>
  );
}

function TarjetaArchivo({
  archivo,
  onQuitar,
  bloqueado,
}: {
  archivo: ArchivoDelLote;
  onQuitar: () => void;
  bloqueado: boolean;
}) {
  const { icono: Icono, color } = FORMATO[archivo.ext] ?? FORMATO.txt;
  const porTipo = ORDEN_TIPOS.map((t) => ({
    tipo: t,
    n: archivo.lecturas.filter((l) => l.tipo === t).reduce((s, l) => s + l.total, 0),
  })).filter((x) => x.n > 0);

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10",
        archivo.estado === "error" && "ring-destructive/40",
      )}
    >
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", color)} aria-hidden>
        <Icono className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={archivo.nombre}>
          {archivo.nombre}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
          {archivo.estado === "leyendo" && (
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Loader2 className="size-3 animate-spin" aria-hidden /> Leyendo…
            </span>
          )}
          {archivo.estado === "ia" && (
            <span className="inline-flex items-center gap-1 text-primary">
              <Sparkles className="size-3 animate-pulse" aria-hidden /> La IA lo está leyendo…
            </span>
          )}
          {archivo.estado === "error" && (
            <span className="inline-flex items-center gap-1 text-destructive">
              <CircleAlert className="size-3 shrink-0" aria-hidden /> {archivo.error}
            </span>
          )}
          {archivo.estado === "listo" && porTipo.length === 0 && (
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <Check className="size-3" aria-hidden /> Guardado
            </span>
          )}
          {porTipo.map(({ tipo, n }) => {
            const { icono: IconoTipo, color: colorTipo, titulo } = TIPO[tipo];
            return (
              <span key={tipo} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium", colorTipo)}>
                <IconoTipo className="size-3" aria-hidden />
                {n.toLocaleString("es-HN")} <span className="sr-only">{titulo}</span>
              </span>
            );
          })}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0"
        onClick={onQuitar}
        disabled={bloqueado}
        aria-label={`Quitar ${archivo.nombre}`}
      >
        <X className="size-4" aria-hidden />
      </Button>
    </li>
  );
}

function Resultados({ resultados }: { resultados: Partial<Record<TipoImportacion, ResultadoImportacion>> }) {
  const credenciales: Credencial[] = ORDEN_TIPOS.flatMap((t) => {
    const r = resultados[t];
    return r?.ok ? r.credenciales : [];
  });

  return (
    <div className="space-y-3" role="status">
      <div className="grid gap-2 sm:grid-cols-3">
        {ORDEN_TIPOS.map((t) => {
          const r = resultados[t];
          if (!r) return null;
          const { icono: Icono, color, titulo } = TIPO[t];
          return (
            <div
              key={t}
              className={cn(
                "space-y-2 rounded-xl p-3 ring-1",
                r.ok ? "bg-emerald-500/5 ring-emerald-500/30" : "bg-destructive/5 ring-destructive/30",
              )}
            >
              <p className="flex items-center gap-2 text-sm font-medium">
                <span className={cn("flex size-7 items-center justify-center rounded-lg", color)}>
                  <Icono className="size-4" aria-hidden />
                </span>
                {titulo}
                {r.ok ? (
                  <Check className="ml-auto size-4 text-emerald-600" aria-label="Guardado" />
                ) : (
                  <CircleAlert className="ml-auto size-4 text-destructive" aria-label="No se guardó" />
                )}
              </p>
              {r.ok ? (
                <ul className="space-y-0.5 text-xs text-muted-foreground">
                  {r.resumen.map((linea) => (
                    <li key={linea}>{linea}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-destructive">{r.error}</p>
              )}
              {r.ok && r.avisos.length > 0 && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-amber-700 dark:text-amber-400">
                    {r.avisos.length} {r.avisos.length === 1 ? "aviso" : "avisos"}
                  </summary>
                  <ul className="mt-1 space-y-1 text-muted-foreground">
                    {r.avisos.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          );
        })}
      </div>

      {credenciales.length > 0 && (
        <div className="space-y-3 rounded-xl p-4 ring-1 ring-amber-500/40">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <KeyRound className="size-4" aria-hidden />
            Contraseñas temporales: descárgalas ahora, no se vuelven a mostrar
          </h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Correo</TableHead>
                <TableHead>Contraseña</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {credenciales.map((c) => (
                <TableRow key={c.email}>
                  <TableCell>{c.nombre}</TableCell>
                  <TableCell>{c.email}</TableCell>
                  <TableCell className="font-mono">{c.contrasena}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              descargar(
                "accesos-equipo.csv",
                [
                  escribirFilaCsv(["nombre", "correo", "contrasena"]),
                  ...credenciales.map((c) => escribirFilaCsv([c.nombre, c.email, c.contrasena])),
                ].join("\r\n"),
              )
            }
          >
            <Download className="size-4" aria-hidden />
            Descargar accesos
          </Button>
        </div>
      )}
    </div>
  );
}
