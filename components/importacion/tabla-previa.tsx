"use client";

import { useState, type ReactNode } from "react";
import { MapPin, TriangleAlert, Undo2, X } from "lucide-react";

import { FotoProducto } from "@/components/producto/foto-producto";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, ROL_LABEL, TIPO_CLIENTE_LABEL, UNIDAD_LABEL } from "@/lib/admin-labels";
import type { GrupoDelLote, ProblemaDelLote } from "@/lib/importacion/lote";
import type { FilaDe, TipoImportacion } from "@/lib/importacion/tipos";
import { cn } from "@/lib/utils";

/**
 * Vista previa de lo que se va a guardar, con el mismo aspecto que las tablas
 * de Admin: así la persona ve cómo va a quedar su catálogo, su cartera o su
 * equipo dentro de Pedidly. Las filas con problemas aparecen arriba, en rojo,
 * con lo que traía el archivo.
 */

type Columna<F> = {
  clave: string;
  titulo: string;
  derecha?: boolean;
  celda: (fila: F) => ReactNode;
};

const vacio = <span className="text-muted-foreground/50">—</span>;

function Chip({ children, icono }: { children: ReactNode; icono?: ReactNode }) {
  return (
    <span className="inline-flex max-w-44 items-center gap-1 truncate rounded-full bg-muted px-2 py-0.5 text-xs">
      {icono}
      {children}
    </span>
  );
}

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

const COLUMNAS: { [T in TipoImportacion]: Columna<FilaDe<T>>[] } = {
  productos: [
    {
      clave: "imagen_url",
      titulo: "Foto",
      celda: (f) => <FotoProducto url={f.imagen_url} nombre={f.nombre} categoria={f.categoria} className="size-10" />,
    },
    { clave: "sku", titulo: "SKU", celda: (f) => <span className="font-mono text-xs text-muted-foreground">{f.sku}</span> },
    { clave: "nombre", titulo: "Nombre", celda: (f) => <span className="font-medium">{f.nombre}</span> },
    { clave: "categoria", titulo: "Categoría", celda: (f) => (f.categoria ? <Chip>{f.categoria}</Chip> : vacio) },
    { clave: "unidad_medida", titulo: "Unidad", celda: (f) => UNIDAD_LABEL[f.unidad_medida] ?? f.unidad_medida },
    { clave: "precio", titulo: "Precio", derecha: true, celda: (f) => money.format(f.precio) },
    {
      clave: "stock",
      titulo: "Stock",
      derecha: true,
      celda: (f) => (f.stock === null ? vacio : f.stock.toLocaleString("es-HN")),
    },
  ],
  clientes: [
    {
      clave: "nombre_negocio",
      titulo: "Negocio",
      celda: (f) => (
        <div className="min-w-40">
          <p className="font-medium">{f.nombre_negocio}</p>
          {f.nombre_contacto && <p className="text-xs text-muted-foreground">{f.nombre_contacto}</p>}
        </div>
      ),
    },
    { clave: "telefono", titulo: "Teléfono", celda: (f) => f.telefono ?? vacio },
    {
      clave: "zona",
      titulo: "Zona",
      celda: (f) => (f.zona ? <Chip icono={<MapPin className="size-3 shrink-0" aria-hidden />}>{f.zona}</Chip> : vacio),
    },
    {
      clave: "tipo_cliente",
      titulo: "Tipo",
      celda: (f) => (f.tipo_cliente ? <Chip>{TIPO_CLIENTE_LABEL[f.tipo_cliente] ?? f.tipo_cliente}</Chip> : vacio),
    },
    {
      clave: "vendedor_email",
      titulo: "Vendedor",
      celda: (f) =>
        f.vendedor_email ? <span className="text-xs text-muted-foreground">{f.vendedor_email}</span> : vacio,
    },
  ],
  usuarios: [
    {
      clave: "nombre",
      titulo: "Nombre",
      celda: (f) => (
        <span className="flex items-center gap-2 font-medium">
          <span
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-[var(--azul)] to-[var(--morado)] text-[0.65rem] font-semibold text-white"
            aria-hidden
          >
            {iniciales(f.nombre)}
          </span>
          {f.nombre}
        </span>
      ),
    },
    { clave: "rol", titulo: "Rol", celda: (f) => <Chip>{ROL_LABEL[f.rol] ?? f.rol}</Chip> },
    { clave: "email", titulo: "Correo", celda: (f) => f.email ?? vacio },
    { clave: "telefono", titulo: "Teléfono", celda: (f) => f.telefono ?? vacio },
    // El PIN no se muestra: solo cómo va a entrar.
    { clave: "pin", titulo: "Entra con", celda: (f) => (f.email ? "Correo" : f.pin ? "PIN" : vacio) },
  ],
};

const PASO = 25;

type Props<T extends TipoImportacion> = {
  grupo: GrupoDelLote<T>;
  quitadas: ReadonlySet<string>;
  onQuitar: (clave: string) => void;
  onRestaurar: () => void;
};

export function TablaPrevia<T extends TipoImportacion>({ grupo, quitadas, onQuitar, onRestaurar }: Props<T>) {
  const [visibles, setVisibles] = useState(PASO);
  const columnas = COLUMNAS[grupo.tipo] as Columna<FilaDe<T>>[];
  const filas = grupo.filas.filter((f) => !quitadas.has(f.clave));
  const nQuitadas = grupo.filas.length - filas.length;

  return (
    <div className="space-y-3">
      {grupo.problemas.length > 0 && (
        <Problemas problemas={grupo.problemas} columnas={columnas} abierto={grupo.filas.length === 0} />
      )}

      {nQuitadas > 0 && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {nQuitadas} {nQuitadas === 1 ? "fila quitada" : "filas quitadas"}
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={onRestaurar}>
            <Undo2 className="size-3.5" aria-hidden />
            Deshacer
          </Button>
        </p>
      )}

      <div className="overflow-x-auto rounded-xl bg-card ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              {columnas.map((c) => (
                <TableHead key={c.clave} className={cn(c.derecha && "text-right")}>
                  {c.titulo}
                </TableHead>
              ))}
              <TableHead className="w-10">
                <span className="sr-only">Quitar</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.length === 0 && (
              <TableRow>
                <TableCell colSpan={columnas.length + 1} className="py-8 text-center text-sm text-muted-foreground">
                  Nada para guardar aquí.
                </TableCell>
              </TableRow>
            )}
            {filas.slice(0, visibles).map((f) => (
              <TableRow key={f.clave} className="group">
                {columnas.map((c) => (
                  <TableCell key={c.clave} className={cn(c.derecha && "text-right tabular-nums")}>
                    {c.celda(f.fila)}
                  </TableCell>
                ))}
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 opacity-40 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={() => onQuitar(f.clave)}
                    aria-label="No guardar esta fila"
                    title="No guardar esta fila"
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {filas.length > visibles && (
        <div className="text-center">
          <Button type="button" variant="outline" size="sm" onClick={() => setVisibles((v) => v + PASO * 2)}>
            Ver más ({(filas.length - visibles).toLocaleString("es-HN")})
          </Button>
        </div>
      )}
    </div>
  );
}

const MAX_PROBLEMAS = 100;

/** Filas que no se van a guardar, en rojo y con lo que traían, para que se vea qué corregir. */
function Problemas({
  problemas,
  columnas,
  abierto,
}: {
  problemas: ProblemaDelLote[];
  columnas: { clave: string; titulo: string }[];
  abierto: boolean;
}) {
  return (
    <details className="group/p rounded-xl bg-destructive/5 ring-1 ring-destructive/30" open={abierto}>
      <summary className="flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-medium text-destructive">
        <TriangleAlert className="size-4" aria-hidden />
        {problemas.length} {problemas.length === 1 ? "fila no se guarda" : "filas no se guardan"}
        <span className="ml-auto text-xs font-normal opacity-70 group-open/p:hidden">Ver</span>
      </summary>
      <div className="max-h-80 overflow-auto border-t border-destructive/20">
        <Table>
          <TableHeader>
            <TableRow>
              {columnas.map((c) => (
                <TableHead key={c.clave}>{c.titulo}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {problemas.slice(0, MAX_PROBLEMAS).map((p, i) => (
              <ProblemaFila key={`${p.archivo}-${p.linea}-${i}`} problema={p} columnas={columnas} />
            ))}
          </TableBody>
        </Table>
        {problemas.length > MAX_PROBLEMAS && (
          <p className="px-4 py-2 text-xs text-muted-foreground">Y {problemas.length - MAX_PROBLEMAS} más.</p>
        )}
      </div>
    </details>
  );
}

function ProblemaFila({ problema, columnas }: { problema: ProblemaDelLote; columnas: { clave: string }[] }) {
  const donde = problema.linea > 0 ? `${problema.archivo} · fila ${problema.linea}` : problema.archivo;
  return (
    <>
      {problema.linea > 0 && (
        <TableRow className="border-b-0 hover:bg-transparent">
          {columnas.map((c) => (
            <TableCell key={c.clave} className="pb-0 text-muted-foreground">
              {/* El PIN no se muestra ni cuando la fila tiene problemas; la foto, solo si había. */}
              {problema.valores[c.clave]
                ? c.clave === "pin"
                  ? "••••"
                  : c.clave === "imagen_url"
                    ? "Sí"
                    : problema.valores[c.clave]
                : vacio}
            </TableCell>
          ))}
        </TableRow>
      )}
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={columnas.length} className="pt-1 text-xs whitespace-normal">
          <span className="font-medium text-destructive">{problema.mensajes.join(" · ")}</span>
          <span className="ml-2 text-muted-foreground">{donde}</span>
        </TableCell>
      </TableRow>
    </>
  );
}
