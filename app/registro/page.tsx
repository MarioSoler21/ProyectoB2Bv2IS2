import { redirect } from "next/navigation";

import { MarcoCuenta } from "@/components/marco-cuenta";
import { destinoDeSesion } from "@/lib/auth/acceso";
import { getSession } from "@/lib/session";
import { RegistroForm } from "./registro-form";

export const metadata = { title: "Crear cuenta", alternates: { canonical: "/registro" } };

export default async function RegistroPage() {
  const sesion = await getSession();
  if (sesion) redirect(destinoDeSesion(sesion));

  return (
    <MarcoCuenta ancho="sm">
      <div className="pt-6">
        <h1 className="sr-only">Crear cuenta</h1>
        <RegistroForm />
      </div>
    </MarcoCuenta>
  );
}
