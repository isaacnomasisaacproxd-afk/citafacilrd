import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type { Database } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/lib/supabase/admin";

export async function authenticateNativeRequest(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || token.length > 8192 || !url || !key) return null;

  const supabase = createSupabaseClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return { user: data.user, supabase };
}

export async function authorizeNativeManager(request: Request, businessId: string) {
  const authenticated = await authenticateNativeRequest(request);
  if (!authenticated) return { response: NextResponse.json({ message: "Inicia sesión para continuar." }, { status: 401 }) };
  const { data: allowed, error } = await authenticated.supabase.rpc("is_manager", { bid: businessId });
  if (error || allowed !== true) return { response: NextResponse.json({ message: "No tienes acceso a este negocio." }, { status: 403 }) };
  try {
    return { ...authenticated, admin: createAdminClient() };
  } catch {
    return { response: NextResponse.json({ message: "El servidor del negocio aún no tiene su clave privilegiada configurada." }, { status: 503 }) };
  }
}
