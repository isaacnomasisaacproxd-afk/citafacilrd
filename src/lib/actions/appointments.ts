"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthorizationError, requireBusinessManager } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

const appointmentIdSchema = z.uuid();

export async function changeAppointmentStatusAction(input: { businessId: string; appointmentId: string; to: "confirmed" | "cancelled" | "completed" | "no_show" }) {
  const parsed = z.object({ businessId: z.uuid(), appointmentId: appointmentIdSchema, to: z.enum(["confirmed", "cancelled", "completed", "no_show"]) }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "La solicitud no es válida." };
  try {
    const actor = await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("change_appointment_status", { p_actor: actor.id, p_appointment: parsed.data.appointmentId, p_to: parsed.data.to });
    if (error || !data) return { ok: false as const, message: "No se pudo actualizar la cita. Puede que el estado haya cambiado." };
    revalidatePath("/app");
    revalidatePath("/app/agenda");
    return { ok: true as const, message: "El estado de la cita se actualizó." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false as const, message: "No tienes permiso para cambiar esta cita." };
    return { ok: false as const, message: "No se pudo completar la acción. Revisa la configuración del servidor." };
  }
}

export async function rescheduleAppointmentAction(input: { businessId: string; appointmentId: string; newStart: string; employeeId: string }) {
  const parsed = z.object({ businessId: z.uuid(), appointmentId: z.uuid(), employeeId: z.uuid(), newStart: z.iso.datetime({ offset: true }) }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "La fecha u hora no es válida." };
  try {
    const actor = await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("reschedule_appointment", { p_actor: actor.id, p_appointment: parsed.data.appointmentId, p_new_start: parsed.data.newStart, p_new_employee: parsed.data.employeeId });
    if (error || !data) return { ok: false as const, message: "Ese horario ya no está disponible." };
    revalidatePath("/app/agenda");
    return { ok: true as const, message: "Cita reprogramada." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false as const, message: "No tienes permiso para cambiar esta cita." };
    return { ok: false as const, message: "No se pudo completar la acción." };
  }
}
