import { redirect } from "next/navigation";

import { MarcoCuenta } from "@/components/marco-cuenta";
import { destinoDeSesion } from "@/lib/auth/acceso";
import { proveedoresActivos } from "@/lib/auth/oauth";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { CompletarRegistroForm } from "./completar-form";
import { RegistroForm } from "./registro-form";

export const metadata = { title: "Crear cuenta", alternates: { canonical: "/registro" } };

export default async function RegistroPage() {
  const sesion = await getSession();
  if (sesion) redirect(destinoDeSesion(sesion));

  // Entró con Google / Microsoft pero todavía no tiene empresa.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user?.email) {
    const meta = user.user_metadata ?? {};
    const nombre = String(meta.full_name ?? meta.name ?? meta.nombre ?? "");
    return (
      <MarcoCuenta ancho="sm">
        <div className="pt-6">
          <h1 className="sr-only">Crear tu empresa</h1>
          <CompletarRegistroForm email={user.email} nombre={nombre} />
        </div>
      </MarcoCuenta>
    );
  }

  return (
    <MarcoCuenta ancho="sm">
      <div className="pt-6">
        <h1 className="sr-only">Crear cuenta</h1>
        <RegistroForm proveedores={await proveedoresActivos()} />
      </div>
    </MarcoCuenta>
  );
}
