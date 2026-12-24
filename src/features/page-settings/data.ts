import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type PageSettings = {
  cover_style: "clasico" | "aurora" | "claro";
  accent: string;
  announcement: string | null;
  button_label: string | null;
  instagram: string | null;
};

// La tabla y la función de planes no están en los tipos generados.
export function looseAdmin() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createAdminClient() as any;
}

export async function getPageSettings(businessId: string) {
  try {
    const admin = looseAdmin();
    const { data: plan } = await admin.rpc("business_plan", { p_business: businessId });
    if (plan?.features?.page_customization !== true) return { allowed: false, settings: null };
    const { data, error } = await admin.from("business_page_settings").select("cover_style,accent,announcement,button_label,instagram").eq("business_id", businessId).maybeSingle();
    return { allowed: true, ready: !error, settings: (data ?? null) as PageSettings | null };
  } catch {
    return { allowed: false, settings: null };
  }
}
