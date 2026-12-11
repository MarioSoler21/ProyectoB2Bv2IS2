"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NOMBRE_ERP, PROVEEDORES_ERP, type ProveedorErp } from "@/lib/domain/erp";
import type { FormState } from "@/lib/validation/admin";
import { Field, SwitchField } from "../_components/entity-dialog";
import { SubmitButton } from "../_components/submit-button";
import { desconectarErp, guardarConexionErp, sincronizarErpAhora } from "./actions";

const initial: FormState = { ok: false };

type Errores = Record<string, string[]> | undefined;

function Texto({
  name,
  label,
  hint,
  errors,
  defaultValue,
  placeholder,
  secreto = false,
}: {
  name: string;
  label: string;
  hint?: string;
  errors: Errores;
  defaultValue?: string;
  placeholder?: string;
  secreto?: boolean;
}) {
  return (
    <Field label={label} name={name} errors={errors} hint={hint}>
      <Input
        id={name}
        name={name}
        type={secreto ? "password" : "text"}
        autoComplete={secreto ? "new-password" : "off"}
        spellCheck={false}
        defaultValue={secreto ? undefined : defaultValue}
        placeholder={placeholder}
      />
    </Field>
  );
}

export function IntegracionErpForm({
  proveedorGuardado,
  config,
  activo,
}: {
  proveedorGuardado: ProveedorErp | null;
  config: Record<string, string>;
  activo: boolean;
}) {
  const [state, formAction] = useActionState(guardarConexionErp, initial);
  const [proveedor, setProveedor] = useState<ProveedorErp>(proveedorGuardado ?? "sap_b1");
  const [apiOdoo, setApiOdoo] = useState(config.api ?? "json2");

  useEffect(() => {
    if (state.ok) toast.success("Conexión probada y guardada.");
    else if (state.error && !state.fieldErrors) toast.error(state.error);
  }, [state]);

  const errs = state.fieldErrors;
  const mismo = proveedorGuardado === proveedor;
  const valor = (k: string) => (mismo ? config[k] : undefined);
  const guardada = mismo ? "Guardada · dejá vacío para conservarla" : undefined;

  return (
    <form action={formAction} className="max-w-xl space-y-4 rounded-xl p-4 ring-1 ring-foreground/10">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Conexión</h2>
        <p className="text-xs text-muted-foreground">
          Al guardar, Pedidly prueba la conexión; si no funciona, no se guarda nada. Las credenciales se guardan
          cifradas y no se vuelven a mostrar.
        </p>
      </div>

      <Field label="ERP" name="proveedor" errors={errs}>
        <input type="hidden" name="proveedor" value={proveedor} />
        <div className="grid gap-2 sm:grid-cols-3">
          {PROVEEDORES_ERP.map((p) => (
            <Button
              key={p}
              type="button"
              variant={p === proveedor ? "default" : "outline"}
              className="h-auto whitespace-normal py-2 text-xs"
              onClick={() => setProveedor(p)}
            >
              {NOMBRE_ERP[p]}
            </Button>
          ))}
        </div>
      </Field>

      {proveedor === "sap_b1" && (
        <div key="sap_b1" className="space-y-4">
          <Texto
            name="url"
            label="Dirección del Service Layer"
            hint="Con certificado válido y accesible desde internet. Ej.: https://sap.empresa.com:50000/b1s/v2"
            placeholder="https://servidor:50000/b1s/v2"
            errors={errs}
            defaultValue={valor("url")}
          />
          <Texto name="baseDatos" label="Base de datos de la compañía (CompanyDB)" errors={errs} defaultValue={valor("baseDatos")} />
          <Texto
            name="listaPrecios"
            label="Número de lista de precios (opcional)"
            hint="Vacío = no se traen precios y se conservan los de Pedidly."
            errors={errs}
            defaultValue={valor("listaPrecios")}
          />
          <Texto name="usuario" label="Usuario de SAP Business One" errors={errs} placeholder={guardada} secreto />
          <Texto name="contrasena" label="Contraseña" errors={errs} placeholder={guardada} secreto />
        </div>
      )}

      {proveedor === "odoo" && (
        <div key="odoo" className="space-y-4">
          <Texto name="url" label="Dirección de Odoo" placeholder="https://empresa.odoo.com" errors={errs} defaultValue={valor("url")} />
          <Texto name="baseDatos" label="Base de datos" errors={errs} defaultValue={valor("baseDatos")} />
          <Field label="Versión / API" name="api" errors={errs}>
            <input type="hidden" name="api" value={apiOdoo} />
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { v: "json2", l: "Odoo 19 o superior (JSON-2)" },
                { v: "jsonrpc", l: "Odoo 17 / 18 (JSON-RPC)" },
              ].map((o) => (
                <Button
                  key={o.v}
                  type="button"
                  variant={apiOdoo === o.v ? "default" : "outline"}
                  className="h-auto whitespace-normal py-2 text-xs"
                  onClick={() => setApiOdoo(o.v)}
                >
                  {o.l}
                </Button>
              ))}
            </div>
          </Field>
          {apiOdoo === "jsonrpc" && (
            <Texto name="usuario" label="Usuario (login) de Odoo" errors={errs} defaultValue={valor("usuario")} />
          )}
          <Texto name="apiKey" label="API key" hint="Preferencias → Seguridad de la cuenta → Nueva API key." errors={errs} placeholder={guardada} secreto />
        </div>
      )}

      {proveedor === "business_central" && (
        <div key="business_central" className="space-y-4">
          <Texto
            name="tenant"
            label="Tenant de Microsoft Entra"
            hint="Dominio (empresa.com) o ID del tenant."
            errors={errs}
            defaultValue={valor("tenant")}
          />
          <Texto name="entorno" label="Entorno" placeholder="production" errors={errs} defaultValue={valor("entorno") ?? "production"} />
          <Texto
            name="compania"
            label="Compañía (opcional)"
            hint="Nombre o ID. Vacío = la única que haya en el entorno."
            errors={errs}
            defaultValue={valor("compania")}
          />
          <Texto name="clientId" label="ID de la aplicación (client ID)" errors={errs} placeholder={guardada} secreto />
          <Texto name="clientSecret" label="Secreto de cliente (client secret)" errors={errs} placeholder={guardada} secreto />
        </div>
      )}

      <SwitchField name="activo" label="Sincronizar automáticamente cada hora" defaultChecked={activo} />

      <div className="flex justify-end">
        <SubmitButton>Probar y guardar</SubmitButton>
      </div>
    </form>
  );
}

export function SincronizarAhora() {
  const [state, formAction] = useActionState(sincronizarErpAhora, initial);
  useEffect(() => {
    if (state.ok) toast.success("Catálogo y existencias actualizados.");
    else if (state.error) toast.error(state.error);
  }, [state]);
  return (
    <form action={formAction}>
      <SubmitButton>Sincronizar ahora</SubmitButton>
    </form>
  );
}

export function Desconectar() {
  const [state, formAction] = useActionState(desconectarErp, initial);
  const [confirmar, setConfirmar] = useState(false);
  useEffect(() => {
    if (state.ok) toast.success("ERP desconectado.");
    else if (state.error) toast.error(state.error);
  }, [state]);
  if (!confirmar) {
    return (
      <Button type="button" variant="outline" onClick={() => setConfirmar(true)}>
        Desconectar
      </Button>
    );
  }
  return (
    <form action={formAction} className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">Se borran las credenciales; los productos quedan.</span>
      <Button type="button" variant="ghost" onClick={() => setConfirmar(false)}>
        Cancelar
      </Button>
      <SubmitButton className="bg-destructive text-white hover:bg-destructive/90">Sí, desconectar</SubmitButton>
    </form>
  );
}
