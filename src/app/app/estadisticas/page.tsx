import Link from "next/link";
import { BarChart3, CalendarDays, CircleDollarSign, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";
import { formatDop } from "@/lib/format";
import { getCurrentTimeMs } from "@/lib/time";

export const dynamic = "force-dynamic";

type PlanInfo = { features?: Record<string, unknown>; effective_code?: string; plan_name?: string };

export default async function StatisticsPage() {
  const { supabase, business } = await getCurrentBusiness();
  const admin = createAdminClient() as unknown as LooseRpc;
  const { data: planData } = await admin.rpc("business_plan", { p_business: business.id });
  const plan = planData && typeof planData === "object" ? planData as PlanInfo : null;
  const features = plan?.features ?? {};
  const statsEnabled = features.stats === true;
  const advancedEnabled = features.advanced_reports === true;

  if (!statsEnabled) return <div className="mx-auto grid max-w-2xl gap-5 py-10 text-center">
    <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#edf4ea] text-[#44724e]"><BarChart3 /></div>
    <div><p className="section-eyebrow">Estadísticas del negocio</p><h1 className="mt-2 text-3xl font-semibold">Conoce el rendimiento de tu negocio</h1><p className="mt-2 text-sm leading-6 text-[#78867c]">Las estadísticas están incluidas en los planes Pro y Premium. Actualiza tu plan para consultar citas, ingresos y tendencias.</p></div>
    <div><ButtonLink href="/app/suscripcion">Ver planes disponibles</ButtonLink></div>
  </div>;

  // Recupera una ventana completa sin depender de la zona horaria UTC del servidor.
  const days = advancedEnabled ? 90 : 30;
  const from = new Date(getCurrentTimeMs() - (days + 2) * 24 * 60 * 60 * 1000);
  const { data } = await supabase.from("appointments")
    .select("id,service_name,service_price,starts_at,status")
    .eq("business_id", business.id).gte("starts_at", from.toISOString())
    .order("starts_at", { ascending: true }).limit(5000);
  const appointments = data ?? [];
  const completed = appointments.filter(a => a.status === "completed");
  const revenue = completed.reduce((sum,a) => sum + Number(a.service_price || 0),0);
  const cancelled = appointments.filter(a => a.status === "cancelled").length;
  const noShows = appointments.filter(a => a.status === "no_show").length;
  const total = appointments.length;
  const localDateParts = new Intl.DateTimeFormat("en-US", { timeZone: business.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const localPart = (type: string) => localDateParts.find((part) => part.type === type)?.value ?? "01";
  const calendarToday = new Date(Date.UTC(Number(localPart("year")), Number(localPart("month")) - 1, Number(localPart("day"))));
  const dateKeyInBusinessZone = (value: string) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: business.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
    const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "01";
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  const buckets = Array.from({length:days},(_,i) => {
    const d = new Date(calendarToday);
    d.setUTCDate(d.getUTCDate() - (days - 1 - i));
    const key = d.toISOString().slice(0,10);
    const dayItems = completed.filter(a => dateKeyInBusinessZone(a.starts_at) === key);
    return { key, label: new Intl.DateTimeFormat("es-DO",{day:"2-digit",month:"short",timeZone:"UTC"}).format(d), revenue: dayItems.reduce((s,a)=>s+Number(a.service_price||0),0), count: dayItems.length };
  });
  const maxRevenue = Math.max(1,...buckets.map(b=>b.revenue));
  const services = Object.entries(completed.reduce<Record<string,number>>((acc,a)=>{acc[a.service_name]=(acc[a.service_name]??0)+1;return acc;},{})).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const maxService = Math.max(1,...services.map(s=>s[1]));
  const rate = total ? Math.round(completed.length/total*100) : 0;

  return <div className="grid gap-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="section-eyebrow">Rendimiento</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Estadísticas</h1><p className="mt-2 text-sm text-[#78867c]">Datos reales de {business.name} · últimos {advancedEnabled ? "90" : "30"} días</p></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#edf4ea] px-3 py-1.5 text-xs font-semibold text-[#356448]">{plan?.plan_name ?? "Tu plan"}</span>{advancedEnabled && <Link href="/api/reports/appointments" prefetch={false} className="rounded-full border border-[#d8e3d9] bg-white px-3 py-1.5 text-xs font-semibold text-[#286846] hover:bg-[#f3f7f1]">Descargar reporte CSV</Link>}</div></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title="Ingresos completados" value={formatDop(revenue)} note="Solo citas completadas" icon={<CircleDollarSign size={18}/>} />
      <Metric title="Citas recibidas" value={String(total)} note="En el período seleccionado" icon={<CalendarDays size={18}/>} />
      <Metric title="Citas completadas" value={`${rate}%`} note={`${completed.length} completadas`} icon={<TrendingUp size={18}/>} />
      <Metric title="Canceladas / no asistió" value={String(cancelled+noShows)} note={`${cancelled} canceladas · ${noShows} ausencias`} icon={<BarChart3 size={18}/>} />
    </div>
    <Card className="rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Ingresos por día</h2><p className="mt-1 text-xs text-[#849087]">Suma de servicios marcados como completados · últimos {advancedEnabled ? "90" : "30"} días</p></div><span className="text-xs text-[#78867c]">{days} días</span></div>
      {completed.length ? <div className="mt-6 flex h-52 items-end gap-1.5 sm:gap-2">{buckets.map((b,index)=><div key={b.key} className="group flex h-full min-w-0 flex-1 flex-col justify-end" title={`${b.label}: ${formatDop(b.revenue)}`}><div className="mb-1 h-5 overflow-hidden text-center text-[9px] text-[#698071]">{b.revenue>0?formatDop(b.revenue):""}</div><div className="w-full rounded-t-md bg-[#5b9671] transition hover:bg-[#286846]" style={{height:`${Math.max(b.revenue>0?4:0,b.revenue/maxRevenue*68)}%`}}/><span className="mt-2 truncate text-center text-[9px] text-[#849087]">{days === 30 || index % 7 === 0 ? b.label : ""}</span></div>)}</div> : <p className="py-12 text-center text-sm text-[#849087]">Todavía no hay ingresos completados en este período.</p>}
    </Card>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="rounded-2xl p-5"><h2 className="font-semibold">Servicios más reservados</h2><p className="mt-1 text-xs text-[#849087]">Según citas completadas</p>{services.length ? <div className="mt-5 grid gap-4">{services.map(([name,count])=><div key={name}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate font-medium">{name}</span><span className="text-[#78867c]">{count}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ec]"><div className="h-full rounded-full bg-[#5b9671]" style={{width:`${count/maxService*100}%`}}/></div></div>)}</div>:<p className="py-10 text-center text-sm text-[#849087]">Aún no hay datos suficientes.</p>}</Card>
      <Card className="rounded-2xl p-5"><h2 className="font-semibold">Resumen de actividad</h2><p className="mt-1 text-xs text-[#849087]">Distribución de las citas del período</p><div className="mt-6 grid gap-4">{[["Completadas",completed.length,"#397b55"],["Canceladas",cancelled,"#c58a45"],["No asistió",noShows,"#b65d58"],["Otras / pendientes",Math.max(0,total-completed.length-cancelled-noShows),"#9aa89e"]].map(([label,value,color])=><div key={String(label)}><div className="mb-1 flex justify-between text-sm"><span>{label}</span><strong>{value}</strong></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ec]"><div className="h-full rounded-full" style={{width:`${total?Number(value)/total*100:0}%`,backgroundColor:String(color)}}/></div></div>)}</div></Card>
    </div>
    {!advancedEnabled && <div className="rounded-2xl border border-[#e7eee5] bg-white px-5 py-4 text-sm text-[#687a70]">¿Quieres analizar tendencias de 90 días y reportes más detallados? <Link className="font-semibold text-[#286846] underline" href="/app/suscripcion">Conoce Premium</Link>.</div>}
  </div>;
}

function Metric({title,value,note,icon}:{title:string;value:string;note:string;icon:React.ReactNode}) {
 return <Card className="rounded-2xl p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-[#6e7d72]">{title}</p><span className="grid size-9 place-items-center rounded-xl bg-[#edf4ea] text-[#44724e]">{icon}</span></div><p className="mt-4 text-2xl font-semibold tracking-tight text-[#194331]">{value}</p><p className="mt-1 text-xs text-[#87928a]">{note}</p></Card>;
}
