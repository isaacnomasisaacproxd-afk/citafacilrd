import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { Card } from "@/components/ui/card";
import { OnboardingForm } from "@/features/onboarding/onboarding-form";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Configura tu negocio | CitaFácilRD" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: membership } = await supabase.from("business_members").select("business_id, role").eq("user_id", user.id).in("role", ["owner", "admin"]).limit(1).maybeSingle();
  if (membership) redirect(`/app?business=${membership.business_id}`);

  return <main className="min-h-screen bg-[#f7f8f4] px-4 py-8 sm:px-6 sm:py-12">
    <div className="mx-auto max-w-3xl">
      <Link href="/" aria-label="CitaFácilRD, inicio"><BrandMark /></Link>
      <div className="mb-7 mt-10 max-w-2xl"><p className="section-eyebrow">Empecemos</p><h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#173d31] sm:text-4xl">Prepara tu negocio para recibir citas</h1><p className="mt-3 text-base leading-7 text-[#6b7a70]">Con unos datos básicos tendrás una página lista para compartir con tus clientes.</p></div>
      <Card className="rounded-[26px] p-5 sm:p-8"><OnboardingForm /></Card>
    </div>
  </main>;
}
