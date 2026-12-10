"use server";

import { log } from "@/lib/observabilidad/log";
import { redirect } from "next/navigation";
import { z } from "zod";

import { cerrarSesionFake } from "@/lib/auth/fake-login";
import { PLAN_INICIAL } from "@/lib/planes";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Alta pública de una empresa: crea la cuenta de acceso (Supabase Auth), la
 * empresa, su primer admin y una suscripción pendiente de pago. Después la
 * persona entra directo y sigue a /suscripcion.
 */

export type RegistroState = {
  ok: boolean;
  error?: string;
  fieldErrors?: Partial<Record<"nombre" | "empresa" | "email" | "password", string>>;
  valores?: { nombre: string; empresa: string; email: string };
};

const schema = z.object({
  nombre: z.string().trim().min(2, "Escribe tu nombre").max(120),
  empresa: z.string().trim().min(2, "Escribe el nombre de tu empresa").max(120),
  email: z.email("Correo inválido").max(200),
  password: z.string().min(8, "Mínimo 8 caracteres").max(72, "Máximo 72 caracteres"),
});

/** "Distribuidora Él Sol S.A." → "distribuidora-el-sol-s-a" */
function slugificar(texto: string): string {
  return (
    texto
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "empresa"
  );
}

function sufijo() {
  return Math.random().toString(36).slice(2, 6);
}

export async function registrarEmpresa(
  _prev: RegistroState,
  formData: FormData,
): Promise<RegistroState> {
  const crudo = {
    nombre: String(formData.get("nombre") ?? ""),
    empresa: String(formData.get("empresa") ?? ""),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
  };
  const valores = { nombre: crudo.nombre, empresa: crudo.empresa, email: crudo.email };

  const parsed = schema.safeParse(crudo);
  if (!parsed.success) {
    const campos = z.flattenError(parsed.error).fieldErrors;
    return {
      ok: false,
      error: "Revisa los campos marcados.",
      fieldErrors: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v?.[0]])),
      valores,
    };
  }
  const { nombre, empresa, email, password } = parsed.data;

  const admin = createAdminClient();
  const { data: creado, error: errorAuth } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nombre },
  });
  if (errorAuth) {
    if (errorAuth.code === "email_exists" || /already been registered/i.test(errorAuth.message)) {
      return {
        ok: false,
        fieldErrors: { email: "Ese correo ya tiene una cuenta. Inicia sesión." },
        valores,
      };
    }
    if (errorAuth.code === "weak_password") {
      return { ok: false, fieldErrors: { password: "Contraseña muy débil. Usa una más larga." }, valores };
    }
    return { ok: false, error: "No pudimos crear tu cuenta. Intenta de nuevo.", valores };
  }
  const authUserId = creado.user.id;

  const tenantId = await crearEmpresa({ authUserId, empresa, nombre, email });
  if (tenantId === null) {
    // No dejar una cuenta de acceso sin empresa.
    await admin.auth.admin.deleteUser(authUserId);
    return { ok: false, error: "No pudimos crear tu empresa. Intenta de nuevo.", valores };
  }

  await cerrarSesionFake();
  const supabase = await createClient();
  const { error: errorLogin } = await supabase.auth.signInWithPassword({ email, password });
  if (errorLogin) redirect("/login");

  redirect("/suscripcion");
}

/**
 * Crea la empresa con su primer admin y deja el tenant en app_metadata del
 * usuario (es lo que usan las políticas RLS). El slug es único: si ya existe,
 * se prueba con un sufijo. Devuelve el id de la empresa o null si falló.
 */
async function crearEmpresa(datos: {
  authUserId: string;
  empresa: string;
  nombre: string;
  email: string;
}): Promise<number | null> {
  const admin = createAdminClient();
  const base = slugificar(datos.empresa);
  let tenantId: number | null = null;
  for (let intento = 0; intento < 5 && tenantId === null; intento++) {
    const slug = intento === 0 ? base : `${base}-${sufijo()}`;
    const { data, error } = await admin.rpc("crear_empresa_con_admin", {
      p_nombre_empresa: datos.empresa,
      p_slug: slug,
      p_plan: PLAN_INICIAL,
      p_admin_nombre: datos.nombre,
      p_admin_email: datos.email,
      p_auth_user_id: datos.authUserId,
    });
    if (!error) tenantId = Number(data);
    else if (error.code !== "23505") {
      log.error("registro.crear_empresa", { error });
      break;
    }
  }
  if (tenantId === null) return null;

  const { error } = await admin.auth.admin.updateUserById(datos.authUserId, {
    app_metadata: { tenant_id: tenantId },
  });
  if (error) log.error("registro.app_metadata", { error });
  return tenantId;
}

export type CompletarRegistroState = {
  error?: string;
  fieldErrors?: Partial<Record<"nombre" | "empresa", string>>;
  valores?: { nombre: string; empresa: string };
};

const schemaCompletar = schema.pick({ nombre: true, empresa: true });

/**
 * Para quien entró con Google o Microsoft y todavía no es parte de ninguna
 * empresa: ya tiene la cuenta de acceso, solo falta crear la empresa.
 */
export async function completarRegistro(
  _prev: CompletarRegistroState,
  formData: FormData,
): Promise<CompletarRegistroState> {
  const valores = {
    nombre: String(formData.get("nombre") ?? ""),
    empresa: String(formData.get("empresa") ?? ""),
  };
  const parsed = schemaCompletar.safeParse(valores);
  if (!parsed.success) {
    const campos = z.flattenError(parsed.error).fieldErrors;
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v?.[0]])),
      valores,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) redirect("/login");

  // Si ya es parte de una empresa no se crea otra.
  if (await getSession()) redirect("/login");

  const tenantId = await crearEmpresa({
    authUserId: user.id,
    empresa: parsed.data.empresa,
    nombre: parsed.data.nombre,
    email: user.email.toLowerCase(),
  });
  if (tenantId === null) {
    return { error: "No pudimos crear tu empresa. Intenta de nuevo.", valores };
  }

  // Nuevo JWT con el tenant en app_metadata.
  await supabase.auth.refreshSession();
  redirect("/suscripcion");
}

/** "Usar otra cuenta": cierra la sesión de Google/Microsoft sin empresa. */
export async function usarOtraCuenta() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
