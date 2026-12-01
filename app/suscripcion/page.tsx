import Link from "next/link";
import { redirect } from "next/navigation";

import { salirDelTenant } from "@/app/(dashboard)/actions";
import { MarcoCuenta } from "@/components/marco-cuenta";
import { Button } from "@/components/ui/button";
import { destinoDeSesion } from "@/lib/auth/acceso";
import { puede } from "@/lib/auth/permisos";
import { PAGO_SIMULADO_ENABLED, type EstadoSuscripcion } from "@/lib/cuenta";
import { getPlan } from "@/lib/planes";
import { getSession } from "@/lib/session";
import { PagoForm } from "./pago-form";

export const metadata = { title: "Suscripción" };

const TITULO: Record<EstadoSuscripcion, string> = {
  pendiente: "Activa tu cuenta",
  vencida: "Tu mensualidad venció",
  cancelada: "Tu suscripción está cancelada",
  activa: "Tu suscripción",
};

function fecha(iso: string) {
  return new Intl.DateTimeFormat("es-HN", { dateStyle: "long", timeZone: "America/Tegucigalpa" }).format(
    new Date(iso),
  );
}

export default async function SuscripcionPage() {
  const sesion = await getSession();
  if (!sesion) redirect("/login");

  const { cuenta } = sesion;
  const esAdmin = puede(sesion.rol, "administrar");
  const activa = cuenta.suscripcion === "activa";
  const plan = getPlan(cuenta.plan);

  return (
    <MarcoCuenta
      acciones={
        <form action={salirDelTenant}>
          <Button type="submit" variant="ghost" size="sm">
            Cerrar sesión
          </Button>
        </form>
      }
    >
      <div className="space-y-6 pt-4">
        <div>
          <p className="text-sm text-muted-foreground">{sesion.nombreEmpresa}</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            <span className="texto-degradado">{TITULO[cuenta.suscripcion]}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activa
              ? cuenta.venceEl
                ? `Plan ${plan?.nombre ?? cuenta.plan}, pagado hasta el ${fecha(cuenta.venceEl)}. Puedes pagar otro mes por adelantado: se suma al final.`
                : `Plan ${plan?.nombre ?? cuenta.plan}, activo.`
              : cuenta.suscripcion === "vencida" && cuenta.venceEl
                ? `Venció el ${fecha(cuenta.venceEl)}. Tus datos están guardados: paga el mes para seguir usando Pedidly.`
                : "Elige tu plan y paga el primer mes. Después cargas tu equipo, tu catálogo y tus clientes."}
          </p>
        </div>

        {esAdmin ? (
          <PagoForm
            planActual={cuenta.plan}
            simulado={PAGO_SIMULADO_ENABLED}
            textoBoton={activa ? "Pagar otro mes" : "Pagar y activar"}
          />
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            {activa
              ? "La mensualidad la administra el admin de tu empresa."
              : "Tu empresa tiene la mensualidad pendiente. Pídele al administrador que la pague para volver a entrar."}
          </p>
        )}

        {activa && (
          <Button asChild variant="outline">
            <Link href={destinoDeSesion(sesion)}>Volver al panel</Link>
          </Button>
        )}
      </div>
    </MarcoCuenta>
  );
}
