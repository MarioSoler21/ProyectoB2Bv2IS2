"use server";

import { revalidatePath } from "next/cache";

import { getSesionFake } from "@/lib/auth/fake-login";
import { errorDeContrasenaNueva } from "@/lib/domain/contrasena";
import { log } from "@/lib/observabilidad/log";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation/admin";

/**
 * Mi cuenta: cada persona cambia su propia contraseña y conecta o
 * desconecta Google / Microsoft. Todo con la sesión del propio usuario
 * (cliente de Supabase con sus cookies), nunca con service_role: nadie puede
 * tocar la cuenta de otro desde acá.
 */

const SIN_SESION: FormState = { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
const LOGIN_DE_PRUEBA: FormState = {
  ok: false,
  error: "Con el login de prueba no se puede cambiar la cuenta. Entra con un usuario real.",
};

function errorDeCampo(campo: string, mensaje: string): FormState {
  return { ok: false, error: "Revisa los campos marcados.", fieldErrors: { [campo]: [mensaje] } };
}

export async function cambiarContrasena(_prev: FormState, formData: FormData): Promise<FormState> {
  if (await getSesionFake()) return LOGIN_DE_PRUEBA;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return SIN_SESION;

  const actual = String(formData.get("actual") ?? "");
  const nueva = String(formData.get("nueva") ?? "");
  const confirmacion = String(formData.get("confirmacion") ?? "");

  const problema = errorDeContrasenaNueva(nueva, confirmacion);
  if (problema) {
    return errorDeCampo(/coinciden/.test(problema) ? "confirmacion" : "nueva", problema);
  }

  // Si ya tiene contraseña, se pide la actual: así una sesión abierta en una
  // compu ajena no alcanza para quedarse con la cuenta.
  const tieneContrasena = user.identities?.some((i) => i.provider === "email") ?? false;
  if (tieneContrasena) {
    if (!actual) return errorDeCampo("actual", "Escribe tu contraseña actual.");
    const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: actual });
    if (error) return errorDeCampo("actual", "La contraseña actual no es correcta.");
  }

  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error) {
    if (error.code === "same_password") {
      return errorDeCampo("nueva", "La contraseña nueva tiene que ser distinta de la actual.");
    }
    if (error.code === "weak_password") {
      return errorDeCampo("nueva", "Es muy débil. Usa una más larga o con números y letras.");
    }
    if (error.code === "reauthentication_needed") {
      return { ok: false, error: "Por seguridad, cierra sesión, vuelve a entrar y cámbiala enseguida." };
    }
    log.error("cuenta.cambiar_contrasena", { code: error.code });
    return { ok: false, error: "No pudimos cambiar la contraseña. Inténtalo de nuevo." };
  }

  log.info("cuenta.contrasena_cambiada");
  return { ok: true };
}

export async function desconectarProveedor(_prev: FormState, formData: FormData): Promise<FormState> {
  if (await getSesionFake()) return LOGIN_DE_PRUEBA;

  const identidadId = String(formData.get("identidad") ?? "");
  const supabase = await createClient();
  const { data, error: errorLista } = await supabase.auth.getUserIdentities();
  if (errorLista || !data) return SIN_SESION;

  const identidad = data.identities.find((i) => i.identity_id === identidadId);
  if (!identidad || identidad.provider === "email") {
    return { ok: false, error: "Esa cuenta ya no está conectada." };
  }
  // Nunca dejar a alguien sin ninguna forma de entrar.
  if (data.identities.length < 2) {
    return { ok: false, error: "Es tu única forma de entrar: crea una contraseña antes de desconectarla." };
  }

  const { error } = await supabase.auth.unlinkIdentity(identidad);
  if (error) {
    log.error("cuenta.desconectar", { provider: identidad.provider, code: error.code });
    return { ok: false, error: "No pudimos desconectar la cuenta. Inténtalo de nuevo." };
  }

  revalidatePath("/cuenta");
  return { ok: true };
}
