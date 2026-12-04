import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthenticatedUser = {
  id: string;
  email: string | null;
};

export class AuthorizationError extends Error {
  constructor(message = "No tienes permiso para realizar esta acción.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || typeof claims?.sub !== "string") return null;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireBusinessManager(businessId: string): Promise<AuthenticatedUser> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: allowed, error } = await supabase.rpc("is_manager", { bid: businessId });

  if (error || allowed !== true) throw new AuthorizationError();
  return user;
}

export async function requireSuperadmin(): Promise<AuthenticatedUser> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: allowed, error } = await supabase.rpc("is_superadmin");

  if (error || allowed !== true) throw new AuthorizationError("Esta sección es solo para el equipo de plataforma.");
  return user;
}
