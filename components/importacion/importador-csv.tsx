"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileUp,
  KeyRound,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { escribirFilaCsv } from "@/lib/importacion/csv";
import {
  importarClientes,
  importarProductos,
  importarUsuarios,
  type ResultadoImportacion,
} from "@/lib/importacion/acciones";
import { leerArchivoConIA } from "@/lib/importacion/ia";
import { cn } from "@/lib/utils";
import {
  DEFINICIONES,
  plantillaCsv,
  prepararImportacion,
  type Preparacion,
  type TipoImportacion,
} from "@/lib/importacion/tipos";

const ACCIONES: Record<TipoImportacion, (filas: unknown) => Promise<ResultadoImportacion>> = {
  usuarios: importarUsuarios,
  productos: importarProductos,
  clientes: importarClientes,
};

const MAX_ERRORES_VISIBLES = 50;
const FILAS_DE_MUESTRA = 5;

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

/**
 * Excel en Windows guarda los CSV en Windows-1252, no en UTF-8: si al leerlo
 * como UTF-8 aparecen caracteres inválidos, se vuelve a leer en 1252.
 */
async function leerArchivo(archivo: File): Promise<string> {
  const bytes = await archivo.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(bytes) : utf8;
}

/** Formatos que solo se pueden leer con IA. */
const EXT_IA = ["pdf", "docx", "xlsx"];

const TEXTOS_IA: Record<TipoImportacion, { elegir: string; encuentra: string; leido: string; archivo: string }> = {
  productos: {
    elegir: "Elige tu catálogo",
    encuentra: "la IA encuentra los productos",
    leido: "tu catálogo",
    archivo: "catalogo-leido.csv",
  },
  clientes: {
    elegir: "Elige tu lista de clientes",
    encuentra: "la IA encuentra los clientes",
    leido: "tu lista de clientes",
    archivo: "clientes-leidos.csv",
  },
  usuarios: {
    elegir: "Elige la lista de tu equipo",
    encuentra: "la IA encuentra a cada persona y su rol",
    leido: "la lista de tu equipo",
    archivo: "equipo-leido.csv",
  },
};

function extension(nombre: string) {
  return nombre.toLowerCase().split(".").pop() ?? "";
}

function prepConError(errorGeneral: string): Preparacion<unknown> {
  return { filas: [], errores: [], columnasFaltantes: [], columnasIgnoradas: [], totalFilas: 0, errorGeneral };
}

function formatoCelda(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  return String(v);
}

/**
 * Lo leído y todavía no guardado se recuerda en esta pestaña del navegador:
 * si la persona cambia de paso o recarga, vuelve la misma vista previa sin
 * gastar otra lectura de IA. Se borra al guardar o al elegir otro archivo.
 */
type Pendiente = { archivo: string; texto: string; avisos: string[] | null };

const clavePendiente = (tipo: TipoImportacion) => `pedidly:importacion-pendiente:${tipo}`;

function leerPendiente(tipo: TipoImportacion): Pendiente | null {
  try {
    const guardado = sessionStorage.getItem(clavePendiente(tipo));
    return guardado ? (JSON.parse(guardado) as Pendiente) : null;
  } catch {
    return null;
  }
}

function recordarPendiente(tipo: TipoImportacion, pendiente: Pendiente | null) {
  try {
    if (pendiente) sessionStorage.setItem(clavePendiente(tipo), JSON.stringify(pendiente));
    else sessionStorage.removeItem(clavePendiente(tipo));
  } catch {
    // Sin almacenamiento (modo privado, archivo muy grande): solo no se recuerda.
  }
}

type Props = {
  tipo: TipoImportacion;
  /** Se llama después de una importación exitosa. */
  onImportado?: () => void;
  /** En la bienvenida: a dónde seguir después de guardar. */
  siguiente?: { href: string; titulo: string };
};

export function ImportadorCsv({ tipo, onImportado, siguiente }: Props) {
  const def = DEFINICIONES[tipo];
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<string | null>(null);
  const [prep, setPrep] = useState<Preparacion<unknown> | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  /** Lo que devolvió la IA: el CSV que armó (para descargarlo y corregirlo) y sus notas. */
  const [lecturaIA, setLecturaIA] = useState<{ csv: string; avisos: string[] } | null>(null);
  const [leyendoIA, setLeyendoIA] = useState(false);
  const textosIA = TEXTOS_IA[tipo];
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const [importando, startImportar] = useTransition();

  const [arrastrando, setArrastrando] = useState(false);
  const [recuperado, setRecuperado] = useState(false);

  // Al volver a este paso (o recargar), recuperar lo leído que no se guardó.
  useEffect(() => {
    const p = leerPendiente(tipo);
    if (!p) return;
    const restaurada = prepararImportacion(tipo, p.texto) as Preparacion<unknown>;
    if (restaurada.filas.length === 0 && restaurada.errores.length === 0) return;
    /* eslint-disable react-hooks/set-state-in-effect -- sessionStorage solo existe en el navegador */
    setArchivo(p.archivo);
    setPrep(restaurada);
    if (p.avisos) setLecturaIA({ csv: p.texto, avisos: p.avisos });
    setRecuperado(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [tipo]);

  function alSoltar(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setArrastrando(false);
    const f = e.dataTransfer.files?.[0];
    if (f && !leyendo && !importando) void procesar(f);
  }

  async function procesar(f: File | undefined) {
    setResultado(null);
    setPrep(null);
    setLecturaIA(null);
    setRecuperado(false);
    setArchivo(f?.name ?? null);
    if (!f) return;
    recordarPendiente(tipo, null);
    if (f.size > 10 * 1024 * 1024) {
      setPrep(prepConError("El archivo pesa más de 10 MB. Divídelo en varios."));
      return;
    }
    const ext = extension(f.name);

    setLeyendo(true);
    try {
      if (!EXT_IA.includes(ext)) {
        const texto = await leerArchivo(f);
        const directa = prepararImportacion(tipo, texto) as Preparacion<unknown>;
        // Un CSV con las columnas de la plantilla se carga directo, sin IA (no
        // gasta cuota). Si no las tiene (otro sistema, otros encabezados), lo lee la IA.
        if (directa.columnasFaltantes.length === 0) {
          setPrep(directa);
          if (directa.filas.length > 0) recordarPendiente(tipo, { archivo: f.name, texto, avisos: null });
          return;
        }
      }
      await leerConIA(f);
    } finally {
      setLeyendo(false);
    }
  }

  async function leerConIA(f: File) {
    setLeyendoIA(true);
    try {
      const datos = new FormData();
      datos.set("archivo", f);
      const r = await leerArchivoConIA(tipo, datos);
      if (!r.ok) {
        setPrep(prepConError(r.error));
        return;
      }
      setLecturaIA({ csv: r.csv, avisos: r.avisos });
      setPrep(prepararImportacion(tipo, r.csv) as Preparacion<unknown>);
      recordarPendiente(tipo, { archivo: f.name, texto: r.csv, avisos: r.avisos });
    } catch {
      setPrep(prepConError("No pudimos leer el archivo. Intenta de nuevo o usa la plantilla CSV."));
    } finally {
      setLeyendoIA(false);
    }
  }

  function importar() {
    if (!prep || prep.filas.length === 0) return;
    startImportar(async () => {
      const r = await ACCIONES[tipo](prep.filas);
      setResultado(r);
      if (r.ok) {
        recordarPendiente(tipo, null);
        setRecuperado(false);
        setPrep(null);
        setLecturaIA(null);
        setArchivo(null);
        if (inputRef.current) inputRef.current.value = "";
        router.refresh();
        onImportado?.();
      }
    });
  }

  const columnasMuestra = def.columnas.filter((c) => c.clave !== "contrasena" && c.clave !== "pin");

  return (
    <div className="space-y-5">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={alSoltar}
        className={cn(
          "brillo flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-primary/30 bg-card/60 px-6 py-10 text-center text-sm transition-all focus-within:ring-2 focus-within:ring-ring hover:border-primary/60",
          arrastrando && "scale-[1.01] border-primary bg-primary/5",
        )}
      >
        <span
          className="flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-[var(--azul)] to-[var(--morado)] text-white shadow-lg shadow-primary/25"
          aria-hidden
        >
          {leyendoIA ? <Loader2 className="size-6 animate-spin" /> : <FileUp className="size-6" />}
        </span>
        <span className="text-base font-semibold">{archivo ?? textosIA.elegir}</span>
        <span className="max-w-md text-xs text-muted-foreground">
          Arrástralo aquí o haz clic. PDF, Word, Excel o CSV:{" "}
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <Sparkles className="size-3.5 text-primary" aria-hidden />
            {textosIA.encuentra}
          </span>
          .
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept=".csv,text/csv,.txt,.pdf,application/pdf,.docx,.xlsx"
          className="sr-only"
          onChange={(e) => void procesar(e.target.files?.[0])}
        />
      </label>

      <details className="group text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          ¿Qué datos lee? · plantilla (sin IA, al instante)
        </summary>
        <div className="mt-3 space-y-3 rounded-xl border bg-card/60 px-4 py-3">
          <Table>
            <TableCaption className="mt-2 text-left text-xs">
              Los nombres de las columnas pueden ir con mayúsculas o tildes. El orden no importa.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Columna</TableHead>
                <TableHead>Obligatoria</TableHead>
                <TableHead>Ejemplo / valores</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {def.columnas.map((c) => (
                <TableRow key={c.clave}>
                  <TableCell>
                    <span className="font-mono text-xs">{c.clave}</span>
                    <span className="block text-xs text-muted-foreground">{c.etiqueta}</span>
                  </TableCell>
                  <TableCell>{c.requerida ? "Sí" : "No"}</TableCell>
                  <TableCell className="whitespace-normal text-xs text-muted-foreground">
                    {c.ayuda ?? (c.ejemplo || "Sin ejemplo")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => descargar(def.archivoPlantilla, plantillaCsv(tipo))}
          >
            <Download className="size-4" aria-hidden />
            Descargar plantilla
          </Button>
          <p className="text-xs text-muted-foreground">
            Hasta 10 MB y {def.maxFilas.toLocaleString("es-HN")} filas por archivo.
          </p>
        </div>
      </details>

      <div aria-live="polite" className="space-y-4">
        {leyendo && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {leyendoIA
              ? `La IA está leyendo ${textosIA.leido}. Puede tardar uno o dos minutos…`
              : "Leyendo el archivo…"}
          </p>
        )}

        {lecturaIA && prep && !prep.errorGeneral && (
          <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <Sparkles className="size-4" aria-hidden /> La IA leyó {textosIA.leido}. Revísalo antes de importar.
            </p>
            {lecturaIA.avisos.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                {lecturaIA.avisos.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => descargar(textosIA.archivo, lecturaIA.csv)}
            >
              <Download className="size-4" aria-hidden />
              Descargar lo que leyó (para corregirlo en Excel)
            </Button>
          </div>
        )}

        {prep && <VistaPrevia prep={prep} columnas={columnasMuestra} />}

        {prep && prep.filas.length > 0 && (
          <div className="sticky bottom-3 z-10 space-y-2 rounded-xl bg-card/95 p-3 shadow-lg ring-1 ring-primary/30 backdrop-blur">
            <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-3.5" aria-hidden />
              {recuperado ? "Recuperamos lo que leíste antes. " : ""}Todavía no está guardado: toca el
              botón para agregarlo a tu empresa.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="lg" className="h-10" onClick={importar} disabled={importando}>
                {importando ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Upload className="size-4" aria-hidden />
                )}
                {importando
                  ? "Guardando…"
                  : `Guardar ${prep.filas.length.toLocaleString("es-HN")} ${prep.filas.length === 1 ? "fila" : "filas"}`}
              </Button>
              {prep.errores.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {lecturaIA
                    ? "Las filas con errores no se guardan. Descarga lo que leyó la IA, corrígelo y súbelo de nuevo."
                    : "Las filas con errores no se guardan. Corrígelas en el archivo y vuelve a subirlo."}
                </p>
              )}
            </div>
          </div>
        )}

        {resultado && <Resultado resultado={resultado} tipo={tipo} />}

        {resultado?.ok && siguiente && (
          <Button asChild size="lg" className="h-11 w-full sm:w-auto">
            <Link href={siguiente.href}>
              {/* "a el resumen" → "al resumen". */}
              {`Continuar a ${siguiente.titulo}`.replace(/ a el /, " al ")}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}

function VistaPrevia({
  prep,
  columnas,
}: {
  prep: Preparacion<unknown>;
  columnas: { clave: string; etiqueta: string }[];
}) {
  if (prep.errorGeneral) {
    return <Alerta tono="error">{prep.errorGeneral}</Alerta>;
  }
  if (prep.columnasFaltantes.length > 0) {
    return (
      <Alerta tono="error">
        Faltan columnas obligatorias: <strong>{prep.columnasFaltantes.join(", ")}</strong>. Revisa
        que la primera fila del archivo tenga los encabezados (puedes partir de la plantilla).
      </Alerta>
    );
  }

  const muestra = prep.filas.slice(0, FILAS_DE_MUESTRA) as Record<string, unknown>[];

  return (
    <div className="space-y-4">
      <p className="text-sm">
        <strong>{prep.filas.length.toLocaleString("es-HN")}</strong> de{" "}
        {prep.totalFilas.toLocaleString("es-HN")} filas listas para importar
        {prep.errores.length > 0 && (
          <>
            {" · "}
            <span className="text-destructive">
              {prep.errores.length.toLocaleString("es-HN")} con errores
            </span>
          </>
        )}
        .
      </p>

      {prep.columnasIgnoradas.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Columnas que no se usan: {prep.columnasIgnoradas.join(", ")}.
        </p>
      )}

      {prep.errores.length > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
          <h3 className="mb-2 text-sm font-medium text-destructive">Filas con errores</h3>
          <ul className="max-h-60 space-y-1 overflow-y-auto text-xs" tabIndex={0} aria-label="Lista de filas con errores">
            {prep.errores.slice(0, MAX_ERRORES_VISIBLES).map((e) => (
              <li key={e.linea}>
                <span className="font-medium">Fila {e.linea}:</span> {e.mensajes.join("; ")}
              </li>
            ))}
          </ul>
          {prep.errores.length > MAX_ERRORES_VISIBLES && (
            <p className="mt-2 text-xs text-muted-foreground">
              Y {prep.errores.length - MAX_ERRORES_VISIBLES} más.
            </p>
          )}
        </div>
      )}

      {muestra.length > 0 && (
        <div className="rounded-lg border">
          <Table>
            <TableCaption className="mb-2">
              Primeras {muestra.length} filas, como se van a guardar. Una raya significa vacío.
            </TableCaption>
            <TableHeader>
              <TableRow>
                {columnas.map((c) => (
                  <TableHead key={c.clave}>{c.etiqueta}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {muestra.map((fila, i) => (
                <TableRow key={i}>
                  {columnas.map((c) => (
                    <TableCell key={c.clave}>{formatoCelda(fila[c.clave])}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function Resultado({ resultado, tipo }: { resultado: ResultadoImportacion; tipo: TipoImportacion }) {
  if (!resultado.ok) return <Alerta tono="error">{resultado.error}</Alerta>;

  return (
    <div className="space-y-3">
      <Alerta tono="ok">Listo: {resultado.resumen.join(" · ")}.</Alerta>
      {resultado.avisos.length > 0 && (
        <Alerta tono="aviso">
          <ul className="space-y-1">
            {resultado.avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Alerta>
      )}
      {resultado.credenciales.length > 0 && (
        <div className="space-y-3 rounded-lg border p-3">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <KeyRound className="size-4" aria-hidden />
            Contraseñas temporales
          </h3>
          <p className="text-xs text-muted-foreground">
            Descárgalas ahora y entrégaselas a cada persona: no se vuelven a mostrar. Pueden
            cambiarse después desde Admin → Usuarios.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Correo</TableHead>
                <TableHead>Contraseña</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resultado.credenciales.map((c) => (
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
                `accesos-${tipo}.csv`,
                [
                  escribirFilaCsv(["nombre", "correo", "contrasena"]),
                  ...resultado.credenciales.map((c) => escribirFilaCsv([c.nombre, c.email, c.contrasena])),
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

function Alerta({ tono, children }: { tono: "ok" | "error" | "aviso"; children: React.ReactNode }) {
  const estilos = {
    ok: "border-emerald-500/40 bg-emerald-500/5",
    error: "border-destructive/40 bg-destructive/5 text-destructive",
    aviso: "border-amber-500/40 bg-amber-500/5",
  }[tono];
  const Icono = tono === "ok" ? CheckCircle2 : AlertTriangle;
  return (
    <div
      role={tono === "error" ? "alert" : "status"}
      className={`flex gap-2 rounded-lg border p-3 text-sm ${estilos}`}
    >
      <Icono className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
