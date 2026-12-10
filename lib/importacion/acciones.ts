"use server";

import { log } from "@/lib/observabilidad/log";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin-action-utils";
import { SinPermiso } from "@/lib/auth/acceso";
import { createAdminClient } from "@/lib/supabase/admin";
import { completarConExistentes, validarFilas, type FilaProducto, type FilaUsuario } from "./tipos";

/**
 * Carga masiva por CSV. El navegador ya leyó y convirtió el archivo (vista
 * previa); acá se vuelve a validar cada fila y se guarda. Productos y clientes
 * se guardan en una sola transacción (funciones importar_* de la base): o
 * entra el archivo entero o no entra nada.
 */

export type Credencial = { nombre: string; email: string; contrasena: string };

export type ResultadoImportacion =
  | { ok: true; resumen: string[]; avisos: string[]; credenciales: Credencial[] }
  | { ok: false; error: string };

function plural(n: number, uno: string, varios: string) {
  return `${n} ${n === 1 ? uno : varios}`;
}

function fallo(e: unknown): ResultadoImportacion {
  if (e instanceof SinPermiso) return { ok: false, error: e.message };
  const err = e as { code?: string; message?: string };
  log.error("importacion.guardar", { error: e });
  if (err?.code === "PGRST202") {
    // La función de la base no existe: falta aplicar la migración 20261130100001.
    return { ok: false, error: "La importación todavía no está habilitada en el servidor. Avísale al equipo de Pedidly." };
  }
  if (err?.code === "23505") {
    return { ok: false, error: "Hay datos repetidos con lo que ya existe. Revisa el archivo y vuelve a intentarlo." };
  }
  return { ok: false, error: "No pudimos importar el archivo. No se guardó nada; intenta de nuevo." };
}

/**
 * Costo y stock mínimo actuales de los productos del archivo que traen esas
 * celdas vacías (para no pisarlos con 0). Solo consulta si hace falta.
 */
async function costosActuales(tenantId: string, filas: FilaProducto[]) {
  const existentes = new Map<string, { costo: number; stock_minimo: number }>();
  const skus = filas.filter((f) => f.costo === null || f.stock_minimo === null).map((f) => f.sku);
  const supabase = createAdminClient();
  // De a 200 SKU por consulta para no pasar el largo máximo de la URL.
  for (let i = 0; i < skus.length; i += 200) {
    const { data, error } = await supabase
      .from("productos")
      .select("sku, costo, stock_minimo")
      .eq("tenant_id", tenantId)
      .in("sku", skus.slice(i, i + 200));
    if (error) throw error;
    for (const p of data ?? []) {
      existentes.set(p.sku, { costo: Number(p.costo), stock_minimo: Number(p.stock_minimo) });
    }
  }
  return existentes;
}

function revalidarPanel() {
  for (const ruta of ["/admin", "/admin/importar", "/bienvenida", "/mis-clientes", "/despacho"]) {
    revalidatePath(ruta);
  }
}

export async function importarProductos(filas: unknown): Promise<ResultadoImportacion> {
  try {
    const sesion = await requireAdmin();
    const v = validarFilas("productos", filas);
    if (!v.ok) return v;

    const filasCompletas = completarConExistentes(v.filas, await costosActuales(sesion.id, v.filas));

    const { data, error } = await createAdminClient().rpc("importar_productos", {
      p_tenant_id: Number(sesion.id),
      p_filas: filasCompletas,
      p_usuario_id: sesion.usuarioId,
    });
    if (error) return fallo(error);

    const r = data as { creados: number; actualizados: number; categorias_creadas: number };
    revalidarPanel();
    revalidatePath("/admin/productos");
    return {
      ok: true,
      resumen: [
        plural(r.creados, "producto nuevo", "productos nuevos"),
        plural(r.actualizados, "producto actualizado", "productos actualizados"),
        plural(r.categorias_creadas, "categoría creada", "categorías creadas"),
      ],
      avisos: [],
      credenciales: [],
    };
  } catch (e) {
    return fallo(e);
  }
}

export async function importarClientes(filas: unknown): Promise<ResultadoImportacion> {
  try {
    const sesion = await requireAdmin();
    const v = validarFilas("clientes", filas);
    if (!v.ok) return v;

    const { data, error } = await createAdminClient().rpc("importar_clientes", {
      p_tenant_id: Number(sesion.id),
      p_filas: v.filas,
    });
    if (error) return fallo(error);

    const r = data as {
      creados: number;
      actualizados: number;
      zonas_creadas: number;
      vendedores_no_encontrados: string[];
    };
    revalidarPanel();
    revalidatePath("/admin/clientes");
    return {
      ok: true,
      resumen: [
        plural(r.creados, "cliente nuevo", "clientes nuevos"),
        plural(r.actualizados, "cliente actualizado", "clientes actualizados"),
        plural(r.zonas_creadas, "zona creada", "zonas creadas"),
      ],
      avisos:
        r.vendedores_no_encontrados.length > 0
          ? [
              `No hay un vendedor activo con estos correos, así que esos clientes quedaron sin vendedor: ${r.vendedores_no_encontrados.join(", ")}. Carga primero tu equipo o asígnalos en Admin → Clientes.`,
            ]
          : [],
      credenciales: [],
    };
  } catch (e) {
    return fallo(e);
  }
}

/** Contraseña temporal legible: 12 caracteres sin los que se confunden (0/O, 1/l). */
function contrasenaTemporal(): string {
  const alfabeto = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(12), (b) => alfabeto[b % alfabeto.length]).join("");
}

/**
 * Usuarios: uno por uno, porque cada acceso se crea en Supabase Auth (Admin
 * API) y eso no entra en una transacción de la base. Una fila que falla no
 * frena a las demás; se informa en los avisos.
 */
export async function importarUsuarios(filas: unknown): Promise<ResultadoImportacion> {
  try {
    const sesion = await requireAdmin();
    const v = validarFilas("usuarios", filas);
    if (!v.ok) return v;

    const supabase = createAdminClient();
    const { data: existentes, error: errorExistentes } = await supabase
      .from("usuarios")
      .select("email")
      .eq("tenant_id", sesion.id)
      .not("email", "is", null);
    if (errorExistentes) return fallo(errorExistentes);
    const yaEstan = new Set((existentes ?? []).map((u) => String(u.email).toLowerCase()));

    let creados = 0;
    const avisos: string[] = [];
    const credenciales: Credencial[] = [];

    for (const fila of v.filas) {
      const quien = fila.email ?? fila.nombre;
      if (fila.email && yaEstan.has(fila.email)) {
        avisos.push(`${quien}: ya está en tu equipo, no se tocó.`);
        continue;
      }
      const r = await crearUsuarioImportado(sesion.id, fila);
      if (!r.ok) {
        avisos.push(`${quien}: ${r.error}`);
        continue;
      }
      creados++;
      if (r.aviso) avisos.push(`${quien}: ${r.aviso}`);
      if (fila.email && r.contrasenaGenerada) {
        credenciales.push({ nombre: fila.nombre, email: fila.email, contrasena: r.contrasenaGenerada });
      }
    }

    revalidarPanel();
    revalidatePath("/admin/usuarios");
    return {
      ok: true,
      resumen: [
        plural(creados, "persona dada de alta", "personas dadas de alta"),
        ...(creados < v.filas.length
          ? [plural(v.filas.length - creados, "fila omitida", "filas omitidas")]
          : []),
      ],
      avisos,
      credenciales,
    };
  } catch (e) {
    return fallo(e);
  }
}

async function crearUsuarioImportado(
  tenantId: string,
  fila: FilaUsuario,
): Promise<
  { ok: true; contrasenaGenerada: string | null; aviso: string | null } | { ok: false; error: string }
> {
  const supabase = createAdminClient();
  let authUserId: string | null = null;
  let contrasenaGenerada: string | null = null;

  if (fila.email) {
    const contrasena = fila.contrasena ?? (contrasenaGenerada = contrasenaTemporal());
    const { data, error } = await supabase.auth.admin.createUser({
      email: fila.email,
      password: contrasena,
      email_confirm: true,
      app_metadata: { tenant_id: Number(tenantId) },
    });
    if (error) {
      const existe = error.code === "email_exists" || /already been registered/i.test(error.message);
      return {
        ok: false,
        error: existe ? "ese correo ya tiene una cuenta en Pedidly." : `no se pudo crear el acceso (${error.message}).`,
      };
    }
    authUserId = data.user.id;
  }

  const { data: creado, error } = await supabase
    .from("usuarios")
    .insert({
      tenant_id: tenantId,
      auth_user_id: authUserId,
      nombre: fila.nombre,
      rol: fila.rol,
      telefono: fila.telefono,
      email: fila.email,
    })
    .select("id")
    .single();
  if (error) {
    // No dejar una cuenta de Auth huérfana.
    if (authUserId) await supabase.auth.admin.deleteUser(authUserId);
    return { ok: false, error: error.message };
  }

  if (fila.pin) {
    const { error: errorPin } = await supabase.rpc("fijar_pin_usuario", {
      p_tenant_id: Number(tenantId),
      p_usuario_id: creado.id,
      p_pin: fila.pin,
    });
    if (errorPin) {
      return {
        ok: true,
        contrasenaGenerada,
        aviso: `se creó, pero no se pudo guardar el PIN (${errorPin.message}). Pónselo en Admin → Usuarios.`,
      };
    }
  }

  return { ok: true, contrasenaGenerada, aviso: null };
}
