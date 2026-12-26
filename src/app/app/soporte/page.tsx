import { Headset, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";
import { submitSupportRequestAction } from "@/lib/actions/support";

export const dynamic = "force-dynamic";

type PlanInfo = { plan_name?: string; features?: Record<string, unknown> };

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ enviado?: string; error?: string }> }) {
  const params = await searchParams;
  const { business, supabase } = await getCurrentBusiness();
  const admin = createAdminClient() as unknown as LooseRpc;
  const { data } = await admin.rpc("business_plan", { p_business: business.id });
  const plan = data && typeof data === "object" ? data as PlanInfo : null;
  const priority = plan?.features?.priority_support === true;
  const { data: requests } = await supabase.from("support_requests")
    .select("id,subject,status,priority,created_at,admin_reply,replied_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(10);

  const errors: Record<string, string> = {
    datos: "Revisa el asunto y el mensaje.",
    plan: "No pudimos verificar tu plan. Inténtalo de nuevo.",
    guardar: "No se pudo enviar tu solicitud. Inténtalo más tarde.",
  };

  return <div className="grid gap-6">
    <div><p className="section-eyebrow">Ayuda</p><h1 className="mt-2 text-3xl font-semibold">Soporte</h1><p className="mt-2 text-sm text-[#3D6770]">Envía una solicitud al equipo de CitaFácil RD y consulta tus solicitudes recientes.</p></div>
    {params.enviado === "1" && <p role="status" className="rounded-xl bg-[#D5E3E6] px-4 py-3 text-sm text-[#0F3D47]">Tu solicitud fue recibida.</p>}
    {params.error && <p role="alert" className="rounded-xl bg-[#fdf2e3] px-4 py-3 text-sm text-[#7a4b0c]">{errors[params.error] ?? "Ocurrió un error."}</p>}
    <Card className="p-5">
      <div className="flex items-center gap-3"><Headset className="text-[#0F3D47]" size={22}/><div><h2 className="font-semibold">Nueva solicitud</h2><p className="text-xs text-[#3D6770]">Plan actual: {plan?.plan_name ?? "Gratis"}</p></div>{priority && <span className="ml-auto rounded-full bg-[#F5F8FA] px-3 py-1 text-xs font-semibold text-[#0F3D47]">Prioritario</span>}</div>
      {priority && <p className="mt-3 flex items-center gap-2 text-sm text-[#3D6770]"><ShieldCheck size={16}/> Tu plan incluye atención prioritaria.</p>}
      <form action={submitSupportRequestAction} className="mt-5 grid gap-3">
        <input type="hidden" name="businessId" value={business.id}/>
        <label className="grid gap-1 text-sm font-medium">Asunto<input name="subject" required minLength={3} maxLength={120} className="min-h-11 rounded-xl border border-[#D5E3E6] px-3 font-normal" placeholder="¿En qué podemos ayudarte?"/></label>
        <label className="grid gap-1 text-sm font-medium">Mensaje<textarea name="body" required minLength={5} maxLength={2000} rows={5} className="rounded-xl border border-[#D5E3E6] p-3 font-normal" placeholder="Describe el problema o tu consulta"/></label>
        <button className="min-h-11 rounded-xl bg-[#0F3D47] px-5 text-sm font-semibold text-white">Enviar solicitud</button>
      </form>
    </Card>
    <Card className="p-5"><h2 className="font-semibold">Solicitudes recientes</h2><div className="mt-4 divide-y divide-[#F5F8FA]">{requests?.length ? requests.map((request) => <div key={request.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{request.subject}</p><span className="text-xs text-[#3D6770]">{request.status === "open" ? "Abierta" : request.status === "answered" ? "Respondida" : "Cerrada"}{request.priority ? " · Prioritaria" : ""}</span></div><p className="mt-1 text-xs text-[#3D6770]">{new Intl.DateTimeFormat("es-DO",{dateStyle:"medium"}).format(new Date(request.created_at))}</p>{request.admin_reply && <p className="mt-2 rounded-xl bg-[#F5F8FA] p-3 text-sm">{request.admin_reply}</p>}</div>) : <p className="py-8 text-center text-sm text-[#3D6770]">Todavía no has enviado solicitudes.</p>}</div></Card>
    <p className="text-xs text-[#4D737C]">La atención prioritaria se marca según las funciones de tu plan. Los tiempos de respuesta dependen del equipo de soporte.</p>
  </div>;
}
