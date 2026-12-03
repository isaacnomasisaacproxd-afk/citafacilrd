import { redirect } from "next/navigation";
import Link from "next/link";
import { Building2, Check, Clock3, ExternalLink, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";
import { setBusinessStatusFormAction } from "@/lib/actions/onboarding";
import { AuthorizationError, requireSuperadmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatBusinessTime } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Aprobación de negocios | CitaFácilRD", robots: { index: false, follow: false } };

export default async function PlatformBusinessesPage() {
  try { await requireSuperadmin(); } catch (error) { if (error instanceof AuthorizationError) redirect("/app"); throw error; }
  const admin = createAdminClient();
  const { data: businesses } = await admin.from("businesses").select("id,name,slug,category,description,address,phone,timezone,status,created_at").eq("status", "pending").order("created_at").limit(100);
  return <main className="min-h-screen bg-[#f7f8f4] px-4 py-8 sm:px-6"><div className="mx-auto max-w-4xl">
    <Link href="/app" className="text-sm font-semibold text-[#286846]">CitaFácilRD · Plataforma</Link><div className="mt-8"><p className="section-eyebrow">Revisión de comercios</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#173d31]">Negocios pendientes</h1><p className="mt-2 text-sm text-[#78867c]">Revisa la información y aprueba los negocios que estén listos para recibir reservas.</p></div>
    <div className="mt-6 grid gap-4">{businesses?.map((business) => <Card key={business.id} className="rounded-2xl p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#edf4ea] text-[#47744f]"><Building2 size={19}/></span><div><h2 className="font-semibold text-[#294a37]">{business.name}</h2><p className="mt-1 text-sm text-[#718077]">{business.category} · /{business.slug}</p></div></div><AppointmentStatusBadge status={business.status}/></div>
      {business.description && <p className="mt-4 text-sm leading-6 text-[#66766b]">{business.description}</p>}<div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#849087]"><span className="flex items-center gap-1.5"><Clock3 size={13}/>Solicitud {formatBusinessTime(business.created_at,business.timezone)}</span>{business.address && <span>{business.address}</span>}{business.phone && <span>{business.phone}</span>}</div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#edf1ec] pt-4"><a href={`/${business.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#286846]"><ExternalLink size={15}/>Previsualizar página</a><div className="flex gap-2"><form action={setBusinessStatusFormAction.bind(null,business.id,"suspended")}><input type="hidden" name="reason" value="Solicitud rechazada durante la revisión inicial."/><button type="submit" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#f0d8d4] px-4 text-sm font-semibold text-[#a1473c]"><X size={15}/>Rechazar</button></form><form action={setBusinessStatusFormAction.bind(null,business.id,"active")}><button type="submit" className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#155b46] px-4 text-sm font-semibold text-white"><Check size={15}/>Aprobar</button></form></div></div>
    </Card>)}{!businesses?.length && <Card className="rounded-2xl p-10 text-center"><Check className="mx-auto text-[#529063]" size={26}/><p className="mt-3 font-semibold text-[#294a37]">No hay negocios pendientes</p><p className="mt-1 text-sm text-[#849087]">Las nuevas solicitudes aparecerán en esta lista.</p></Card>}</div>
  </div></main>;
}
