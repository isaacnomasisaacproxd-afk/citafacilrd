import "server-only";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export async function getCurrentBusiness() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from("business_members").select("business_id, role, businesses(id,name,slug,status,timezone,category,description,address,phone,whatsapp,tagline,brand_color)").eq("user_id", user.id).in("role", ["owner", "admin"]).order("created_at").limit(10);
  const membership = data?.[0];
  const business = membership ? (Array.isArray(membership.businesses) ? membership.businesses[0] : membership.businesses) : null;
  if (!business) redirect("/onboarding");
  return { user, supabase, business };
}
