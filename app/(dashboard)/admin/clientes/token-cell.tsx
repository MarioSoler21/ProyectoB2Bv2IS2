"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Copy, RefreshCw, Loader2, MessageCircle } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { enlaceWhatsApp, mensajePortal } from "@/lib/domain/whatsapp";
import type { FormState } from "@/lib/validation/admin";
import { regenerarTokenCliente } from "./actions";

const initial: FormState = { ok: false };

export function TokenCell({
  id,
  token,
  nombre,
  telefono,
  empresa,
}: {
  id: number;
  token: string;
  /** Nombre del negocio, para que la confirmación diga de quién es el link. */
  nombre: string;
  /** Teléfono del cliente: el botón de WhatsApp abre su chat directo. */
  telefono: string | null;
  /** Nombre de la empresa, para el mensaje de WhatsApp. */
  empresa: string;
}) {
  const [state, formAction] = useActionState(regenerarTokenCliente, initial);
  const [confirmando, setConfirmando] = useState(false);

  useEffect(() => {
    if (state.ok) {
      toast.success("Link nuevo listo. El anterior dejó de servir.");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setConfirmando(false);
    } else if (state.error) toast.error(state.error);
  }, [state]);

  // Siempre en el dominio oficial (NEXT_PUBLIC_SITE_URL), aunque el admin
  // esté entrando por otra dirección; en local, la de la página.
  const urlPortal = () =>
    new URL(`/pedidos/${token}/cliente`, process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin).toString();

  const copiar = async () => {
    const url = urlPortal();
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link del portal copiado.");
    } catch {
      toast.error("No se pudo copiar. Link: " + url);
    }
  };

  return (
    <div className="flex items-center gap-1">
      <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
        {token.slice(0, 8)}…
      </code>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Copiar link del portal"
        onClick={copiar}
      >
        <Copy className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400"
        aria-label={`Enviar link del portal por WhatsApp a ${nombre}`}
        title={telefono ? "Enviar por WhatsApp" : "Enviar por WhatsApp (sin teléfono: eliges el contacto)"}
        onClick={() => {
          const texto = mensajePortal({ negocio: nombre, empresa, enlace: urlPortal() });
          window.open(enlaceWhatsApp(telefono, texto), "_blank", "noopener,noreferrer");
        }}
      >
        <MessageCircle className="size-3.5" />
      </Button>
      {/* Separado de "Copiar" y con confirmación: un clic de más deja sin servir el link del cliente. */}
      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="ml-3 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            aria-label="Generar un link nuevo"
            title="Generar un link nuevo"
          >
            <RefreshCw className="size-3.5" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Generar un link nuevo para «{nombre}»?</AlertDialogTitle>
            <AlertDialogDescription>
              El link que el cliente tiene ahora deja de funcionar y vas a tener que mandarle el
              nuevo. Úsalo solo si el link se compartió con quien no debía.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <form action={formAction}>
              <input type="hidden" name="id" value={id} />
              <RegenBtn />
            </form>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RegenBtn() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="destructive" disabled={pending}>
      {pending && <Loader2 className="animate-spin" />}
      Generar link nuevo
    </Button>
  );
}
