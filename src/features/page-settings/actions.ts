"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusinessManager } from "@/lib/auth/guards";
import { getPageSettings, looseAdmin } from "./data";

export type PageSettingsState = { status: "idle" | "success" | "error"; message: string };

const schema = z.object({
  cover_style: z.enum(["clasico", "aurora", "claro"]),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  announcement: z.string().trim().max(160),
  button_label: z.string().trim().max(30),
  instagram: z.string().trim().transform((v) => v.replace(/^@/, "")).pipe(z.string().regex(/^[A-Za-z0-9._]{0,30}$/)),
});

export async function savePageSettingsAction(businessId: string, _prev: PageSettingsState, formData: FormData): Promise<PageSettingsState> {
  const parsed = schema.safeParse(Object.fromEntries(["cover_style", "accent", "announcement", "button_label", "instagram"].map((k) => [k, formData.get(k) ?? ""])));
  if (!z.uuid().safeParse(businessId).success || !parsed.success) return { status: "error", message: "Revisa los datos de tu página." };
  try {
    await requireBusinessManager(businessId);
    const { allowed } = await getPageSettings(businessId);
    if (!allowed) return { status: "error", message: "La personalización está disponible en los planes Pro y Premium." };
    const d = parsed.data;
    const { error } = await looseAdmin().from("business_page_settings").upsert({ business_id: businessId, cover_style: d.cover_style, accent: d.accent, announcement: d.announcement || null, button_label: d.button_label || null, instagram: d.instagram || null, updated_at: new Date().toISOString() });
    if (error) return { status: "error", message: "No se pudo guardar. Inténtalo de nuevo." };
    revalidatePath("/app/configuracion");
    return { status: "success", message: "Tu página pública se actualizó." };
  } catch {
    return { status: "error", message: "No tienes permiso para editar este negocio." };
  }
}
