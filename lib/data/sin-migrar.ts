/**
 * ¿El error es porque falta aplicar una migración? Las migraciones se
 * aplican a mano en Supabase, así que la app tiene que seguir andando
 * mientras tanto (ver contexto/pendientes.md).
 *
 * 42P01: tabla inexistente; 42703: columna inexistente; PGRST20x: PostgREST
 * no ve la tabla, la relación o la columna.
 */
export function faltaEnLaBase(error: { code?: string } | null | undefined): boolean {
  return ["42P01", "42703", "PGRST200", "PGRST204", "PGRST205"].includes(error?.code ?? "");
}
