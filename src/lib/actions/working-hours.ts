"use server";

import { revalidatePath } from "next/cache";
import { fromZonedTime } from "date-fns-tz";
import { z } from "zod";
import { AuthorizationError, requireBusinessManager } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type HoursState = { status: "idle" | "success" | "error"; message: string };

export async function replaceEmployeeHoursAction(businessId: string, employeeId: string, _prev: HoursState, formData: FormData): Promise<HoursState> {
  const days = formData.getAll("weekday").map(String);
  const parsed = z.object({ businessId: z.uuid(), employeeId: z.uuid(), weekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7) }).safeParse({ businessId, employeeId, weekdays: days });
  if (!parsed.success) return { status: "error", message: "Los datos del horario no son válidos." };
  const segments = parsed.data.weekdays.map((weekday) => ({ weekday, start_time: String(formData.get(`start-${weekday}`) ?? ""), end_time: String(formData.get(`end-${weekday}`) ?? "") }));
  const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
  if (segments.some((segment) => !time.safeParse(segment.start_time).success || !time.safeParse(segment.end_time).success || segment.start_time >= segment.end_time)) return { status: "error", message: "Cada día debe tener un horario de apertura y cierre válidos." };
  if (new Set(segments.map((segment) => segment.weekday)).size !== segments.length) return { status: "error", message: "Hay días duplicados en el horario." };
  try {
    const actor = await requireBusinessManager(businessId);
    const admin = createAdminClient();
    const { error } = await admin.rpc("replace_working_hours", { p_actor: actor.id, p_employee: employeeId, p_segments: segments });
    if (error) return { status: "error", message: error.message.includes("horarios_solapados") ? "Hay horarios que se superponen." : "No se pudo guardar el horario." };
    revalidatePath("/app/horarios"); revalidatePath("/app");
    return { status: "success", message: "Horario actualizado." };
  } catch (error) { return { status: "error", message: error instanceof AuthorizationError ? "No tienes permiso para editar este negocio." : "Configura la clave de servidor para administrar horarios." }; }
}

export async function createTimeOffAction(businessId: string, _prev: HoursState, formData: FormData): Promise<HoursState> {
  const parsed = z.object({ businessId: z.uuid(), employeeId: z.string(), start: z.iso.datetime({ local: true }), end: z.iso.datetime({ local: true }), reason: z.string().trim().max(240) }).safeParse({ businessId, employeeId: formData.get("employeeId") ?? "", start: formData.get("start"), end: formData.get("end"), reason: formData.get("reason") ?? "" });
  if (!parsed.success || parsed.data.start >= parsed.data.end) return { status: "error", message: "Indica un intervalo de ausencia válido." };
  if (parsed.data.employeeId && !z.uuid().safeParse(parsed.data.employeeId).success) return { status: "error", message: "Selecciona un profesional válido." };
  try {
    await requireBusinessManager(businessId);
    const supabase = await createClient();
    const { data: business } = await supabase.from("businesses").select("timezone").eq("id", businessId).maybeSingle();
    if (!business) return { status: "error", message: "No se encontró el negocio." };
    const { error } = await supabase.from("time_off").insert({ business_id: businessId, employee_id: parsed.data.employeeId || null, starts_at: fromZonedTime(parsed.data.start, business.timezone).toISOString(), ends_at: fromZonedTime(parsed.data.end, business.timezone).toISOString(), reason: parsed.data.reason || null });
    if (error) return { status: "error", message: "No se pudo guardar el bloqueo. Verifica que el intervalo no se superponga." };
    revalidatePath("/app/horarios"); revalidatePath("/app/agenda");
    return { status: "success", message: "Ausencia agregada." };
  } catch { return { status: "error", message: "No tienes permiso para editar este negocio." }; }
}
