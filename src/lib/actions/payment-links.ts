"use server";

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { requireBusinessManager } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

export async function createAppointmentPaymentLinkAction(input: { businessId: string; appointmentId: string }) {
  const parsed = z.object({ businessId: z.uuid(), appointmentId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Selecciona una cita válida." };

  try {
    const actor = await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient();
    const { data: appointment, error } = await admin.from("appointments")
      .select("id,status,hold_expires_at")
      .eq("id", parsed.data.appointmentId)
      .eq("business_id", parsed.data.businessId)
      .maybeSingle();

    if (error || !appointment) return { ok: false as const, message: "No encontramos esa cita." };
    if (!["pending_payment", "confirmed"].includes(appointment.status)) {
      return { ok: false as const, message: "Esta cita no admite enlaces de pago." };
    }
    if (appointment.status === "pending_payment" && appointment.hold_expires_at && new Date(appointment.hold_expires_at).getTime() <= Date.now()) {
      return { ok: false as const, message: "La reserva ha vencido. Actualiza la cita antes de compartir el enlace." };
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const { error: insertError } = await admin.from("appointment_payment_links").insert({
      appointment_id: appointment.id,
      business_id: parsed.data.businessId,
      token_hash: tokenHash,
      created_by: actor.id,
      expires_at: expiresAt,
    });
    if (insertError) return { ok: false as const, message: "No se pudo crear el enlace de pago." };

    const { error: revokeError } = await admin.from("appointment_payment_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("appointment_id", appointment.id)
      .eq("business_id", parsed.data.businessId)
      .neq("token_hash", tokenHash)
      .is("revoked_at", null);
    if (revokeError) {
      await admin.from("appointment_payment_links").update({ revoked_at: new Date().toISOString() }).eq("token_hash", tokenHash);
      return { ok: false as const, message: "No se pudo renovar el enlace anterior. Inténtalo de nuevo." };
    }

    const host = process.env.VERCEL_ENV === "production"
      ? "citafacilrd.com"
      : (process.env.VERCEL_URL || "citafacilrd.com");
    return { ok: true as const, url: `https://${host}/pagar/${token}`, expiresAt };
  } catch {
    return { ok: false as const, message: "No tienes permiso para crear enlaces de esta cita." };
  }
}
