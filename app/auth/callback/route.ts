import { log } from "@/lib/observabilidad/log";
import { NextResponse, type NextRequest } from "next/server";

import { destinoDeSesion } from "@/lib/auth/acceso";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Vuelta de Google / Microsoft. Canjea el código por la sesión de Supabase y
 * manda a la persona adonde corresponda: si ya es parte de una empresa, a su
 * panel (o a pagar / a la carga inicial); si es nueva, a /registro para crear
 * su empresa con esa misma cuenta.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  if (!code) {
    // El proveedor devuelve ?error=access_denied si la persona cancela.
    const motivo = searchParams.get("error") === "access_denied" ? "cancelado" : "oauth";
    return NextResponse.redirect(new URL(`/login?error=${motivo}`, origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    log.error("auth.oauth_callback", { error });
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }

  const sesion = await getSession();
  const destino = sesion ? destinoDeSesion(sesion) : "/registro";
  return NextResponse.redirect(new URL(destino, origin));
}
