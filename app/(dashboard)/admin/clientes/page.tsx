import { exigirPermiso } from "@/lib/auth/acceso";
import { listClientes, listVendedores, listZonas } from "@/lib/data/admin";
import { fiscalClientes } from "@/lib/data/facturacion";
import { clientesSinRecordatorios } from "@/lib/data/recordatorios";
import { TIPO_CLIENTE_LABEL } from "@/lib/admin-labels";
import { coincideConsulta } from "@/lib/filtro-texto";
import { BuscadorUrl } from "@/components/buscador-url";
import Link from "next/link";
import { CalendarDays, Tags } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminTabs } from "../_components/admin-tabs";
import { ActivoToggle } from "../_components/activo-toggle";
import { ClienteDialog } from "./cliente-dialog";
import { TokenCell } from "./token-cell";
import { setActivoCliente } from "./actions";

export default async function ClientesAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const tenant = await exigirPermiso("administrar");
  const [todos, zonas, vendedores, sinRecordatorios, fiscal] = await Promise.all([
    listClientes(tenant.id),
    listZonas(tenant.id),
    listVendedores(tenant.id),
    clientesSinRecordatorios(tenant.id),
    fiscalClientes(Number(tenant.id)),
  ]);

  const zonaNombre = new Map(zonas.map((z) => [z.id, z.nombre]));
  const vendedorNombre = new Map(vendedores.map((v) => [v.id, v.nombre]));
  const clientes = todos.filter((c) =>
    coincideConsulta(
      [
        c.nombre_negocio,
        c.nombre_contacto,
        c.telefono,
        c.zona_id ? zonaNombre.get(c.zona_id) : null,
        c.vendedor_id ? vendedorNombre.get(c.vendedor_id) : "sin asignar",
      ],
      q,
    ),
  );
  const sinVendedor = todos.filter((c) => c.activo && c.vendedor_id === null).length;

  const acciones = (c: (typeof clientes)[number]) => (
    <div className="flex justify-end gap-1">
      <Link
        href={`/admin/clientes/${c.id}/sugerido`}
        title="Pedido sugerido por día"
        aria-label={`Pedido sugerido de ${c.nombre_negocio}`}
        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
      >
        <CalendarDays />
      </Link>
      <Link
        href={`/admin/clientes/${c.id}/condiciones`}
        title="Precios y productos de este cliente"
        aria-label={`Precios y productos de ${c.nombre_negocio}`}
        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
      >
        <Tags />
      </Link>
      <ClienteDialog
        cliente={c}
        zonas={zonas}
        vendedores={vendedores}
        recibeRecordatorios={sinRecordatorios ? !sinRecordatorios.has(c.id) : undefined}
        fiscal={fiscal ? (fiscal.get(c.id) ?? { rtn: null, razonSocial: null }) : undefined}
      />
    </div>
  );

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <AdminTabs />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold text-foreground">
            Clientes
          </h1>
          <p className="text-sm text-muted-foreground">
            {q ? `${clientes.length} de ${todos.length}` : todos.length} en {tenant.nombreEmpresa}
            {sinVendedor > 0 && ` · ${sinVendedor} activos sin vendedor (ningún vendedor los ve)`}
          </p>
        </div>
        <ClienteDialog
          zonas={zonas}
          vendedores={vendedores}
          fiscal={fiscal ? { rtn: null, razonSocial: null } : undefined}
        />
      </div>

      <BuscadorUrl
        etiqueta="Buscar cliente"
        placeholder="Buscar por negocio, contacto, teléfono, zona o vendedor…"
        className="mb-4"
      />

      {/* Celular: una tarjeta por cliente con todo a la vista. */}
      <ul className="space-y-2 md:hidden">
        {clientes.length === 0 && (
          <li className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
            {q ? `Ningún cliente coincide con «${q}».` : "Sin clientes todavía."}
          </li>
        )}
        {clientes.map((c) => (
          <li
            key={c.id}
            className={`space-y-2 rounded-xl bg-card p-3 ring-1 ring-foreground/10 ${c.activo ? "" : "opacity-55"}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{c.nombre_negocio}</p>
                <p className="text-sm text-muted-foreground">
                  {c.nombre_contacto ?? "Sin contacto"}
                  {c.telefono ? ` · ${c.telefono}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {c.zona_id ? (zonaNombre.get(c.zona_id) ?? "Sin zona") : "Sin zona"} ·{" "}
                  {c.vendedor_id
                    ? (vendedorNombre.get(c.vendedor_id) ?? "Vendedor inactivo")
                    : "Sin vendedor"}
                </p>
              </div>
              <ActivoToggle id={c.id} activo={c.activo} action={setActivoCliente} />
            </div>
            <div className="flex items-center justify-between gap-2 border-t pt-2">
              <TokenCell id={c.id} token={c.token_unico} nombre={c.nombre_negocio} />
              {acciones(c)}
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl ring-1 ring-foreground/10 md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Negocio</TableHead>
              <TableHead>Contacto</TableHead>
              <TableHead>Zona</TableHead>
              <TableHead>Vendedor</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Portal</TableHead>
              <TableHead className="w-20">Activo</TableHead>
              <TableHead className="w-32 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clientes.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  {q ? `Ningún cliente coincide con «${q}».` : "Sin clientes todavía."}
                </TableCell>
              </TableRow>
            )}
            {clientes.map((c) => (
              <TableRow key={c.id} className={c.activo ? "" : "opacity-55"}>
                <TableCell className="font-medium text-foreground">
                  {c.nombre_negocio}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {c.nombre_contacto ?? "—"}
                  {c.telefono ? ` · ${c.telefono}` : ""}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {c.zona_id ? (zonaNombre.get(c.zona_id) ?? "—") : "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {c.vendedor_id ? (
                    (vendedorNombre.get(c.vendedor_id) ?? "Vendedor inactivo")
                  ) : (
                    <span className="italic">Sin asignar</span>
                  )}
                </TableCell>
                <TableCell>
                  {c.tipo_cliente ? (
                    <Badge variant="outline">
                      {TIPO_CLIENTE_LABEL[c.tipo_cliente] ?? c.tipo_cliente}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <TokenCell id={c.id} token={c.token_unico} nombre={c.nombre_negocio} />
                </TableCell>
                <TableCell>
                  <ActivoToggle
                    id={c.id}
                    activo={c.activo}
                    action={setActivoCliente}
                  />
                </TableCell>
                <TableCell className="text-right">
                  {acciones(c)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
