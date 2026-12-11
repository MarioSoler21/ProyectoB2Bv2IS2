import type { Metadata } from "next";

import { exigirSesion } from "@/lib/auth/acceso";
import { getSesionFake } from "@/lib/auth/fake-login";
import { nombreDeProveedorSupabase, proveedoresActivos, PROVEEDORES_OAUTH } from "@/lib/auth/oauth";
import { ROL_LABEL } from "@/lib/admin-labels";
import { createClient } from "@/lib/supabase/server";
import { AvisoEstado } from "./aviso-estado";
import { CuentasConectadas, type CuentaConectada } from "./cuentas-conectadas";
import { FormContrasena } from "./form-contrasena";

export const metadata: Metadata = { title: "Mi cuenta" };

/**
 * Mi cuenta: para todos los roles que entran con correo. Cambiar la
 * contraseña y conectar Google / Microsoft para entrar con un toque.
 */
export default async function CuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const sesion = await exigirSesion();
  const { estado } = await searchParams;
  const esPrueba = (await getSesionFake()) !== null;

  let email = sesion.email;
  let tieneContrasena = false;
  let conectadas: CuentaConectada[] = [];
  let totalIdentidades = 0;
  if (!esPrueba) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    email = user?.email ?? email;
    const identidades = user?.identities ?? [];
    totalIdentidades = identidades.length;
    tieneContrasena = identidades.some((i) => i.provider === "email");
    conectadas = identidades.flatMap((i) => {
      const nombre = nombreDeProveedorSupabase(i.provider);
      if (!nombre) return [];
      const correo = typeof i.identity_data?.email === "string" ? i.identity_data.email : null;
      return [{ identidadId: i.identity_id, proveedor: i.provider, nombre, correo }];
    });
  }

  const activos = await proveedoresActivos();
  const porConectar = activos
    .filter((p) => !conectadas.some((c) => c.proveedor === PROVEEDORES_OAUTH[p].supabase))
    .map((p) => ({ clave: p, nombre: PROVEEDORES_OAUTH[p].nombre }));

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="font-heading text-xl font-semibold text-foreground">Mi cuenta</h1>
        <p className="text-sm break-words text-muted-foreground">
          {sesion.usuarioNombre} · {email} · {ROL_LABEL[sesion.rol] ?? sesion.rol}
        </p>
      </div>

      <AvisoEstado estado={estado} />

      {esPrueba ? (
        <p className="max-w-xl rounded-lg bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
          Entraste con el login de prueba: acá no se puede cambiar la contraseña ni conectar cuentas.
          Entra con un usuario real para hacerlo.
        </p>
      ) : (
        <div className="grid max-w-xl gap-6">
          <FormContrasena email={email} tieneContrasena={tieneContrasena} />
          <CuentasConectadas
            conectadas={conectadas}
            porConectar={porConectar}
            puedeDesconectar={totalIdentidades > 1}
          />
        </div>
      )}
    </main>
  );
}
