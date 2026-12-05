import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { PaypalCaptureData } from "@/lib/billing/paypal";

export type LooseRpc = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
};

export type FinalizeResult =
  | { ok: true; businessId: string }
  | { ok: false; reason: "incompleto" | "datos" | "rechazado" | "servidor" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALIDATION_ERRORS = ["monto_no_coincide", "plan_no_existe", "negocio_no_existe", "valor_invalido", "precio_no_definido", "referencia_requerida"];

export function buildCustomId(businessId: string, planId: string, months: number): string {
  return `${businessId}|${planId}|${months}`;
}

export function parseCustomId(value: string | null | undefined): { businessId: string; planId: string; months: number } | null {
  if (!value) return null;
  const [businessId, planId, monthsRaw] = value.split("|");
  const months = Number(monthsRaw);
  if (!UUID.test(businessId ?? "") || !UUID.test(planId ?? "") || ![1, 3, 6, 12].includes(months)) return null;
  return { businessId, planId, months };
}

export async function finalizePaypalCapture(capture: PaypalCaptureData, eventId: string, payload: unknown): Promise<FinalizeResult> {
  if (!capture.id || capture.status !== "COMPLETED") return { ok: false, reason: "incompleto" };
  const parsed = parseCustomId(capture.custom_id);
  const amount = Number(capture.amount?.value);
  if (!parsed || capture.amount?.currency_code !== "USD" || !Number.isFinite(amount)) return { ok: false, reason: "datos" };

  try {
    const admin = createAdminClient() as unknown as LooseRpc;
    const { error } = await admin.rpc("register_gateway_subscription_payment", {
      p_business: parsed.businessId,
      p_plan: parsed.planId,
      p_months: parsed.months,
      p_currency: "USD",
      p_amount: amount,
      p_provider: "paypal",
      p_provider_ref: capture.id,
      p_event_id: eventId,
      p_payload: { capture, source: payload ?? {} },
    });
    if (error) {
      console.error("paypal_finalize_error", capture.id, error.message);
      return { ok: false, reason: VALIDATION_ERRORS.some((code) => error.message.includes(code)) ? "rechazado" : "servidor" };
    }
    return { ok: true, businessId: parsed.businessId };
  } catch (error) {
    console.error("paypal_finalize_exception", capture.id, error instanceof Error ? error.message : "desconocido");
    return { ok: false, reason: "servidor" };
  }
}
