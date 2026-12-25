import { Tutorial } from "@/components/tutorial";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/features/dashboard/shell";
import { requireBusinessManager, requireUser } from "@/lib/auth/guards";
import type { LooseRpc } from "@/lib/billing/finalize";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type PlanState = { plan_name?: string; state?: string; period_end?: string | null };

async function loadPlanInfo(businessId: string): Promise<{ needsChoice: boolean; plan: PlanState | null }> {
  try {
    const admin = createAdminClient() as unknown as LooseRpc;
    const [choice, plan] = await Promise.all([
      admin.rpc("business_needs_plan_choice", { p_business: businessId }),
      admin.rpc("business_plan", { p_business: businessId }),
    ]);
    return {
      needsChoice: choice.data === true,
      plan: plan.data && typeof plan.data === "object" ? (plan.data as PlanState) : null,
    };
  } catch {
    return { needsChoice: false, plan: null };
  }
}

export default async function BusinessAppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: memberships } = await supabase.from("business_members").select("business_id, role, businesses(id,name,slug,status)").eq("user_id", user.id).in("role", ["owner", "admin"]).order("created_at").limit(10);
  const membership = memberships?.[0];
  if (!membership) redirect("/onboarding");
  const business = Array.isArray(membership.businesses) ? membership.businesses[0] : membership.businesses;
  if (!business) redirect("/onboarding");
  await requireBusinessManager(business.id);

  const { needsChoice, plan } = await loadPlanInfo(business.id);
  if (needsChoice) redirect("/elegir-plan");

  const day = new Intl.DateTimeFormat("es-DO", { dateStyle: "long", timeZone: "America/Santo_Domingo" });
  const end = plan?.period_end ? day.format(new Date(plan.period_end)) : null;
  let banner: string | null = null;
  if (plan?.state === "expiring" && end) banner = `Tu plan ${plan.plan_name} vence el ${end}. Renueva antes de esa fecha para no perderlo.`;
  if (plan?.state === "restricted" && end) banner = `Tu plan ${plan.plan_name} venció el ${end} y tu negocio volvió al plan Gratis. Renueva para recuperarlo.`;

  return (
    <DashboardShell business={business}>
      {banner && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fdf2e3] px-4 py-3 text-sm text-[#7a4b0c]">
          <span>{banner}</span>
          <Link href="/app/suscripcion" className="font-semibold underline">Renovar ahora</Link>
        </div>
      )}
      {children}
      <Tutorial audience="negocio" />
    </DashboardShell>
  );
}
