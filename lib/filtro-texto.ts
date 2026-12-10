import { normalizar } from "@/lib/portal/busqueda";

/**
 * Filtro simple para las listas del panel (clientes, productos): cada palabra
 * de la consulta tiene que aparecer en alguno de los campos, sin importar
 * tildes, mayúsculas ni el orden. Sin consulta, todo coincide.
 */
export function coincideConsulta(
  campos: readonly (string | null | undefined)[],
  consulta: string | null | undefined,
): boolean {
  const palabras = normalizar(consulta ?? "").split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizar(campos.filter(Boolean).join(" "));
  return palabras.every((p) => texto.includes(p));
}
