"use server";

import { z } from "zod";
import { requireBusinessManager } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

export async function createAppointmentPaymentLinkAction(input: { businessId: string; appointmentId: string }) {
  const parsed = z.object({ businessId: z.uuid(), appointmentId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Selecciona una cita válida." };
  try {
    await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient();
    const { data, error } = await admin.from("appointments")
      .select("access_token,status,hold_expires_at")
      .eq("id", parsed.data.appointmentId)
      .eq("business_id", parsed.data.businessId)
      .maybeSingle();
    if (error || !data) return { ok: false as const, message: "No encontramos esa cita." };
    if (!["pending_payment", "confirmed"].includes(data.status)) return { ok: false as const, message: "Esta cita no admite enlaces de pago." };
    if (data.status === "pending_payment" && data.hold_expires_at && new Date(data.hold_expires_at).getTime() <= Date.now()) {
      return { ok: false as const, message: "La reserva ha vencido. Actualiza la cita antes de compartir el enlace." };
    }
    if (!/^[a-f0-9]{64}$/i.test(data.access_token)) return { ok: false as const, message: "No se pudo generar un enlace seguro." };
    const host = process.env.VERCEL_ENV === "production" ? "citafacilrd.com" : (process.env.VERCEL_URL || "citafacilrd.com");
    return { ok: true as const, url: `https://${host}/reserva/${data.access_token}` };
  } catch {
    return { ok: false as const, message: "No tienes permiso para crear enlaces de esta cita." };
  }
}
