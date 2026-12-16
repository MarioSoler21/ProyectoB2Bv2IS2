"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { Textarea } from "@/components/ui/textarea";
import {
  HORA_MAXIMA,
  HORA_MINIMA,
  MENSAJE_PREDETERMINADO,
  armarMensaje,
  segmentosSms,
  type CanalRecordatorio,
} from "@/lib/domain/recordatorio";
import type { ConfigRecordatorios } from "@/lib/data/recordatorios";
import type { FormState } from "@/lib/validation/admin";
import { Field, SelectField, SwitchField } from "../_components/entity-dialog";
import { SubmitButton } from "../_components/submit-button";
import { actualizarRecordatorios } from "./actions";

const initial: FormState = { ok: false };

const HORAS = Array.from({ length: HORA_MAXIMA - HORA_MINIMA + 1 }, (_, i) => {
  const h = HORA_MINIMA + i;
  const etiqueta = `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "a. m." : "p. m."}`;
  return { value: String(h), label: etiqueta };
});

export function RecordatoriosForm({
  config,
  empresa,
  proveedorListo,
  whatsappListo,
}: {
  config: ConfigRecordatorios;
  empresa: string;
  /** Hay proveedor de SMS (Twilio) configurado. */
  proveedorListo: boolean;
  /** Hay número de WhatsApp Business (Twilio) configurado. */
  whatsappListo: boolean;
}) {
  const [state, formAction] = useActionState(actualizarRecordatorios, initial);
  const [mensaje, setMensaje] = useState(config.mensaje ?? "");
  const [canal, setCanal] = useState<CanalRecordatorio>(config.canal);
  const esWhatsApp = canal === "whatsapp";
  const listo = esWhatsApp ? whatsappListo : proveedorListo;

  useEffect(() => {
    if (state.ok) toast.success("Recordatorios guardados.");
    else if (state.error && !state.fieldErrors) toast.error(state.error);
  }, [state]);

  const ejemplo = armarMensaje(mensaje, {
    negocio: "Ferretería Uno",
    contacto: "Ana",
    empresa,
    enlace: "https://www.pedidly.app/pedidos/abc123/cliente",
  }, canal);
  const { segmentos, caracteres } = segmentosSms(ejemplo);
  const errs = state.fieldErrors;

  return (
    <form action={formAction} className="max-w-xl space-y-4 rounded-xl p-4 ring-1 ring-foreground/10">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Mensajes a tus clientes</h2>
        <p className="text-xs text-muted-foreground">
          Si hoy es el día de pedido de un cliente (tiene plantilla para hoy o suele pedir este día) y a la hora
          elegida no ha pedido, le llega un recordatorio con el enlace de su portal. Uno por cliente al día, como
          máximo.
        </p>
      </div>

      {!listo && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          Modo de prueba: todavía no hay {esWhatsApp ? "número de WhatsApp Business" : "proveedor de SMS"}{" "}
          configurado, así que los envíos se registran como &quot;simulados&quot; y no sale ningún mensaje.
        </p>
      )}

      <SwitchField name="recordatorios_activo" label="Enviar recordatorios" defaultChecked={config.activo} />

      <SelectField
        name="recordatorios_canal"
        label="Por dónde"
        errors={errs}
        options={[
          { value: "whatsapp", label: "WhatsApp" },
          { value: "sms", label: "SMS" },
        ]}
        defaultValue={config.canal}
        onValueChange={(v) => setCanal(v === "whatsapp" ? "whatsapp" : "sms")}
      />

      <SelectField
        name="recordatorios_hora"
        label="Desde qué hora (hora de Honduras)"
        errors={errs}
        options={HORAS}
        defaultValue={String(config.hora)}
      />

      <Field
        label="Mensaje"
        name="recordatorios_mensaje"
        errors={errs}
        hint={
          esWhatsApp
            ? "Puedes usar {negocio}, {contacto}, {empresa} y {enlace}. Vacío = mensaje por defecto."
            : "Puedes usar {negocio}, {contacto}, {empresa} y {enlace}. Vacío = mensaje por defecto. Las tildes á í ó ú se quitan para que cueste 1 SMS."
        }
      >
        <Textarea
          id="recordatorios_mensaje"
          name="recordatorios_mensaje"
          rows={3}
          maxLength={300}
          placeholder={MENSAJE_PREDETERMINADO}
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
        />
      </Field>

      <div className="rounded-lg bg-muted/40 p-3 text-sm">
        <p className="mb-1 text-xs font-medium text-muted-foreground">Así le llega al cliente</p>
        <p className="break-words">{ejemplo}</p>
        {!esWhatsApp && (
          <p className={`mt-2 text-xs ${segmentos > 1 ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>
            {caracteres} caracteres · {segmentos === 1 ? "1 SMS" : `se cobra como ${segmentos} SMS`}
          </p>
        )}
      </div>

      <div className="border-t pt-4">
        <SwitchField
          name="whatsapp_confirmacion_activo"
          label="Confirmar cada pedido por WhatsApp"
          defaultChecked={config.confirmacionWhatsApp}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Al crearse un pedido (desde el portal o por un vendedor), el cliente recibe por WhatsApp el número de
          pedido, los productos y el total.
          {!whatsappListo && " Hoy queda como simulado: falta el número de WhatsApp Business."}
        </p>
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <SubmitButton>Guardar recordatorios</SubmitButton>
    </form>
  );
}
