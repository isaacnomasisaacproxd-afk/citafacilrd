"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const tokenSchema = z.string().length(64).regex(/^[a-f0-9]+$/i);

export async function cancelCustomerAppointmentAction(token: string) {
  const validToken = tokenSchema.safeParse(token);
  if (!validToken.success) return { ok: false as const, message: "El enlace de reserva no es válido." };
  try {
    const admin = createAdminClient();
    const { error } = await admin.rpc("customer_cancel_appointment", { p_token: validToken.data, p_reason: "Cancelada por el cliente desde su enlace de reserva." });
    if (error) return { ok: false as const, message: "No se pudo cancelar. Puede que la cita ya haya cambiado de estado." };
    revalidatePath(`/reserva/${validToken.data}`);
    return { ok: true as const, message: "Tu cita fue cancelada." };
  } catch {
    return { ok: false as const, message: "El servicio no está configurado temporalmente. Inténtalo más tarde." };
  }
}

export async function rescheduleCustomerAppointmentAction(input: { token: string; newStart: string; newEmployeeId: string }) {
  const parsed = z.object({ token: tokenSchema, newStart: z.iso.datetime({ offset: true }), newEmployeeId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "El horario seleccionado no es válido." };
  try {
    const admin = createAdminClient();
    const { error } = await admin.rpc("customer_reschedule_appointment", { p_token: parsed.data.token, p_new_start: parsed.data.newStart, p_new_employee: parsed.data.newEmployeeId });
    if (error) return { ok: false as const, message: "Ese horario ya no está disponible. Elige otro." };
    revalidatePath(`/reserva/${parsed.data.token}`);
    return { ok: true as const, message: "Tu cita fue reprogramada." };
  } catch {
    return { ok: false as const, message: "No se pudo actualizar la cita en este momento." };
  }
}
