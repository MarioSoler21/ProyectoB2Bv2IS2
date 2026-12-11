import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { getSesionFake } from "@/lib/auth/fake-login";
import {
  COOKIE_VINCULO,
  PROVEEDORES_OAUTH,
  esProveedorOAuth,
  proveedoresActivos,
} from "@/lib/auth/oauth";
import { log } from "@/lib/observabilidad/log";
import { createClient } from "@/lib/supabase/server";

/**
 * Conecta Google o Microsoft a la cuenta del usuario que ya entró (Mi
 * cuenta), aunque ese correo sea distinto del de Pedidly. Después puede
 * entrar con ese botón en el login. Usa linkIdentity de Supabase, que exige
 * "Manual linking" activado en Authentication → Sign In / Providers.
 *
 * Vuelve por el mismo /auth/callback que el login (no hace falta otra URL
 * permitida en Supabase); la cookie COOKIE_VINCULO le avisa que es una
 * conexión y que tiene que volver a /cuenta.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const volver = (estado: string) => NextResponse.redirect(new URL(`/cuenta?estado=${estado}`, origin));

  const proveedor = searchParams.get("proveedor");
  if (!esProveedorOAuth(proveedor) || !(await proveedoresActivos()).includes(proveedor)) {
    return volver("proveedor");
  }
  if (await getSesionFake()) return volver("prueba");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin));

  const config = PROVEEDORES_OAUTH[proveedor];
  const { data, error } = await supabase.auth.linkIdentity({
    provider: config.supabase,
    options: {
      redirectTo: `${origin}/auth/callback`,
      scopes: config.scopes,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data?.url) {
    log.error("auth.vincular_inicio", { proveedor, code: error?.code });
    const desactivado = /manual linking/i.test(error?.message ?? "") || error?.code === "manual_linking_disabled";
    return volver(desactivado ? "desactivado" : "error");
  }

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_VINCULO, proveedor, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/auth",
    maxAge: 600,
  });
  return NextResponse.redirect(data.url);
}
