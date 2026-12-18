"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { SubmitButton } from "@/app/(dashboard)/admin/_components/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ConfigFiscal } from "@/lib/data/facturacion";
import type { FacturaPdf } from "@/lib/facturacion/pdf";
import type { FormState } from "@/lib/validation/admin";

import { activarRango, anularFactura, crearRango, emitir, guardarDatosFiscales } from "./actions";

const INICIAL: FormState = { ok: false };

/** Avisa con un toast cuando la acción termina. */
function useAviso(estado: FormState, exito: string, alTerminar?: () => void) {
  const anterior = useRef(estado);
  useEffect(() => {
    if (estado === anterior.current) return;
    anterior.current = estado;
    if (estado.ok) {
      toast.success(exito);
      alTerminar?.();
    } else if (estado.error) toast.error(estado.error);
  }, [estado, exito, alTerminar]);
}

function Campo({
  nombre,
  etiqueta,
  errores,
  ayuda,
  children,
}: {
  nombre: string;
  etiqueta: string;
  errores?: Record<string, string[]>;
  ayuda?: string;
  children: React.ReactNode;
}) {
  const error = errores?.[nombre]?.[0];
  return (
    <div className="space-y-1.5">
      <Label htmlFor={nombre}>{etiqueta}</Label>
      {children}
      {error ? (
        <p id={`${nombre}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>
      )}
    </div>
  );
}

// --- Configuración -------------------------------------------------------------

export function FormDatosFiscales({ config }: { config: ConfigFiscal }) {
  const [estado, accion] = useActionState(guardarDatosFiscales, INICIAL);
  const [incluyen, setIncluyen] = useState(config.preciosIncluyenIsv);
  useAviso(estado, "Datos fiscales guardados");
  const e = estado.fieldErrors;
  return (
    <form action={accion} className="space-y-4">
      <Campo nombre="razon_social" etiqueta="Razón social" errores={e} ayuda="Tal como aparece en el RTN.">
        <Input id="razon_social" name="razon_social" defaultValue={config.razonSocial ?? ""} required />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo nombre="rtn" etiqueta="RTN de la empresa" errores={e}>
          <Input id="rtn" name="rtn" inputMode="numeric" defaultValue={config.rtn ?? ""} placeholder="0801-1990-123456" required />
        </Campo>
        <Campo nombre="telefono_fiscal" etiqueta="Teléfono" errores={e}>
          <Input id="telefono_fiscal" name="telefono_fiscal" defaultValue={config.telefono ?? ""} />
        </Campo>
      </div>
      <Campo nombre="direccion_fiscal" etiqueta="Dirección del establecimiento" errores={e}>
        <Input id="direccion_fiscal" name="direccion_fiscal" defaultValue={config.direccion ?? ""} required />
      </Campo>
      <Campo nombre="correo_fiscal" etiqueta="Correo" errores={e}>
        <Input id="correo_fiscal" name="correo_fiscal" type="email" defaultValue={config.correo ?? ""} />
      </Campo>
      <div className="flex items-start gap-3 rounded-lg border p-3">
        <Switch id="precios_incluyen_isv" checked={incluyen} onCheckedChange={setIncluyen} />
        <input type="hidden" name="precios_incluyen_isv" value={String(incluyen)} />
        <div>
          <Label htmlFor="precios_incluyen_isv">Los precios del catálogo ya incluyen ISV</Label>
          <p className="text-xs text-muted-foreground">
            Si está activo, la factura separa el ISV del precio. Si no, se lo suma.
          </p>
        </div>
      </div>
      <SubmitButton>Guardar datos fiscales</SubmitButton>
    </form>
  );
}

export function FormRango() {
  const formulario = useRef<HTMLFormElement>(null);
  const [estado, accion] = useActionState(crearRango, INICIAL);
  useAviso(estado, "Rango agregado", () => formulario.current?.reset());
  const e = estado.fieldErrors;
  return (
    <form ref={formulario} action={accion} className="space-y-4">
      <Campo nombre="cai" etiqueta="CAI" errores={e} ayuda="Como viene en la resolución del SAR.">
        <Input id="cai" name="cai" className="font-mono uppercase" placeholder="XXXXXX-XXXXXX-XXXXXX-XXXXXX-XXXXXX-XX" required />
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <Campo nombre="establecimiento" etiqueta="Establecimiento" errores={e}>
          <Input id="establecimiento" name="establecimiento" inputMode="numeric" defaultValue="000" required />
        </Campo>
        <Campo nombre="punto_emision" etiqueta="Punto de emisión" errores={e}>
          <Input id="punto_emision" name="punto_emision" inputMode="numeric" defaultValue="001" required />
        </Campo>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Campo nombre="desde" etiqueta="Desde (correlativo)" errores={e}>
          <Input id="desde" name="desde" type="number" min={1} defaultValue={1} required />
        </Campo>
        <Campo nombre="hasta" etiqueta="Hasta (correlativo)" errores={e}>
          <Input id="hasta" name="hasta" type="number" min={1} required />
        </Campo>
      </div>
      <Campo nombre="fecha_limite" etiqueta="Fecha límite de emisión" errores={e}>
        <Input id="fecha_limite" name="fecha_limite" type="date" required />
      </Campo>
      <SubmitButton>Agregar rango</SubmitButton>
    </form>
  );
}

export function BotonActivarRango({ id, activo }: { id: number; activo: boolean }) {
  const [estado, accion] = useActionState(activarRango, INICIAL);
  useAviso(estado, activo ? "Rango desactivado" : "Rango activado");
  return (
    <form action={accion}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="activo" value={String(!activo)} />
      <SubmitButton className="h-8 bg-transparent px-2 text-xs text-foreground ring-1 ring-foreground/15 hover:bg-muted">
        {activo ? "Desactivar" : "Activar"}
      </SubmitButton>
    </form>
  );
}

// --- Emitir --------------------------------------------------------------------

export type OpcionRango = { id: number; etiqueta: string };

export function FormEmitir({
  pedidoId,
  rangos,
  nombreSugerido,
  rtnSugerido,
}: {
  pedidoId: number;
  rangos: OpcionRango[];
  nombreSugerido: string;
  rtnSugerido: string;
}) {
  const [estado, accion] = useActionState(emitir, INICIAL);
  const [exonerado, setExonerado] = useState(false);
  useAviso(estado, "");
  const e = estado.fieldErrors;
  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="pedido_id" value={pedidoId} />
      <Campo nombre="rango_id" etiqueta="Rango (CAI)" errores={e}>
        <select
          id="rango_id"
          name="rango_id"
          defaultValue={rangos[0]?.id ?? ""}
          className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
          required
        >
          {rangos.map((r) => (
            <option key={r.id} value={r.id}>
              {r.etiqueta}
            </option>
          ))}
        </select>
      </Campo>
      <Campo nombre="cliente_nombre" etiqueta="Nombre del cliente en la factura" errores={e}>
        <Input id="cliente_nombre" name="cliente_nombre" defaultValue={nombreSugerido} maxLength={200} />
      </Campo>
      <Campo
        nombre="cliente_rtn"
        etiqueta="RTN del cliente"
        errores={e}
        ayuda="Vacío = consumidor final. Para crédito fiscal, el cliente necesita su RTN."
      >
        <Input id="cliente_rtn" name="cliente_rtn" inputMode="numeric" defaultValue={rtnSugerido} placeholder="0801-1990-123456" />
      </Campo>

      <div className="flex items-center gap-3">
        <Switch id="exonerado" checked={exonerado} onCheckedChange={setExonerado} />
        <Label htmlFor="exonerado">Cliente exonerado de ISV</Label>
      </div>
      {exonerado && (
        <div className="space-y-4 rounded-lg border p-3">
          <Campo nombre="constancia_exonerado" etiqueta="N.º de constancia de registro de exonerado" errores={e}>
            <Input id="constancia_exonerado" name="constancia_exonerado" required />
          </Campo>
          <Campo nombre="orden_compra_exenta" etiqueta="N.º de orden de compra exenta" errores={e}>
            <Input id="orden_compra_exenta" name="orden_compra_exenta" />
          </Campo>
          <Campo nombre="registro_sag" etiqueta="N.º de registro de la SAG" errores={e}>
            <Input id="registro_sag" name="registro_sag" />
          </Campo>
        </div>
      )}

      <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
        Al emitir se usa el siguiente número del rango. Una factura emitida no se edita: si tiene un error, se
        anula (el número queda registrado como anulado) y se emite otra.
      </p>
      <SubmitButton className="w-full sm:w-auto">Emitir factura</SubmitButton>
    </form>
  );
}

// --- Ver -------------------------------------------------------------------------

export function DescargarPdf({ factura }: { factura: FacturaPdf }) {
  const [generando, setGenerando] = useState(false);
  async function descargar() {
    setGenerando(true);
    try {
      const { descargarFacturaPdf } = await import("@/lib/facturacion/pdf");
      await descargarFacturaPdf(factura);
    } catch {
      toast.error("No se pudo generar el PDF.");
    } finally {
      setGenerando(false);
    }
  }
  return (
    <Button onClick={descargar} disabled={generando}>
      {generando ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
      Descargar PDF
    </Button>
  );
}

export function AnularFactura({ id, numero }: { id: number; numero: string }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState(anularFactura, INICIAL);
  useAviso(estado, `Factura ${numero} anulada`, () => setAbierto(false));
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-destructive">
          Anular factura
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={accion} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Anular la factura {numero}</DialogTitle>
            <DialogDescription>
              El número queda registrado como anulado y no se vuelve a usar. El pedido se puede facturar de nuevo.
              No se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <input type="hidden" name="id" value={id} />
          <Campo nombre="motivo" etiqueta="Motivo" errores={estado.fieldErrors}>
            <Textarea id="motivo" name="motivo" maxLength={300} required placeholder="Ej.: RTN del cliente equivocado" />
          </Campo>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <SubmitButton className="bg-destructive text-white hover:bg-destructive/90">Anular</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
