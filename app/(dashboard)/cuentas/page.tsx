import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { BuscadorUrl } from "@/components/buscador-url";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { money } from "@/lib/admin-labels";
import { exigirPermiso } from "@/lib/auth/acceso";
import { puede } from "@/lib/auth/permisos";
import { clientesConSaldo } from "@/lib/data/cuentas";
import { CONDICION_LABEL, centavos } from "@/lib/domain/cuentas";
import { coincideConsulta } from "@/lib/filtro-texto";

export const metadata = { title: "Cuentas por cobrar" };

export default async function CuentasPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const sesion = await exigirPermiso("cuentas_por_cobrar");
  const todos = await clientesConSaldo(sesion);

  if (!todos) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <h1 className="mb-2 font-heading text-2xl font-semibold text-foreground">Cuentas por cobrar</h1>
        <p className="max-w-xl rounded-xl p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
          Falta aplicar la migración de crédito en la base de datos.
        </p>
      </main>
    );
  }

  const clientes = todos.filter((c) => coincideConsulta([c.negocio, c.contacto, c.telefono], q));
  const porCobrar = centavos(todos.reduce((s, c) => s + Math.max(c.saldo, 0), 0));
  const conSaldo = todos.filter((c) => c.saldo > 0).length;
  const veTodos = puede(sesion.rol, "ver_todos_los_clientes");

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold text-foreground">Cuentas por cobrar</h1>
        <p className="text-sm text-muted-foreground">
          {veTodos ? "Todos los clientes" : "Tus clientes"} que compran a crédito. Un pedido a crédito suma a la
          cuenta cuando se despacha; los abonos la bajan.
        </p>
      </div>

      <div className="mb-6 grid max-w-xl grid-cols-2 gap-3">
        <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-xs text-muted-foreground">Por cobrar</p>
          <p className="font-heading text-2xl font-semibold tabular-nums text-foreground">{money.format(porCobrar)}</p>
        </div>
        <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-xs text-muted-foreground">Clientes con saldo</p>
          <p className="font-heading text-2xl font-semibold tabular-nums text-foreground">{conSaldo}</p>
        </div>
      </div>

      {todos.length > 0 && (
        <BuscadorUrl etiqueta="Buscar cliente" placeholder="Buscar por negocio, contacto o teléfono…" className="mb-4" />
      )}

      {clientes.length === 0 ? (
        <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
          {q
            ? `Ningún cliente coincide con «${q}».`
            : "Todavía no hay ventas a crédito. Marca a un cliente como «Crédito» en Admin → Clientes, o elige «Crédito» al crear el pedido."}
        </p>
      ) : (
        <>
          {/* Celular: tarjetas. */}
          <ul className="space-y-2 md:hidden">
            {clientes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/cuentas/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{c.negocio}</p>
                    <p className="text-xs text-muted-foreground">
                      {CONDICION_LABEL[c.condicion]} · abonado {money.format(c.abonos)}
                    </p>
                  </div>
                  <span className={`shrink-0 font-semibold tabular-nums ${c.saldo > 0 ? "text-foreground" : "text-muted-foreground"}`}>
                    {money.format(c.saldo)}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Condición</TableHead>
                  <TableHead className="text-right">Comprado a crédito</TableHead>
                  <TableHead className="text-right">Abonado</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientes.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/cuentas/${c.id}`} className="font-medium text-foreground hover:underline">
                        {c.negocio}
                      </Link>
                      {c.contacto && <p className="text-xs text-muted-foreground">{c.contacto}</p>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.condicion === "credito" ? "secondary" : "outline"}>
                        {CONDICION_LABEL[c.condicion]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{money.format(c.cargos)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money.format(c.abonos)}</TableCell>
                    <TableCell className={`text-right font-semibold tabular-nums ${c.saldo > 0 ? "" : "text-muted-foreground"}`}>
                      {money.format(c.saldo)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/cuentas/${c.id}`} className="text-sm text-primary hover:underline">
                        Ver cuenta
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </main>
  );
}
