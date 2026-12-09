import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { COOKIE_FAKE, FAKE_LOGIN_ENABLED } from "@/lib/auth/fake-login";

/**
 * Prefijo de la cookie de sesión de ESTE proyecto: `sb-<ref>-auth-token`
 * (el ref es el subdominio de NEXT_PUBLIC_SUPABASE_URL). Cookies de otro
 * proyecto que hayan quedado en el navegador no cuentan.
 */
const COOKIE_SUPABASE = (() => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return url ? `sb-${new URL(url).hostname.split(".")[0]}-auth-token` : "sb-";
})();

/**
 * ¿El navegador trae una sesión? Solo mira si existen las cookies (no las
 * valida): la de Supabase Auth (a veces partida en `.0`, `.1`…; no el
 * `-code-verifier`) o la del login de prueba.
 */
export function traeCookieDeSesion(request: NextRequest): boolean {
  if (FAKE_LOGIN_ENABLED && request.cookies.has(COOKIE_FAKE)) return true;
  return request.cookies
    .getAll()
    .some(({ name }) => name === COOKIE_SUPABASE || name.startsWith(`${COOKIE_SUPABASE}.`));
}

/**
 * Refresca la sesion de Supabase Auth en cada request (necesario con el
 * patron de cookies de @supabase/ssr) antes de que llegue a Server
 * Components/API routes.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Sin cookie de Supabase no hay nada que refrescar: el visitante anónimo
  // (portada, login, registro, portal del cliente) no espera a Supabase.
  if (!traeCookieDeSesion(request)) return response;

  // Con la sesión de prueba no hay JWT de Supabase que refrescar.
  if (FAKE_LOGIN_ENABLED && request.cookies.has(COOKIE_FAKE)) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Refresca el JWT si expiró (así app_metadata.tenant_id siempre viaja
  // actualizado a Postgres). getClaims verifica la firma con las llaves
  // públicas del proyecto (ES256, cacheadas): no consulta a Supabase Auth en
  // cada request como getUser.
  await supabase.auth.getClaims();

  return response;
}
