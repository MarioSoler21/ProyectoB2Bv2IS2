import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Users,
  Truck,
  Settings,
  BarChart3,
  Download,
  ArrowRight,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROL_LABEL } from "@/lib/admin-labels";
import { PRODUCTO } from "@/lib/branding";
import { seccionesPermitidas, type HrefSeccion } from "@/lib/auth/permisos";
import { destinoDeSesion, exigirSesion, RUTA_IMPORTAR } from "@/lib/auth/acceso";

const ACCESOS: Record<HrefSeccion, { label: string; desc: string; icon: LucideIcon }> = {
  "/mis-clientes": { label: "Mis clientes", desc: "Tu cartera y nuevo pedido", icon: Users },
  "/despacho": { label: "Despacho", desc: "Confirmar, preparar, despachar y entregar", icon: Truck },
  "/admin": { label: "Admin", desc: "Usuarios, clientes, catálogo y stock", icon: Settings },
  "/dashboard": { label: "Dashboard", desc: "Cómo va el negocio", icon: BarChart3 },
  "/descargas": { label: "Descargas", desc: "Reportes de pedidos en PDF o CSV", icon: Download },
};

export default async function HomePage() {
  const sesion = await exigirSesion();
  // /home es la puerta de entrada (la portada manda aquí a quien ya tiene sesión):
  // el admin de una empresa sin productos va primero a cargar el catálogo.
  if (destinoDeSesion(sesion) === RUTA_IMPORTAR) redirect(RUTA_IMPORTAR);

  const secciones = seccionesPermitidas(sesion.rol);

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold text-foreground">
          Hola, {sesion.usuarioNombre}
        </h1>
        <p className="text-sm text-muted-foreground">
          {sesion.nombreEmpresa} · {ROL_LABEL[sesion.rol] ?? sesion.rol}
        </p>
      </div>

      <p className="marco-pedidly mb-6 flex items-center gap-3 rounded-xl px-4 py-3 text-sm">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[oklch(0.55_0.2_258)] text-white">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <span>
          <span className="font-semibold">{PRODUCTO.lema}.</span>{" "}
          <span className="text-muted-foreground">
            Pedidly sugiere pedidos con tu historial y lee tu catálogo desde una foto o un Excel.
          </span>
        </span>
      </p>

      {secciones.length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          Tu rol todavía no tiene secciones en el panel. Si crees que es un error,
          habla con el administrador de tu empresa.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {secciones.map((href) => {
            const { label, desc, icon: Icon } = ACCESOS[href];
            return (
              <Link key={href} href={href} className="group block">
                {/* En el celular, fila compacta (ícono al lado); en pantallas grandes, tarjeta. */}
                <Card className="h-full py-3 transition-colors group-hover:bg-muted/50 sm:py-6">
                  <CardHeader className="flex items-center gap-3 px-4 sm:block sm:px-6">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground ring-1 ring-foreground/10 sm:mb-1 sm:size-9">
                      <Icon className="size-4.5" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1.5">
                      <CardTitle className="flex items-center justify-between">
                        {label}
                        <ArrowRight className="size-4 text-muted-foreground transition-opacity sm:opacity-0 sm:group-hover:opacity-100" />
                      </CardTitle>
                      <CardDescription>{desc}</CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
