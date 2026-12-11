"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck } from "lucide-react";

/**
 * Resultado de "Conectar Google/Microsoft" al volver del proveedor
 * (/cuenta?estado=…). Solo códigos conocidos con textos fijos: nunca se
 * muestra lo que venga en la URL. Toma el foco al aparecer (después de una
 * redirección, una región viva no se anuncia sola) y limpia la URL para que
 * el aviso no vuelva al recargar.
 */
const MENSAJES: Record<string, { ok: boolean; texto: string }> = {
  conectada: { ok: true, texto: "Cuenta conectada. Desde ahora puedes entrar con ese botón en el login." },
  cancelado: { ok: false, texto: "Cancelaste la conexión. No se cambió nada." },
  "ya-usada": {
    ok: false,
    texto: "Esa cuenta de Google o Microsoft ya está conectada a otro usuario de Pedidly.",
  },
  desactivado: {
    ok: false,
    texto:
      "Conectar cuentas todavía no está activado. Pídele al administrador de Pedidly que lo active en Supabase.",
  },
  proveedor: { ok: false, texto: "Ese proveedor no está disponible por ahora." },
  prueba: { ok: false, texto: "Con el login de prueba no se pueden conectar cuentas." },
  error: { ok: false, texto: "No pudimos conectar la cuenta. Inténtalo de nuevo." },
};

export function AvisoEstado({ estado }: { estado?: string }) {
  const router = useRouter();
  const [mensaje] = useState(() => (estado ? (MENSAJES[estado] ?? null) : null));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mensaje) return;
    ref.current?.focus();
    router.replace("/cuenta", { scroll: false });
  }, [mensaje, router]);

  if (!mensaje) return null;
  const Icono = mensaje.ok ? CircleCheck : CircleAlert;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={mensaje.ok ? "status" : "alert"}
      className={`mb-6 flex max-w-xl items-start gap-2 rounded-lg p-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
        mensaje.ok
          ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
          : "bg-destructive/10 text-destructive"
      }`}
    >
      <Icono className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{mensaje.texto}</p>
    </div>
  );
}
