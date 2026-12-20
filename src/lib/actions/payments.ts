"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusinessManager } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

export type PaymentState = { status: "idle" | "success" | "error"; message: string; idempotencyKey: string };

export async function recordPaymentAction(businessId: string, previous: PaymentState, formData: FormData): Promise<PaymentState> {
  const idempotencyKey = z.uuid().safeParse(formData.get("idempotencyKey"));
  const parsed = z.object({ appointmentId: z.uuid(), amount: z.coerce.number().positive().max(99999999), kind: z.enum(["deposit", "balance", "full", "refund"]), method: z.enum(["cash", "bank_transfer"]), reference: z.string().trim().max(120), notes: z.string().trim().max(500) }).safeParse({ appointmentId: formData.get("appointmentId"), amount: formData.get("amount"), kind: formData.get("kind"), method: formData.get("method"), reference: formData.get("reference") ?? "", notes: formData.get("notes") ?? "" });
  if (!z.uuid().safeParse(businessId).success || !parsed.success || !idempotencyKey.success) return { status: "error", message: "Revisa los datos del pago.", idempotencyKey: previous.idempotencyKey };
  try {
    const actor = await requireBusinessManager(businessId);
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("record_payment", { p_actor: actor.id, p_appointment: parsed.data.appointmentId, p_amount: parsed.data.amount, p_kind: parsed.data.kind, p_method: parsed.data.method, p_notes: parsed.data.notes, p_reference: parsed.data.reference, p_verified: true, p_idempotency_key: idempotencyKey.data });
    if (error || !data) return { status: "error", message: "No se pudo confirmar el registro del pago. Puedes reintentar sin duplicarlo.", idempotencyKey: idempotencyKey.data };
    revalidatePath("/app/pagos"); revalidatePath("/app/agenda");
    return { status: "success", message: "Pago registrado y verificado.", idempotencyKey: crypto.randomUUID() };
  } catch { return { status: "error", message: "No se pudo confirmar el registro del pago. Puedes reintentar sin duplicarlo.", idempotencyKey: idempotencyKey.success ? idempotencyKey.data : previous.idempotencyKey }; }
}

export async function verifyPaymentAction(input: { businessId: string; paymentId: string; approve: boolean }) {
  const parsed = z.object({ businessId: z.uuid(), paymentId: z.uuid(), approve: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Solicitud inválida." };
  try {
    const actor = await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("verify_payment", { p_actor: actor.id, p_payment: parsed.data.paymentId, p_approve: parsed.data.approve });
    if (error || !data) return { ok: false as const, message: "No se pudo confirmar la actualización del pago." };
    revalidatePath("/app/pagos"); revalidatePath("/app/agenda");
    return { ok: true as const, message: parsed.data.approve ? "Pago verificado." : "Pago rechazado." };
  } catch { return { ok: false as const, message: "No tienes permiso para verificar pagos." }; }
}
