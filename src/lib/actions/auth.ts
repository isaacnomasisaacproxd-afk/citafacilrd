"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeRedirectPath } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";

export type AuthActionState = {
  status: "idle" | "success" | "error";
  message: string;
};


const emailSchema = z.email({ error: "Escribe un correo válido." }).trim().transform((value) => value.toLowerCase());
const passwordSchema = z.string().min(8, "La contraseña debe tener al menos 8 caracteres.").max(128, "La contraseña es demasiado larga.");

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function authErrorMessage(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) return "El correo o la contraseña no coinciden.";
  if (normalized.includes("user already registered") || normalized.includes("already registered")) return "Ya existe una cuenta con ese correo.";
  if (normalized.includes("password should be at least")) return "La contraseña no cumple los requisitos de seguridad.";
  if (normalized.includes("email not confirmed")) return "Confirma tu correo desde el enlace que te enviamos.";
  if (normalized.includes("rate limit")) return "Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.";
  return "No pudimos completar la solicitud. Revisa tus datos e inténtalo de nuevo.";
}

const MIN_AGE = 13;
const AGE_BLOCKED_MESSAGE = "Lo sentimos, necesitas tener al menos 13 años para crear una cuenta en CitaFácilRD.";

function ageFromBirthDate(value: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  if (date.getTime() > now.getTime()) return null;
  const birthdayPending = now.getUTCMonth() < month - 1 || (now.getUTCMonth() === month - 1 && now.getUTCDate() < day);
  return now.getUTCFullYear() - year - (birthdayPending ? 1 : 0);
}

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

async function destinationFor(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return "/cuenta";
  const { data: memberships } = await supabase.from("business_members").select("business_id").eq("user_id", user.id).in("role", ["owner", "admin"]).limit(1);
  if (memberships && memberships.length > 0) return "/app";
  return user.user_metadata?.account_type === "negocio" ? "/onboarding" : "/cuenta";
}

export async function signInAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = emailSchema.safeParse(getText(formData, "email"));
  const password = passwordSchema.safeParse(getText(formData, "password"));
  if (!email.success || !password.success) {
    return { status: "error", message: !email.success ? email.error.issues[0]?.message ?? "Correo inválido." : password.error?.issues[0]?.message ?? "Contraseña inválida." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) return { status: "error", message: authErrorMessage(error.message) };

  const requested = getText(formData, "next");
  redirect(requested ? safeRedirectPath(requested, "/app") : await destinationFor(supabase));
}

export async function signUpAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const fullName = z.string().trim().min(2, "Escribe tu nombre completo.").max(120, "El nombre es demasiado largo.").safeParse(getText(formData, "fullName"));
  const email = emailSchema.safeParse(getText(formData, "email"));
  const password = passwordSchema.safeParse(getText(formData, "password"));
  if (!fullName.success || !email.success || !password.success) {
    const message = !fullName.success ? fullName.error.issues[0]?.message : !email.success ? email.error.issues[0]?.message : password.error?.issues[0]?.message;
    return { status: "error", message: message ?? "Revisa los datos del formulario." };
  }

  const cookieStore = await cookies();
  if (cookieStore.get("age_blocked")) return { status: "error", message: AGE_BLOCKED_MESSAGE };
  const age = ageFromBirthDate(getText(formData, "birthDate"));
  if (age === null || age > 120) return { status: "error", message: "Escribe una fecha de nacimiento válida." };
  if (age < MIN_AGE) {
    cookieStore.set("age_blocked", "1", { httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24, path: "/" });
    return { status: "error", message: AGE_BLOCKED_MESSAGE };
  }

  const accountType = getText(formData, "accountType") === "cliente" ? "cliente" : "negocio";
  const next = accountType === "cliente" ? "/cuenta" : "/onboarding";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: {
      data: { full_name: fullName.data, account_type: accountType, age_verified_at: new Date().toISOString(), minimum_age: MIN_AGE },
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=${next}`,
    },
  });

  if (error) return { status: "error", message: authErrorMessage(error.message) };
  if (data.session) redirect(next);

  return {
    status: "success",
    message: accountType === "cliente"
      ? "Te enviamos un enlace para confirmar tu correo. Cuando lo confirmes, podrás buscar negocios y reservar tus citas."
      : "Te enviamos un enlace para confirmar tu correo. Cuando lo confirmes, podrás configurar tu negocio.",
  };
}

export async function requestPasswordResetAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = emailSchema.safeParse(getText(formData, "email"));
  if (!email.success) return { status: "error", message: email.error.issues[0]?.message ?? "Escribe un correo válido." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${getSiteUrl()}/auth/callback?next=/actualizar-contrasena`,
  });

  if (error) return { status: "error", message: authErrorMessage(error.message) };
  return { status: "success", message: "Si existe una cuenta con ese correo, recibirás un enlace para cambiar la contraseña." };
}

export async function updatePasswordAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const password = passwordSchema.safeParse(getText(formData, "password"));
  const confirmation = getText(formData, "confirmPassword");
  if (!password.success) return { status: "error", message: password.error?.issues[0]?.message ?? "Contraseña inválida." };
  if (password.data !== confirmation) return { status: "error", message: "Las contraseñas no coinciden." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { status: "error", message: "El enlace expiró. Solicita uno nuevo para cambiar tu contraseña." };

  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { status: "error", message: authErrorMessage(error.message) };
  redirect(await destinationFor(supabase));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
