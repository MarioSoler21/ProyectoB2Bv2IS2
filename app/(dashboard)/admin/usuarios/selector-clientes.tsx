"use client";

import { useId, useMemo, useState } from "react";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { coincideConsulta } from "@/lib/filtro-texto";

export type ClienteParaAsignar = {
  id: number;
  nombre: string;
  contacto: string | null;
  activo: boolean;
  vendedorId: number | null;
  /** Nombre del vendedor que lo tiene hoy. */
  vendedorNombre: string | null;
};

/**
 * Cartera del vendedor dentro del formulario de usuario: buscar, marcar y
 * desmarcar clientes. Envía un `clientes` por cada marcado (inputs ocultos,
 * así cuentan también los que el buscador esconde) y `cartera_enviada` para
 * que el servidor sepa que tiene que guardar la lista.
 */
export function SelectorClientes({
  clientes,
  usuarioId,
}: {
  clientes: ClienteParaAsignar[];
  /** Al editar: los que ya son suyos vienen marcados. */
  usuarioId?: number;
}) {
  const [marcados, setMarcados] = useState<Set<number>>(
    () =>
      new Set(
        clientes.filter((c) => usuarioId !== undefined && c.vendedorId === usuarioId).map((c) => c.id),
      ),
  );
  const [consulta, setConsulta] = useState("");
  // Solo para lectores de pantalla: avisa el resultado de las acciones en bloque.
  const [aviso, setAviso] = useState("");
  const idBase = useId();
  const idAyuda = `${idBase}-ayuda`;

  const visibles = useMemo(
    () => clientes.filter((c) => coincideConsulta([c.nombre, c.contacto], consulta)),
    [clientes, consulta],
  );
  const sinVendedor = clientes.filter((c) => c.activo && c.vendedorId === null && !marcados.has(c.id));

  function alternar(id: number, marcar: boolean) {
    setMarcados((previo) => {
      const nuevo = new Set(previo);
      if (marcar) nuevo.add(id);
      else nuevo.delete(id);
      return nuevo;
    });
  }

  // aria-disabled en vez de disabled: el botón no pierde el foco al quedar sin efecto.
  function marcarSinVendedor() {
    if (sinVendedor.length === 0) return;
    setMarcados((previo) => new Set([...previo, ...sinVendedor.map((c) => c.id)]));
    setAviso(
      sinVendedor.length === 1
        ? "Se marcó 1 cliente sin vendedor."
        : `Se marcaron ${sinVendedor.length} clientes sin vendedor.`,
    );
  }

  function quitarTodos() {
    if (marcados.size === 0) return;
    setMarcados(new Set());
    setAviso("Se quitaron todos los clientes.");
  }

  return (
    <fieldset className="space-y-2" aria-describedby={idAyuda}>
      <legend className="text-sm font-medium">Clientes de este vendedor</legend>
      <p id={idAyuda} className="text-xs text-muted-foreground">
        Marca los clientes que va a atender. Si un cliente ya era de otro vendedor, pasa a ser de este.
      </p>

      <input type="hidden" name="cartera_enviada" value="1" />
      {[...marcados].map((id) => (
        <input key={id} type="hidden" name="clientes" value={id} />
      ))}
      <p role="status" className="sr-only">
        {aviso}
      </p>

      {clientes.length === 0 ? (
        <p className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
          Todavía no hay clientes. Puedes crearlos en Admin → Clientes y asignarlos después.
        </p>
      ) : (
        <>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              // Enter en el buscador no debe guardar todo el formulario.
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Buscar cliente…"
              aria-label="Buscar cliente"
              className="pl-8"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={marcarSinVendedor}
              aria-disabled={sinVendedor.length === 0}
              className="aria-disabled:opacity-50"
            >
              Marcar los sin vendedor ({sinVendedor.length})
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={quitarTodos}
              aria-disabled={marcados.size === 0}
              className="aria-disabled:opacity-50"
            >
              Quitar todos
            </Button>
            <p className="ml-auto text-xs text-muted-foreground">
              {marcados.size === 1 ? "1 marcado" : `${marcados.size} marcados`}
            </p>
          </div>

          {visibles.length === 0 ? (
            <p className="rounded-lg p-3 text-sm text-muted-foreground ring-1 ring-foreground/10">
              Ningún cliente coincide con la búsqueda.
            </p>
          ) : (
            <ul className="max-h-60 divide-y overflow-y-auto rounded-lg ring-1 ring-foreground/10">
              {visibles.map((c) => (
                <FilaCliente
                  key={c.id}
                  cliente={c}
                  idBase={idBase}
                  marcado={marcados.has(c.id)}
                  usuarioId={usuarioId}
                  onCambio={(v) => alternar(c.id, v)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </fieldset>
  );
}

function FilaCliente({
  cliente: c,
  idBase,
  marcado,
  usuarioId,
  onCambio,
}: {
  cliente: ClienteParaAsignar;
  idBase: string;
  marcado: boolean;
  usuarioId?: number;
  onCambio: (marcado: boolean) => void;
}) {
  const idCasilla = `${idBase}-cliente-${c.id}`;
  const idNombre = `${idCasilla}-nombre`;
  const idDetalle = `${idCasilla}-detalle`;
  const deOtro = c.vendedorId !== null && c.vendedorId !== usuarioId;
  const detalle = [
    c.contacto,
    !c.activo && "Inactivo",
    c.vendedorId === null ? "Sin vendedor" : deOtro && `Hoy lo atiende ${c.vendedorNombre ?? "otro vendedor"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <label
        htmlFor={idCasilla}
        className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/50"
      >
        <Checkbox
          id={idCasilla}
          checked={marcado}
          onCheckedChange={(v) => onCambio(v === true)}
          aria-labelledby={idNombre}
          aria-describedby={detalle ? idDetalle : undefined}
        />
        <span className="min-w-0 flex-1">
          <span id={idNombre} className="block text-sm break-words">
            {c.nombre}
          </span>
          {detalle && (
            <span id={idDetalle} className="block text-xs break-words text-muted-foreground">
              {detalle}
            </span>
          )}
        </span>
      </label>
    </li>
  );
}
