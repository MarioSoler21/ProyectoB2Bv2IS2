/**
 * CAPA: Dominio (lógica pura, sin base de datos).
 *
 * Qué cambia cuando el admin marca la cartera de un vendedor en el
 * formulario de usuario: a qué clientes hay que ponerle este vendedor y a
 * cuáles quitárselo (los que tenía y ya no están marcados).
 */

export type CambiosAsignacion = {
  /** Clientes que pasan a ser de este vendedor (también los que eran de otro). */
  asignar: number[];
  /** Clientes que eran de este vendedor y quedan sin vendedor. */
  quitar: number[];
};

/** Ids válidos (enteros positivos), sin repetir y en orden. */
export function idsDeClientes(valores: readonly unknown[]): number[] {
  const ids = new Set<number>();
  for (const valor of valores) {
    const id = Number(valor);
    if (Number.isInteger(id) && id > 0) ids.add(id);
  }
  return [...ids].sort((a, b) => a - b);
}

export function cambiosDeAsignacion(
  actuales: readonly number[],
  elegidos: readonly number[],
): CambiosAsignacion {
  const yaEran = new Set(actuales);
  const quedan = new Set(elegidos);
  return {
    asignar: [...quedan].filter((id) => !yaEran.has(id)).sort((a, b) => a - b),
    quitar: [...yaEran].filter((id) => !quedan.has(id)).sort((a, b) => a - b),
  };
}
