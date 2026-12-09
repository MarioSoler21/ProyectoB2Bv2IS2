/**
 * Entrar con Google o Microsoft (Supabase Auth, OAuth con PKCE).
 *
 * Flujo: /auth/oauth?proveedor=google → Supabase → Google → /auth/callback,
 * que canjea el código por la sesión. Si el correo ya tenía cuenta en Pedidly
 * (verificado por el proveedor), Supabase la vincula sola y la persona entra a
 * su empresa. Si es alguien nuevo, va a /registro a crear su empresa.
 *
 * Cada proveedor se activa en Supabase (Authentication → Providers) con su
 * Client ID y secret; acá solo se lista cuáles mostrar
 * (NEXT_PUBLIC_OAUTH_PROVEEDORES, por defecto los dos).
 */

export const PROVEEDORES_OAUTH = {
  google: { nombre: "Google", supabase: "google", scopes: undefined },
  // Microsoft en Supabase se llama "azure". El scope email hace falta para
  // recibir el correo de cuentas personales y de trabajo.
  microsoft: { nombre: "Microsoft", supabase: "azure", scopes: "email openid profile" },
} as const;

export type ProveedorOAuth = keyof typeof PROVEEDORES_OAUTH;

export function esProveedorOAuth(valor: string | null): valor is ProveedorOAuth {
  return valor !== null && Object.hasOwn(PROVEEDORES_OAUTH, valor);
}

/** Proveedores a mostrar en el login y el registro. */
export function proveedoresActivos(): ProveedorOAuth[] {
  const lista = process.env.NEXT_PUBLIC_OAUTH_PROVEEDORES ?? "google,microsoft";
  return lista
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(esProveedorOAuth);
}
