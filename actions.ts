"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusinessManager } from "@/lib/auth/guards";
import { CITIES, tidySector } from "./cities";
import { locationDb } from "./data";

export type LocationState = { message: string };

export async function saveLocationAction(businessId: string, _prev: LocationState, formData: FormData): Promise<LocationState> {
  const parsed = z.object({ city: z.enum(CITIES), sector: z.string().max(60) }).safeParse({ city: formData.get("city"), sector: formData.get("sector") ?? "" });
  if (!z.uuid().safeParse(businessId).success || !parsed.success) return { message: "Elige tu ciudad." };
  try { await requireBusinessManager(businessId); } catch { return { message: "No tienes permiso." }; }
  const { error } = await locationDb().from("business_location").upsert({ business_id: businessId, city: parsed.data.city, sector: tidySector(parsed.data.sector) || null });
  if (error) return { message: "No se pudo guardar. Inténtalo de nuevo." };
  revalidatePath("/app/configuracion");
  return { message: "Ubicación guardada." };
}
