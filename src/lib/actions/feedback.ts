"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusinessManager, requireUser } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";

export async function submitAppFeedbackAction(formData: FormData): Promise<void> {
  const parsed = z.object({
    category: z.enum(["idea", "bug", "experience", "other"]),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    message: z.string().trim().min(10).max(2000),
    businessId: z.uuid(),
  }).safeParse({
    category: formData.get("category"),
    rating: formData.get("rating") || undefined,
    message: formData.get("message"),
    businessId: formData.get("businessId"),
  });
  if (!parsed.success) redirect("/app/feedback?error=datos");
  const user = await requireUser();
  await requireBusinessManager(parsed.data.businessId);
  const admin = createAdminClient() as unknown as LooseRpc;
  const { error } = await admin.rpc("submit_app_feedback", {
    p_business_id: parsed.data.businessId,
    p_user_id: user.id,
    p_category: parsed.data.category,
    p_rating: parsed.data.rating ?? null,
    p_message: parsed.data.message,
  });
  if (error) redirect("/app/feedback?error=guardar");
  redirect("/app/feedback?enviado=1");
}
