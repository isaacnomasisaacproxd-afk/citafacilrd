import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type Media = { id: string; business_id: string; kind: "logo" | "cover" | "gallery"; path: string; url: string };

// La tabla no está en los tipos generados.
export function mediaDb() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createAdminClient() as any;
}

// Si la migración aún no se ejecutó, las páginas siguen funcionando sin fotos.
export async function getMedia(businessIds: string[]): Promise<Media[]> {
  if (!businessIds.length) return [];
  try {
    const db = mediaDb();
    const { data } = await db.from("business_media").select("id,business_id,kind,path").in("business_id", businessIds).order("created_at", { ascending: false });
    return ((data ?? []) as Omit<Media, "url">[]).map((item) => ({ ...item, url: db.storage.from("business-media").getPublicUrl(item.path).data.publicUrl }));
  } catch {
    return [];
  }
}
