import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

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
import { cuentaDeCliente } from "@/lib/data/cuentas";
import { CONDICION_LABEL, METODO_LABEL, estadoDeCuenta, resumenCuenta } from "@/lib/domain/cuentas";
import { fechaCorta, hoyISO } from "@/lib/portal/fechas";
import { BotonAnularAbono, CondicionPedido, FormularioAbono } from "./formularios";

export const metadata = { title: "Estado de cuenta" };

const ESTADO_PEDIDO: Record<string, string> = { despachado: "Despachado", entregado: "Entregado" };

export default async function CuentaClientePage({ params }: { params: Promise<{ clienteId: string }> }) {
  const { clienteId } = await params;
  const sesion = await exigirPermiso("cuentas_por_cobrar");
  const cuenta = await cuentaDeCliente(sesion, Number(clienteId));
  if (cuenta === undefined) notFound();
  if (cuenta === null) {
    return (
      <main className="p-4 sm:p-6 lg:p-8">
        <p className="max-w-xl rounded-xl p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
          Falta aplicar la migración de crédito en la base de datos.
        </p>
      </main>
    );
  }

  const esAdmin = puede(sesion.rol, "administrar");
  const vigentes = cuenta.abonos.filter((a) => !a.anulado);
  const resumen = resumenCuenta(cuenta.cargos, vigentes);
  const movimientos = estadoDeCuenta(cuenta.cargos, vigentes).reverse();
  const anulados = cuenta.abonos.filter((a) => a.anulado);
  const { cliente } = cuenta;

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <Link href="/cuentas" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Cuentas por cobrar
        </Link>
        <h1 className="font-heading text-2xl font-semibold text-foreground">{cliente.negocio}</h1>
        <p className="text-sm text-muted-foreground">
          {cliente.contacto ?? "Sin contacto"}
          {cliente.telefono ? ` · ${cliente.telefono}` : ""} · Compra a{" "}
          {CONDICION_LABEL[cliente.condicion].toLowerCase()} por defecto
        </p>
      </div>

      <div className="grid max-w-2xl grid-cols-3 gap-3">
        <Cifra etiqueta="Comprado a crédito" valor={resumen.cargos} />
        <Cifra etiqueta="Abonado" valor={resumen.abonos} />
        <Cifra etiqueta="Saldo" valor={resumen.saldo} fuerte />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="min-w-0 space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold text-foreground">Movimientos</h2>
            {movimientos.length === 0 ? (
              <p className="rounded-xl border border-dashed py-6 text-center text-sm text-muted-foreground">
                Sin compras a crédito ni abonos todavía.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Detalle</TableHead>
                    <TableHead className="text-right">Cargo</TableHead>
                    <TableHead className="text-right">Abono</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                    {esAdmin && <TableHead />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movimientos.map((m) => (
                    <TableRow key={m.tipo === "cargo" ? `c${m.pedidoId}` : `a${m.abonoId}`}>
                      <TableCell className="whitespace-nowrap">{fechaCorta(m.fecha)}</TableCell>
                      <TableCell>
                        {m.tipo === "cargo"
                          ? `Pedido #${m.numeroPedido}`
                          : `Abono · ${METODO_LABEL[m.metodo]}${m.referencia ? ` · ${m.referencia}` : ""}`}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{m.tipo === "cargo" ? money.format(m.monto) : ""}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.tipo === "abono" ? money.format(m.monto) : ""}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{money.format(m.saldo)}</TableCell>
                      {esAdmin && (
                        <TableCell className="text-right">
                          {m.tipo === "abono" && <BotonAnularAbono id={m.abonoId} clienteId={cliente.id} />}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {anulados.length > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                {anulados.length} {anulados.length === 1 ? "abono anulado" : "abonos anulados"} (no cuentan en el saldo).
              </p>
            )}
          </div>

          {esAdmin && cuenta.pedidos.length > 0 && (
            <div>
              <h2 className="mb-1 text-sm font-semibold text-foreground">Pedidos despachados</h2>
              <p className="mb-2 text-xs text-muted-foreground">
                Si un pedido quedó con la condición equivocada, cámbiala aquí: el saldo se recalcula.
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Condición</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cuenta.pedidos.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>#{p.numero}</TableCell>
                      <TableCell className="whitespace-nowrap">{fechaCorta(p.fecha)}</TableCell>
                      <TableCell>{ESTADO_PEDIDO[p.estado] ?? p.estado}</TableCell>
                      <TableCell className="text-right tabular-nums">{money.format(p.total)}</TableCell>
                      <TableCell>
                        <Badge variant={p.condicion === "credito" ? "secondary" : "outline"}>
                          {CONDICION_LABEL[p.condicion]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <CondicionPedido pedidoId={p.id} clienteId={cliente.id} condicion={p.condicion} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>

        <aside>
          {resumen.saldo > 0 ? (
            <FormularioAbono clienteId={cliente.id} saldo={resumen.saldo} hoy={hoyISO()} />
          ) : (
            <p className="rounded-xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
              Este cliente no debe nada. Los abonos se registran cuando tiene saldo pendiente.
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}

function Cifra({ etiqueta, valor, fuerte = false }: { etiqueta: string; valor: number; fuerte?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ring-1 ${fuerte ? "bg-primary/5 ring-primary/20" : "bg-card ring-foreground/10"}`}>
      <p className="text-xs text-muted-foreground">{etiqueta}</p>
      <p className={`font-heading tabular-nums text-foreground ${fuerte ? "text-xl font-semibold" : "text-lg"}`}>
        {money.format(valor)}
      </p>
    </div>
  );
}
