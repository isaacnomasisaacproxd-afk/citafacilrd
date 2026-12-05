"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AuthorizationError, requireBusinessManager, requireUser } from "@/lib/auth/guards";
import { buildCustomId, type LooseRpc } from "@/lib/billing/finalize";
import { createPaypalOrder, paypalConfigured } from "@/lib/billing/paypal";
import { createAdminClient } from "@/lib/supabase/admin";

const monthsSchema = z.coerce.number().int().refine((value) => [1, 3, 6, 12].includes(value));

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export async function startPaypalCheckoutAction(formData: FormData): Promise<void> {
  const back = formData.get("back") === "elegir" ? "/elegir-plan" : "/app/suscripcion";
  const parsed = z
    .object({ businessId: z.uuid(), planId: z.uuid(), months: monthsSchema })
    .safeParse({ businessId: formData.get("businessId"), planId: formData.get("planId"), months: formData.get("months") });
  if (!parsed.success) redirect(`${back}?error=datos`);
  await requireUser();

  let approveUrl: string | null = null;
  let failure = "paypal";
  let code = "";
  try {
    if (!paypalConfigured()) throw new Error("paypal_no_configurado");
    await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient();
    const { data: plan } = await admin
      .from("subscription_plans")
      .select("id,code,name,price_usd,active")
      .eq("id", parsed.data.planId)
      .maybeSingle();
    if (!plan || !plan.active || plan.code === "free" || !plan.price_usd || Number(plan.price_usd) <= 0) {
      failure = "plan";
      throw new Error("plan_no_disponible");
    }
    const total = Math.round(Number(plan.price_usd) * parsed.data.months * 100) / 100;
    const base = siteUrl();
    const order = await createPaypalOrder({
      amountUsd: total.toFixed(2),
      description: `CitaFacilRD plan ${plan.name} (${parsed.data.months} ${parsed.data.months === 1 ? "mes" : "meses"})`,
      customId: buildCustomId(parsed.data.businessId, plan.id, parsed.data.months),
      returnUrl: `${base}/app/suscripcion/paypal/retorno`,
      cancelUrl: `${base}${back}?pago=cancelado`,
      requestId: crypto.randomUUID(),
    });
    approveUrl = order.approveUrl;
  } catch (error) {
    if (error instanceof AuthorizationError) failure = "permiso";
    else if (error instanceof Error && error.message === "paypal_no_configurado") failure = "config";
    else {
      const detail = error instanceof Error ? error.message : "desconocido";
      if (detail.includes("paypal_auth_401:invalid_client")) failure = "paypal_credenciales";
      else if (detail.includes("paypal_entorno_invalido")) failure = "paypal_entorno";
      if (detail.includes("PAYEE_ACCOUNT_RESTRICTED")) {
        failure = "paypal_cuenta";
      }
      code = crypto.randomUUID().slice(0, 8).toUpperCase();
      console.error("paypal_checkout_error", { reference: code, detail });
    }
  }
  if (!approveUrl) redirect(`${back}?error=${failure}${code ? `&ref=${encodeURIComponent(code.slice(0, 80))}` : ""}`);
  redirect(approveUrl);
}

export async function reportBankTransferAction(formData: FormData): Promise<void> {
  const parsed = z
    .object({
      businessId: z.uuid(),
      planId: z.uuid(),
      months: monthsSchema,
      reference: z.string().trim().min(4).max(100),
    })
    .safeParse({
      businessId: formData.get("businessId"),
      planId: formData.get("planId"),
      months: formData.get("months"),
      reference: formData.get("reference") ?? "",
    });
  if (!parsed.success) redirect("/app/suscripcion?error=datos");
  const user = await requireUser();

  let failure: string | null = null;
  try {
    await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient() as unknown as LooseRpc;
    const { error } = await admin.rpc("report_subscription_payment", {
      p_actor: user.id,
      p_business: parsed.data.businessId,
      p_plan: parsed.data.planId,
      p_months: parsed.data.months,
      p_currency: "DOP",
      p_reference: parsed.data.reference,
      p_key: crypto.randomUUID(),
    });
    if (error) failure = error.message.includes("demasiados_pagos_pendientes") ? "pendientes" : "transferencia";
  } catch (error) {
    failure = error instanceof AuthorizationError ? "permiso" : "transferencia";
  }
  if (failure) redirect(`/app/suscripcion?error=${failure}`);
  revalidatePath("/app/suscripcion");
  redirect("/app/suscripcion?pago=reportado");
}
