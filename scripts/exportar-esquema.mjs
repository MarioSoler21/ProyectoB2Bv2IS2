/**
 * Exporta el esquema real de la base (Supabase Postgres) a docs/db-export.json.
 *
 * - Tablas, columnas, tipos, nulos, llaves primarias y foráneas, y número de
 *   filas: se leen de la base en vivo (OpenAPI de PostgREST + count=exact).
 * - Índices y políticas RLS: PostgREST no los expone, así que se leen de
 *   supabase/migrations y solo se incluyen si sus columnas existen en la base.
 *
 * Uso: node --env-file=.env.local scripts/exportar-esquema.mjs
 * Necesita NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (no se escriben
 * en el archivo).
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !clave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY");
const headers = { apikey: clave, Authorization: `Bearer ${clave}` };

// 1. Esquema en vivo
const spec = await (
  await fetch(`${url}/rest/v1/`, { headers: { ...headers, Accept: "application/openapi+json" } })
).json();

async function contarFilas(tabla) {
  const r = await fetch(`${url}/rest/v1/${tabla}?select=*`, {
    method: "HEAD",
    headers: { ...headers, Prefer: "count=exact", Range: "0-0" },
  });
  return Number(r.headers.get("content-range")?.split("/")[1] ?? 0);
}

// 2. Índices y políticas desde las migraciones
const carpeta = "supabase/migrations";
const sql = readdirSync(carpeta)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(carpeta, f), "utf8"))
  .join("\n")
  .replace(/--[^\n]*/g, "");

const indices = [...sql.matchAll(
  /create\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?(\w+)\s+on\s+public\.(\w+)\s*(?:using\s+\w+\s*)?\(([^;]*)\)\s*(?:where[^;]*)?;/gi,
)].map(([, nombre, tabla, cols]) => ({
  nombre,
  tabla,
  columnas: [...cols.matchAll(/\b([a-z_]+)\b(?!\s*\()/g)]
    .map((m) => m[1])
    .filter((c) => !["desc", "asc", "lower", "btrim", "upper", "nulls", "first", "last"].includes(c)),
}));

const politicas = [...sql.matchAll(/create\s+policy\s+"?(\w+)"?\s+on\s+public\.(\w+)/gi)].map(
  ([, nombre, tabla]) => ({ nombre, tabla }),
);
// tenant_isolation se crea en un loop sobre una lista de tablas
const loop = sql.match(/tablas\s+text\[\]\s*:=\s*array\[([^\]]*)\]/i);
if (loop) {
  for (const [, tabla] of loop[1].matchAll(/'(\w+)'/g)) politicas.push({ nombre: "tenant_isolation", tabla });
}

// 3. Armar el export
const tablas = [];
for (const [nombre, def] of Object.entries(spec.definitions ?? {}).sort(([a], [b]) =>
  a.localeCompare(b),
)) {
  const requeridas = new Set(def.required ?? []);
  const columnas = [];
  const relaciones = [];
  for (const [col, p] of Object.entries(def.properties ?? {})) {
    const desc = p.description ?? "";
    const c = { nombre: col, tipo: p.format ?? p.type };
    if (desc.includes("<pk/>")) c.pk = true;
    c.nulo = !requeridas.has(col);
    columnas.push(c);
    const fk = desc.match(/<fk table='(\w+)' column='(\w+)'\/>/);
    if (fk) relaciones.push({ columna: col, referencia: `${fk[1]}.${fk[2]}` });
  }
  const existentes = new Set(columnas.map((c) => c.nombre));
  const pk = columnas.filter((c) => c.pk);
  tablas.push({
    nombre,
    filas: await contarFilas(nombre),
    columnas,
    indices: [
      ...(pk.length ? [`${nombre}_pkey`] : []),
      ...new Set(
        indices
          .filter((i) => i.tabla === nombre && i.columnas.every((c) => existentes.has(c)))
          .map((i) => i.nombre),
      ),
    ],
    relaciones,
    politicas_rls: [...new Set(politicas.filter((p) => p.tabla === nombre).map((p) => p.nombre))],
  });
}

const salida = { generado_at: new Date().toISOString(), motor: "postgres", tablas };
writeFileSync("docs/db-export.json", JSON.stringify(salida, null, 2) + "\n");

const resumen = {
  tablas: tablas.length,
  con_pk: tablas.filter((t) => t.columnas.some((c) => c.pk)).length,
  relaciones: tablas.reduce((n, t) => n + t.relaciones.length, 0),
  indices: tablas.reduce((n, t) => n + t.indices.length, 0),
  con_datos: tablas.filter((t) => t.filas > 0).length,
  con_rls: tablas.filter((t) => t.politicas_rls.length > 0).length,
};
console.log(JSON.stringify(resumen));
