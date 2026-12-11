import { log } from "@/lib/observabilidad/log";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { destinoDeSesion } from "@/lib/auth/acceso";
import { COOKIE_VINCULO } from "@/lib/auth/oauth";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Vuelta de Google / Microsoft. Canjea el código por la sesión de Supabase y
 * manda a la persona adonde corresponda: si ya es parte de una empresa, a su
 * panel (o a pagar / a la carga inicial); si es nueva, a /registro para crear
 * su empresa con esa misma cuenta. Si viene de "Conectar Google/Microsoft"
 * en Mi cuenta (cookie COOKIE_VINCULO), vuelve a /cuenta con el resultado.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  const cookieStore = await cookies();
  const esVinculo = cookieStore.has(COOKIE_VINCULO);
  if (esVinculo) {
    cookieStore.delete({ name: COOKIE_VINCULO, path: "/auth" });
    return vueltaDeVinculo(request, code);
  }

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

/** Fin de "Conectar Google/Microsoft": la sesión ya existía, solo se suma la cuenta. */
async function vueltaDeVinculo(request: NextRequest, code: string | null) {
  const { origin, searchParams } = request.nextUrl;
  const volver = (estado: string) => NextResponse.redirect(new URL(`/cuenta?estado=${estado}`, origin));

  if (!code) {
    const motivo = searchParams.get("error_code") ?? searchParams.get("error");
    if (motivo === "access_denied") return volver("cancelado");
    if (motivo === "identity_already_exists") return volver("ya-usada");
    log.error("auth.vincular_callback", { motivo });
    return volver("error");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    log.error("auth.vincular_canje", { code: error.code });
    return volver(error.code === "identity_already_exists" ? "ya-usada" : "error");
  }
  return volver("conectada");
}
