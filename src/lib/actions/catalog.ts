"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthorizationError, requireBusinessManager } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type CatalogState = { status: "idle" | "success" | "error"; message: string };

export async function createServiceAction(businessId: string, _prev: CatalogState, formData: FormData): Promise<CatalogState> {
  const parsed = z.object({ name: z.string().trim().min(2).max(120), description: z.string().trim().max(500), price: z.coerce.number().min(0).max(9999999), duration: z.coerce.number().int().min(5).max(720), prep: z.coerce.number().int().min(0).max(240) }).safeParse({ name: formData.get("name"), description: formData.get("description") ?? "", price: formData.get("price"), duration: formData.get("duration"), prep: formData.get("prep") ?? 0 });
  if (!z.uuid().safeParse(businessId).success || !parsed.success) return { status: "error", message: "Revisa los datos del servicio." };
  try {
    await requireBusinessManager(businessId);
    const supabase = await createClient();
    const { error } = await supabase.from("services").insert({ business_id: businessId, name: parsed.data.name, description: parsed.data.description || null, price: parsed.data.price, duration_minutes: parsed.data.duration, prep_minutes: parsed.data.prep });
    if (error) return { status: "error", message: "No se pudo guardar el servicio. Verifica el límite de tu plan." };
    revalidatePath("/app/servicios"); revalidatePath("/app");
    return { status: "success", message: "Servicio agregado." };
  } catch (error) { return { status: "error", message: error instanceof AuthorizationError ? "No tienes permiso para editar este negocio." : "No se pudo completar la acción." }; }
}

export async function setServiceActiveAction(input: { businessId: string; serviceId: string; active: boolean }) {
  const parsed = z.object({ businessId: z.uuid(), serviceId: z.uuid(), active: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Solicitud inválida." };
  try {
    await requireBusinessManager(parsed.data.businessId);
    const supabase = await createClient();
    const { data, error } = await supabase.from("services").update({ active: parsed.data.active }).eq("id", parsed.data.serviceId).eq("business_id", parsed.data.businessId).select("id").maybeSingle();
    if (error || !data) return { ok: false as const, message: "No se encontró el servicio en este negocio o no se pudo actualizar." };
    revalidatePath("/app/servicios"); revalidatePath("/app");
    return { ok: true as const, message: parsed.data.active ? "Servicio activado." : "Servicio desactivado." };
  } catch { return { ok: false as const, message: "No tienes permiso para editar este negocio." }; }
}

export async function createEmployeeAction(businessId: string, _prev: CatalogState, formData: FormData): Promise<CatalogState> {
  const parsed = z.object({ name: z.string().trim().min(2).max(120) }).safeParse({ name: formData.get("name") });
  if (!z.uuid().safeParse(businessId).success || !parsed.success) return { status: "error", message: "Escribe el nombre del profesional." };
  try {
    await requireBusinessManager(businessId);
    const supabase = await createClient();
    const { error } = await supabase.from("employees").insert({ business_id: businessId, name: parsed.data.name });
    if (error) return { status: "error", message: "No se pudo agregar el profesional. Verifica el límite de tu plan." };
    revalidatePath("/app/equipo"); revalidatePath("/app/horarios");
    return { status: "success", message: "Profesional agregado." };
  } catch { return { status: "error", message: "No tienes permiso para editar este negocio." }; }
}

export async function setEmployeeServicesAction(input: { businessId: string; employeeId: string; serviceIds: string[] }) {
  const parsed = z.object({ businessId: z.uuid(), employeeId: z.uuid(), serviceIds: z.array(z.uuid()).max(100) }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "No se pudieron validar los servicios." };
  try {
    const actor = await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient();
    const { error } = await admin.rpc("set_employee_services", { p_actor: actor.id, p_employee: parsed.data.employeeId, p_services: parsed.data.serviceIds });
    if (error) return { ok: false as const, message: "No se pudo actualizar la oferta del profesional." };
    revalidatePath("/app/equipo"); revalidatePath("/app/servicios");
    return { ok: true as const, message: "Servicios del profesional actualizados." };
  } catch { return { ok: false as const, message: "No tienes permiso para editar este negocio." }; }
}

export async function setEmployeeActiveAction(input: { businessId: string; employeeId: string; active: boolean }) {
  const parsed = z.object({ businessId: z.uuid(), employeeId: z.uuid(), active: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Solicitud inválida." };
  try {
    await requireBusinessManager(parsed.data.businessId);
    const supabase = await createClient();
    const { data, error } = await supabase.from("employees").update({ active: parsed.data.active }).eq("id", parsed.data.employeeId).eq("business_id", parsed.data.businessId).select("id").maybeSingle();
    if (error || !data) return { ok: false as const, message: "No se encontró el profesional en este negocio o no se pudo actualizar." };
    revalidatePath("/app/equipo"); revalidatePath("/app/horarios");
    return { ok: true as const, message: parsed.data.active ? "Profesional activado." : "Profesional desactivado." };
  } catch { return { ok: false as const, message: "No tienes permiso para editar este negocio." }; }
}
