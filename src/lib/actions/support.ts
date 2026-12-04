"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessManager, requireUser } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";

export async function submitSupportRequestAction(formData: FormData): Promise<void> {
  const parsed = z.object({
    subject: z.string().trim().min(3).max(120),
    body: z.string().trim().min(5).max(2000),
  }).safeParse({
    subject: formData.get("subject"),
    body: formData.get("body"),
  });
  const businessId = String(formData.get("businessId") ?? "");
  if (!parsed.success || !z.uuid().safeParse(businessId).success) redirect("/app/soporte?error=datos");

  const user = await requireUser();
  await requireBusinessManager(businessId);
  const admin = createAdminClient();
  const loose = admin as unknown as LooseRpc;
  const { data: planData, error: planError } = await loose.rpc("business_plan", { p_business: businessId });
  if (planError || !planData || typeof planData !== "object") redirect("/app/soporte?error=plan");
  const features = (planData as { features?: Record<string, unknown> }).features ?? {};
  const priority = features.priority_support === true;

  const { error } = await admin.from("support_requests").insert({
    business_id: businessId,
    user_id: user.id,
    subject: parsed.data.subject,
    body: parsed.data.body,
    priority,
    status: "open",
  });
  if (error) redirect("/app/soporte?error=guardar");
  redirect("/app/soporte?enviado=1");
}
