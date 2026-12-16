"use client";

import { CONDICIONES_PAGO, CONDICION_LABEL, type CondicionPago } from "@/lib/domain/cuentas";
import { Plus, Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TIPOS_CLIENTE } from "@/lib/validation/admin";
import { TIPO_CLIENTE_LABEL } from "@/lib/admin-labels";
import type { ClienteRow } from "@/lib/data/admin";
import {
  EntityDialog,
  Field,
  SelectField,
  SwitchField,
} from "../_components/entity-dialog";
import { crearCliente, actualizarCliente } from "./actions";

type Opcion = { id: number; nombre: string };

const TIPO_OPTS = TIPOS_CLIENTE.map((t) => ({
  value: t,
  label: TIPO_CLIENTE_LABEL[t],
}));

export function ClienteDialog({
  cliente,
  zonas,
  vendedores,
  recibeRecordatorios,
  condicionPago,
}: {
  cliente?: ClienteRow;
  zonas: Opcion[];
  vendedores: Opcion[];
  /** undefined = la migración de recordatorios no está aplicada: no se muestra. */
  recibeRecordatorios?: boolean;
  /** Contado o crédito por defecto. undefined = falta la migración de crédito. */
  condicionPago?: CondicionPago;
}) {
  const editar = !!cliente;
  const zonaOpts = zonas.map((z) => ({ value: String(z.id), label: z.nombre }));
  const vendedorOpts = vendedores.map((v) => ({ value: String(v.id), label: v.nombre }));

  return (
    <EntityDialog
      trigger={
        editar ? (
          <Button variant="ghost" size="icon-sm" aria-label="Editar">
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button size="sm">
            <Plus className="size-4" />
            Nuevo cliente
          </Button>
        )
      }
      title={editar ? "Editar cliente" : "Nuevo cliente"}
      action={editar ? actualizarCliente : crearCliente}
    >
      {(errors) => (
        <>
          {editar && <input type="hidden" name="id" value={cliente.id} />}
          <Field label="Nombre del negocio" name="nombre_negocio" errors={errors}>
            <Input
              id="nombre_negocio"
              name="nombre_negocio"
              defaultValue={cliente?.nombre_negocio ?? ""}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Contacto" name="nombre_contacto" errors={errors}>
              <Input
                id="nombre_contacto"
                name="nombre_contacto"
                defaultValue={cliente?.nombre_contacto ?? ""}
              />
            </Field>
            <Field label="Teléfono" name="telefono" errors={errors}>
              <Input
                id="telefono"
                name="telefono"
                defaultValue={cliente?.telefono ?? ""}
              />
            </Field>
          </div>
          <Field label="Dirección" name="direccion" errors={errors}>
            <Input
              id="direccion"
              name="direccion"
              defaultValue={cliente?.direccion ?? ""}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              name="zona_id"
              label="Zona"
              errors={errors}
              options={zonaOpts}
              defaultValue={cliente?.zona_id ? String(cliente.zona_id) : ""}
              includeNone
              noneLabel="Sin zona"
            />
            <SelectField
              name="tipo_cliente"
              label="Tipo"
              errors={errors}
              options={TIPO_OPTS}
              defaultValue={cliente?.tipo_cliente ?? ""}
              includeNone
            />
          </div>
          <SelectField
            name="vendedor_id"
            label="Vendedor"
            errors={errors}
            options={vendedorOpts}
            defaultValue={cliente?.vendedor_id ? String(cliente.vendedor_id) : ""}
            includeNone
            noneLabel="Sin asignar"
          />
          <Field label="Notas" name="notas" errors={errors}>
            <Textarea
              id="notas"
              name="notas"
              rows={2}
              defaultValue={cliente?.notas ?? ""}
            />
          </Field>
          <SwitchField
            name="activo"
            label="Activo"
            defaultChecked={cliente?.activo ?? true}
          />
          {condicionPago !== undefined && (
            <SelectField
              name="condicion_pago"
              label="Condición de pago"
              errors={errors}
              options={CONDICIONES_PAGO.map((c) => ({ value: c, label: CONDICION_LABEL[c] }))}
              defaultValue={condicionPago}
            />
          )}
          {recibeRecordatorios !== undefined && (
            <SwitchField
              name="recibir_recordatorios"
              label="Recordatorios por SMS"
              defaultChecked={recibeRecordatorios}
            />
          )}
        </>
      )}
    </EntityDialog>
  );
}
