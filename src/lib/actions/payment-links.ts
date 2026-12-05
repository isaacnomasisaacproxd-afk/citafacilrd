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
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const admin = createAdminClient();
    const { error } = await admin.rpc("create_appointment_payment_link", {
      p_actor: actor.id,
      p_business: parsed.data.businessId,
      p_appointment: parsed.data.appointmentId,
      p_token_hash: tokenHash,
      p_expires_at: expiresAt,
    });

    if (error) return { ok: false as const, message: "No se pudo crear el enlace. Comprueba que la migración de enlaces de pago esté instalada." };

    const host = process.env.VERCEL_ENV === "production"
      ? "citafacilrd.com"
      : (process.env.VERCEL_URL || "citafacilrd.com");
    return { ok: true as const, url: `https://${host}/pagar/${token}`, expiresAt };
  } catch {
    return { ok: false as const, message: "No tienes permiso para crear enlaces de esta cita." };
  }
}
