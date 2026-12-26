"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Los favoritos se guardan en los datos del propio usuario: no necesitan tabla nueva.
export async function toggleFavoriteAction(slug: string): Promise<{ ok: boolean; favorite: boolean }> {
  const parsed = z.string().regex(/^[a-z0-9-]{1,80}$/i).safeParse(slug);
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!parsed.success || !data.user) return { ok: false, favorite: false };
  const current: string[] = Array.isArray(data.user.user_metadata?.favorites) ? data.user.user_metadata.favorites : [];
  const has = current.includes(parsed.data);
  const favorites = has ? current.filter((item) => item !== parsed.data) : [...current, parsed.data].slice(-20);
  const { error } = await supabase.auth.updateUser({ data: { favorites } });
  if (error) return { ok: false, favorite: has };
  revalidatePath("/cuenta");
  return { ok: true, favorite: !has };
}
