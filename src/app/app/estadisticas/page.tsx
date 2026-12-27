import { FunnelCard } from "@/features/metrics/funnel-card";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, CheckCircle2, CircleDollarSign, Clock3, Download, XCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";
import { formatDop } from "@/lib/format";

export const dynamic = "force-dynamic";

type PlanInfo = { features?: Record<string, unknown>; plan_name?: string };
type Appointment = {
  id: string; service_name: string; service_price: number | null; starts_at: string; status: string;
  customers?: { name?: string | null } | { name?: string | null }[] | null;
  employees?: { name?: string | null } | { name?: string | null }[] | null;
};

const DAY = 86400000;
const count = (n: number) => new Intl.NumberFormat("es-DO").format(n);
function keyFor(value: Date | string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? "01";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
function addDays(key: string, days: number) {
  const date = new Date(`${key}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
function labelDate(key: string) {
  return new Intl.DateTimeFormat("es-DO", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
}
function Trend({ current, previous }: { current: number; previous: number }) {
  if (previous <= 0) return <span className="text-xs text-[#4D737C]">Sin comparación anterior</span>;
  const change = (current - previous) / previous * 100;
  const Up = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex items-center gap-1 text-xs font-semibold ${change >= 0 ? "text-[#0F3D47]" : "text-[#ad5b51]"}`}><Up size={14}/>{change > 0 ? "+" : ""}{change.toFixed(1)}% vs. período anterior</span>;
}

export default async function StatisticsPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { supabase, business } = await getCurrentBusiness();
  const admin = createAdminClient() as unknown as LooseRpc;
  const { data: planData, error: planError } = await admin.rpc("business_plan", { p_business: business.id });
  const plan = !planError && planData && typeof planData === "object" ? planData as PlanInfo : null;
  const features = plan?.features ?? {};
  const proStats = features.stats === true;
  const premium = features.advanced_reports === true;

  if (!proStats) return <div className="mx-auto grid max-w-2xl gap-5 py-10 text-center">
    <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#F5F8FA] text-[#0F3D47]"><BarChart3/></div>
    <div><p className="section-eyebrow">Estadísticas del negocio</p><h1 className="mt-2 text-3xl font-semibold">Conoce el rendimiento de tu negocio</h1><p className="mt-2 text-sm leading-6 text-[#3D6770]">Consulta tus citas, ingresos, servicios más solicitados y el comportamiento de tu agenda con los planes Pro y Premium.</p></div>
    <div><ButtonLink href="/app/suscripcion">Ver planes disponibles</ButtonLink></div>
  </div>;

  const params = await searchParams;
  const requested = Number(params.period);
  const days = premium && [7, 30, 90].includes(requested) ? requested : premium ? 90 : 30;
  const now = new Date();
  const today = keyFor(now, business.timezone);
  const start = addDays(today, -(days - 1));
  const previousStart = addDays(today, -(days * 2 - 1));
  const from = new Date(`${previousStart}T00:00:00.000Z`);
  const { data, error } = await supabase.from("appointments")
    .select("id,service_name,service_price,starts_at,status,customers(name),employees(name)")
    .eq("business_id", business.id).gte("starts_at", new Date(from.getTime() - DAY).toISOString())
    .lte("starts_at", now.toISOString()).order("starts_at", { ascending: false }).limit(10000);
  const all = (data ?? []) as Appointment[];
  const current = all.filter((a) => { const k = keyFor(a.starts_at, business.timezone); return k >= start && k <= today; });
  const previous = all.filter((a) => { const k = keyFor(a.starts_at, business.timezone); return k >= previousStart && k < start; });
  const completed = current.filter((a) => a.status === "completed");
  const previousCompleted = previous.filter((a) => a.status === "completed");
  const revenue = completed.reduce((s, a) => s + Number(a.service_price ?? 0), 0);
  const previousRevenue = previousCompleted.reduce((s, a) => s + Number(a.service_price ?? 0), 0);
  const cancelled = current.filter((a) => a.status === "cancelled").length;
  const noShows = current.filter((a) => a.status === "no_show").length;
  const completionRate = current.length ? completed.length / current.length * 100 : 0;
  const previousRate = previous.length ? previousCompleted.length / previous.length * 100 : 0;

  const services = Object.entries(current.reduce<Record<string, number>>((acc, a) => {
    acc[a.service_name] = (acc[a.service_name] ?? 0) + 1; return acc;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxService = Math.max(1, ...services.map((s) => s[1]));
  const daily = Array.from({ length: days }, (_, i) => {
    const key = addDays(start, i);
    const items = completed.filter((a) => keyFor(a.starts_at, business.timezone) === key);
    return { key, label: labelDate(key), revenue: items.reduce((s, a) => s + Number(a.service_price ?? 0), 0), count: items.length };
  });
  const chart = days === 90 ? Array.from({ length: 13 }, (_, i) => {
    const items = daily.slice(i * 7, i * 7 + 7);
    return { key: items[0]?.key ?? start, label: items[0]?.label ?? "", revenue: items.reduce((s, a) => s + a.revenue, 0), count: items.reduce((s, a) => s + a.count, 0) };
  }) : daily;
  const maxRevenue = Math.max(1, ...chart.map((b) => b.revenue));
  const statuses = [
    { label: "Completadas", value: completed.length, color: "#0F3D47" },
    { label: "Canceladas", value: cancelled, color: "#c58a45" },
    { label: "No asistió", value: noShows, color: "#b65d58" },
    { label: "Pendientes / otras", value: Math.max(0, current.length - completed.length - cancelled - noShows), color: "#7F9EA5" },
  ];
  const latest = [...current].sort((a, b) => b.starts_at.localeCompare(a.starts_at)).slice(0, 8);

  return <div className="grid gap-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="section-eyebrow">Rendimiento de tu negocio</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#0F3D47]">Estadísticas</h1><p className="mt-2 text-sm text-[#3D6770]">Indicadores reales de {business.name}, calculados con tus citas registradas.</p></div>
      <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#F5F8FA] px-3 py-1.5 text-xs font-semibold text-[#0F3D47]">{plan?.plan_name ?? "Tu plan"}</span>{premium && <Link href="/api/reports/appointments" prefetch={false} className="inline-flex items-center gap-2 rounded-full border border-[#D5E3E6] bg-white px-4 py-2 text-xs font-semibold text-[#0F3D47] hover:bg-[#F5F8FA]"><Download size={14}/>Exportar CSV</Link>}</div>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5E3E6] bg-white px-4 py-3">
      <div><p className="text-sm font-semibold text-[#0F3D47]">Período de análisis</p><p className="mt-0.5 text-xs text-[#3D6770]">Comparación con el período inmediatamente anterior</p></div>
      <div className="flex flex-wrap gap-2">{(premium ? [7, 30, 90] : [30]).map((value) => <Link key={value} href={`/app/estadisticas?period=${value}`} aria-current={days === value ? "true" : undefined} className={`rounded-full px-3 py-2 text-xs font-semibold transition ${days === value ? "bg-[#0F3D47] text-white" : "border border-[#D5E3E6] bg-white text-[#3D6770] hover:bg-[#F5F8FA]"}`}>{value} días</Link>)}</div>
    </div>
    {error && <div role="status" className="rounded-xl border border-[#f0dfc5] bg-[#fff9ef] px-4 py-3 text-sm text-[#805c2f]">No se pudieron cargar todos los datos. Actualiza la página para intentarlo de nuevo.</div>}

    <FunnelCard businessId={business.id} from={start} days={days} />

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title="Ingresos completados" value={formatDop(revenue)} note="Importe de citas completadas" icon={<CircleDollarSign size={18}/>} trend={<Trend current={revenue} previous={previousRevenue}/>}/>
      <Metric title="Citas recibidas" value={count(current.length)} note={`${count(previous.length)} en período anterior`} icon={<CalendarDays size={18}/>} trend={<Trend current={current.length} previous={previous.length}/>}/>
      <Metric title="Tasa de finalización" value={`${completionRate.toFixed(1)}%`} note={`${count(completed.length)} citas completadas`} icon={<CheckCircle2 size={18}/>} trend={previousRate ? <span className={`text-xs font-semibold ${completionRate >= previousRate ? "text-[#0F3D47]" : "text-[#ad5b51]"}`}>{completionRate >= previousRate ? "+" : ""}{(completionRate - previousRate).toFixed(1)} puntos vs. período anterior</span> : <span className="text-xs text-[#4D737C]">Sin comparación anterior</span>}/>
      <Metric title="Canceladas y ausencias" value={count(cancelled + noShows)} note={`${cancelled} canceladas · ${noShows} no asistieron`} icon={<XCircle size={18}/>} trend={<span className="text-xs text-[#4D737C]">Seguimiento de agenda</span>}/>
    </div>

    <Card className="rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-[#0F3D47]">Ingresos a lo largo del tiempo</h2><p className="mt-1 text-xs text-[#3D6770]">Solo se suman citas marcadas como completadas · {days} días</p></div><span className="rounded-full bg-[#F5F8FA] px-3 py-1 text-xs font-medium text-[#3D6770]">{formatDop(revenue)} total</span></div>
      {completed.length ? <div className="mt-7 flex h-56 items-end gap-1.5 sm:gap-2.5" role="img" aria-label={`Gráfico de ingresos de los últimos ${days} días`}>{chart.map((b, i) => <div key={b.key} className="group flex h-full min-w-0 flex-1 flex-col justify-end" title={`${b.label}: ${formatDop(b.revenue)} · ${b.count} citas`}><div className="mb-1 h-4 overflow-hidden text-center text-[9px] text-[#3D6770]">{b.revenue > 0 && (days <= 30 || i % 2 === 0) ? formatDop(b.revenue) : ""}</div><div className="w-full rounded-t-md bg-[#7F9EA5] transition-colors group-hover:bg-[#0F3D47]" style={{ height: `${Math.max(b.revenue > 0 ? 4 : 0, b.revenue / maxRevenue * 72)}%` }}/><span className="mt-2 truncate text-center text-[9px] text-[#3D6770]">{days <= 30 || i % 2 === 0 ? b.label : ""}</span></div>)}</div> : <Empty message="Todavía no hay ingresos completados en este período."/>}
    </Card>

    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="rounded-2xl p-5 sm:p-6"><h2 className="font-semibold text-[#0F3D47]">Servicios más solicitados</h2><p className="mt-1 text-xs text-[#3D6770]">Basado en las reservas recibidas.</p>{services.length ? <div className="mt-5 grid gap-4">{services.map(([name, value]) => <div key={name}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate font-medium">{name}</span><span className="text-[#3D6770]">{count(value)}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#F5F8FA]"><div className="h-full rounded-full bg-[#3D6770]" style={{ width: `${value / maxService * 100}%` }}/></div></div>)}</div> : <Empty message="Aún no hay reservas suficientes para comparar servicios."/>}</Card>
      <Card className="rounded-2xl p-5 sm:p-6"><h2 className="font-semibold text-[#0F3D47]">Estado de las citas</h2><p className="mt-1 text-xs text-[#3D6770]">Distribución de la actividad del período</p>{current.length ? <div className="mt-5 grid gap-4">{statuses.map((s) => <div key={s.label}><div className="mb-1 flex justify-between text-sm"><span>{s.label}</span><strong>{count(s.value)} <span className="font-normal text-[#4D737C]">({Math.round(s.value / current.length * 100)}%)</span></strong></div><div className="h-2 overflow-hidden rounded-full bg-[#F5F8FA]"><div className="h-full rounded-full" style={{ width: `${s.value / current.length * 100}%`, backgroundColor: s.color }}/></div></div>)}</div> : <Empty message="Todavía no hay citas registradas en este período."/>}</Card>
    </div>

    <Card className="overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5F8FA] px-5 py-4"><div><h2 className="font-semibold text-[#0F3D47]">Actividad reciente</h2><p className="mt-1 text-xs text-[#3D6770]">Últimas citas registradas dentro del período</p></div><Link href="/app/agenda" className="text-sm font-semibold text-[#0F3D47]">Abrir agenda</Link></div>
      {latest.length ? <div className="divide-y divide-[#F5F8FA]">{latest.map((item) => {
        const customer = Array.isArray(item.customers) ? item.customers[0] : item.customers;
        const employee = Array.isArray(item.employees) ? item.employees[0] : item.employees;
        const status = item.status === "completed" ? "Completada" : item.status === "cancelled" ? "Cancelada" : item.status === "no_show" ? "No asistió" : item.status === "confirmed" ? "Confirmada" : item.status === "pending_payment" ? "Pendiente de pago" : item.status === "expired" ? "Expirada" : "Pendiente";
        const color = item.status === "completed" ? "bg-[#F5F8FA] text-[#0F3D47]" : item.status === "cancelled" || item.status === "no_show" ? "bg-[#fbefeb] text-[#a35248]" : "bg-[#f5f3e9] text-[#806b32]";
        return <div key={item.id} className="grid gap-2 px-5 py-3.5 sm:grid-cols-[1fr_auto] sm:items-center"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#0F3D47]">{customer?.name ?? "Cliente"} · {item.service_name}</p><p className="mt-1 text-xs text-[#3D6770]">{employee?.name ?? "Profesional"} · {new Intl.DateTimeFormat("es-DO", { timeZone: business.timezone, dateStyle: "medium", timeStyle: "short" }).format(new Date(item.starts_at))}</p></div><div className="flex items-center justify-between gap-3 sm:justify-end"><span className="text-sm font-semibold text-[#0F3D47]">{formatDop(Number(item.service_price ?? 0))}</span><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${color}`}>{status}</span></div></div>;
      })}</div> : <Empty message="No hay actividad reciente en este período."/>}
    </Card>

    {!premium && <div className="rounded-2xl border border-[#D5E3E6] bg-white px-5 py-4 text-sm text-[#3D6770]"><p className="font-semibold text-[#0F3D47]">Más profundidad con Premium</p><p className="mt-1">Premium añade períodos de 7, 30 y 90 días, comparación de tendencias y descarga de reportes CSV.</p><Link className="mt-2 inline-flex font-semibold text-[#0F3D47] underline" href="/app/suscripcion">Conoce Premium</Link></div>}
  </div>;
}

function Metric({ title, value, note, icon, trend }: { title: string; value: string; note: string; icon: React.ReactNode; trend: React.ReactNode }) {
  return <Card className="rounded-2xl p-5"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-[#3D6770]">{title}</p><span className="grid size-9 place-items-center rounded-xl bg-[#F5F8FA] text-[#0F3D47]">{icon}</span></div><p className="mt-4 text-2xl font-semibold tracking-tight text-[#0F3D47]">{value}</p><p className="mt-1 text-xs text-[#4D737C]">{note}</p><div className="mt-3 min-h-4">{trend}</div></Card>;
}
function Empty({ message }: { message: string }) {
  return <div className="py-10 text-center text-sm text-[#3D6770]"><Clock3 className="mx-auto mb-2 text-[#4D737C]" size={21}/>{message}</div>;
}
