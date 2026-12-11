/**
 * CAPA: Dominio (lógica pura).
 *
 * Requisitos de una contraseña nueva elegida por el propio usuario (Mi cuenta).
 * 72 es el máximo que acepta bcrypt, que usa Supabase Auth.
 */
export const CONTRASENA_MINIMA = 8;

export function errorDeContrasenaNueva(nueva: string, confirmacion: string): string | null {
  if (nueva.length < CONTRASENA_MINIMA) {
    return `La contraseña nueva tiene que tener al menos ${CONTRASENA_MINIMA} caracteres.`;
  }
  if (nueva.length > 72) return "La contraseña nueva es demasiado larga (máximo 72 caracteres).";
  if (nueva !== confirmacion) return "Las dos contraseñas nuevas no coinciden.";
  return null;
}
