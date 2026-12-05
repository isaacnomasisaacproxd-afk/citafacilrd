"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusinessManager } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export type SettingsState = { status: "idle" | "success" | "error"; message: string };

export async function updateBusinessProfileAction(businessId: string, _prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const parsed = z.object({ name: z.string().trim().min(2).max(120), category: z.string().trim().min(2).max(80), description: z.string().trim().max(1200), tagline: z.string().trim().max(180), address: z.string().trim().max(240), phone: z.string().trim().max(40), whatsapp: z.string().trim().max(40), mapsUrl: z.string().trim().max(500).refine((value) => value === "" || (z.url().safeParse(value).success && new URL(value).protocol === "https:")), brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).or(z.literal("")) }).safeParse({ name: formData.get("name"), category: formData.get("category"), description: formData.get("description") ?? "", tagline: formData.get("tagline") ?? "", address: formData.get("address") ?? "", phone: formData.get("phone") ?? "", whatsapp: formData.get("whatsapp") ?? "", mapsUrl: formData.get("mapsUrl") ?? "", brandColor: formData.get("brandColor") ?? "" });
  if (!z.uuid().safeParse(businessId).success || !parsed.success) return { status: "error", message: "Revisa los datos del perfil." };
  try {
    await requireBusinessManager(businessId);
    const supabase = await createClient();
    const { error } = await supabase.from("businesses").update({ name: parsed.data.name, category: parsed.data.category, description: parsed.data.description || null, tagline: parsed.data.tagline || null, address: parsed.data.address || null, phone: parsed.data.phone || null, whatsapp: parsed.data.whatsapp || null, maps_url: parsed.data.mapsUrl || null, brand_color: parsed.data.brandColor || null }).eq("id", businessId);
    if (error) return { status: "error", message: "No se pudo guardar el perfil del negocio." };
    revalidatePath("/app/configuracion"); revalidatePath("/app");
    return { status: "success", message: "Perfil del negocio actualizado." };
  } catch { return { status: "error", message: "No tienes permiso para editar este negocio." }; }
}

export async function updateBookingSettingsAction(businessId: string, _prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const parsed = z.object({ buffer: z.coerce.number().int().min(0).max(240), interval: z.coerce.number().int().min(5).max(240), notice: z.coerce.number().int().min(0).max(10080), maxDays: z.coerce.number().int().min(1).max(365), cancellation: z.coerce.number().int().min(0).max(720), hold: z.coerce.number().int().min(1).max(120), cash: z.boolean(), transfer: z.boolean(), instructions: z.string().trim().max(1000), cancellationPolicy: z.string().trim().max(1000), format24h: z.boolean() }).safeParse({ buffer: formData.get("buffer"), interval: formData.get("interval"), notice: formData.get("notice"), maxDays: formData.get("maxDays"), cancellation: formData.get("cancellation"), hold: formData.get("hold"), cash: formData.get("cash") === "on", transfer: formData.get("transfer") === "on", instructions: formData.get("instructions") ?? "", cancellationPolicy: formData.get("cancellationPolicy") ?? "", format24h: formData.get("format24h") === "on" });
  if (!z.uuid().safeParse(businessId).success || !parsed.success) return { status: "error", message: "Revisa los valores de las reservas." };
  try {
    await requireBusinessManager(businessId);
    const supabase = await createClient();
    const { error } = await supabase.from("business_settings").update({ buffer_minutes: parsed.data.buffer, slot_interval_minutes: parsed.data.interval, min_notice_minutes: parsed.data.notice, max_days_ahead: parsed.data.maxDays, cancellation_hours: parsed.data.cancellation, booking_hold_minutes: parsed.data.hold, accepts_cash: parsed.data.cash, accepts_transfer: parsed.data.transfer, bank_instructions: parsed.data.instructions || null, cancellation_policy: parsed.data.cancellationPolicy || null, time_format_24h: parsed.data.format24h }).eq("business_id", businessId);
    if (error) return { status: "error", message: "No se pudo guardar la configuración de reservas." };
    revalidatePath("/app/configuracion"); revalidatePath("/app/horarios");
    return { status: "success", message: "Configuración de reservas actualizada." };
  } catch { return { status: "error", message: "No tienes permiso para editar este negocio." }; }
}
