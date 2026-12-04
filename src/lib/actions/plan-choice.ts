"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { AuthorizationError, requireBusinessManager, requireUser } from "@/lib/auth/guards";
import type { LooseRpc } from "@/lib/billing/finalize";
import { createAdminClient } from "@/lib/supabase/admin";

export async function chooseFreePlanAction(formData: FormData): Promise<void> {
  const parsed = z.object({ businessId: z.uuid() }).safeParse({ businessId: formData.get("businessId") });
  if (!parsed.success) redirect("/elegir-plan?error=datos");
  const user = await requireUser();

  let ok = false;
  try {
    await requireBusinessManager(parsed.data.businessId);
    const admin = createAdminClient() as unknown as LooseRpc;
    const { error } = await admin.rpc("switch_to_free_plan", { p_actor: user.id, p_business: parsed.data.businessId });
    ok = !error;
  } catch (error) {
    if (!(error instanceof AuthorizationError)) console.error("plan_gratis_error", error instanceof Error ? error.message : "desconocido");
  }
  redirect(ok ? "/app" : "/elegir-plan?error=gratis");
}
