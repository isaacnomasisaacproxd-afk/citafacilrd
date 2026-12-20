import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, CheckCircle2, CircleDollarSign, Clock3, Download, FileText, Users, XCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";
import { formatDop } from "@/lib/format";

export const dynamic = "force-dynamic";

type PlanInfo = { features?: Record<string, unknown>; plan_name?: string };
type Appointment = {
  id: string;
  service_name: string;
  service_price: number | null;
  starts_at: string;
  status: string;
  customers?: { name?: string | null } | { name?: string | null }[] | null;
  employees?: { name?: string | null } | { name?: string | null }[] | null;
};

const DAY = 86400000;
const count = (value: number) => new Intl.NumberFormat("es-DO").format(value);
const REPORTS = [
  { key: "executive", title: "Resumen ejecutivo", description: "Visión general de citas, ingresos y evolución.", icon: FileText },
  { key: "revenue", title: "Ingresos", description: "Ingresos completados, ticket medio y comparación.", icon: CircleDollarSign },
  { key: "services", title: "Servicios", description: "Servicios más reservados y su rendimiento.", icon: BarChart3 },
  { key: "team", title: "Equipo y agenda", description: "Actividad por profesional y estados de citas.", icon: Users, premium: true },
] as const;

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
function Trend({ current, previous, suffix = "% vs. período anterior", points = false }: { current: number; previous: number; suffix?: string; points?: boolean }) {
  if (previous <= 0) return <span className="text-xs text-[#87928a]">Sin comparación anterior</span>;
  const change = points ? current - previous : (current - previous) / previous * 100;
  const Up = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex items-center gap-1 text-xs font-semibold ${change >= 0 ? "text-[#28734b]" : "text-[#ad5b51]"}`}><Up size={14}/>{change > 0 ? "+" : ""}{change.toFixed(1)}{suffix}</span>;
}
function Empty({ message }: { message: string }) {
  return <div className="py-10 text-center text-sm text-[#849087]"><Clock3 className="mx-auto mb-2 text-[#9bad9e]" size={21}/>{message}</div>;
}
function Metric({ title, value, note, icon, trend }: { title: string; value: string; note: string; icon: React.ReactNode; trend: React.ReactNode }) {
  return <Card className="rounded-2xl p-5"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-[#6e7d72]">{title}</p><span className="grid size-9 place-items-center rounded-xl bg-[#edf4ea] text-[#44724e]">{icon}</span></div><p className="mt-4 text-2xl font-semibold tracking-tight text-[#194331]">{value}</p><p className="mt-1 text-xs text-[#87928a]">{note}</p><div className="mt-3 min-h-4">{trend}</div></Card>;
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string; report?: string }> }) {
  const { supabase, business } = await getCurrentBusiness();
  const admin = createAdminClient() as unknown as LooseRpc;
  const { data: planData, error: planError } = await admin.rpc("business_plan", { p_business: business.id });
  const plan = !planError && planData && typeof planData === "object" ? planData as PlanInfo : null;
  if (!plan) return <div role="alert" className="mx-auto max-w-2xl rounded-2xl border border-[#f0dfc5] bg-white p-6 text-center"><h1 className="text-xl font-semibold text-[#294a37]">No se pudo verificar tu plan</h1><p className="mt-2 text-sm text-[#78867c]">No mostraremos reportes hasta confirmar los permisos de tu negocio. Recarga la página en unos minutos.</p></div>;
  const features = plan.features ?? {};
  const hasStats = features.stats === true;
  const premium = features.advanced_reports === true;
  if (!hasStats) return <div className="mx-auto grid max-w-2xl gap-5 py-10 text-center">
    <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#edf4ea] text-[#44724e]"><FileText/></div>
    <div><p className="section-eyebrow">Reportes del negocio</p><h1 className="mt-2 text-3xl font-semibold">Decide con información clara</h1><p className="mt-2 text-sm leading-6 text-[#78867c]">Consulta reportes de ingresos, citas y servicios con los planes Pro y Premium. Premium añade análisis ampliados y exportación.</p></div>
    <div><ButtonLink href="/app/suscripcion">Ver planes disponibles</ButtonLink></div>
  </div>;

  const params = await searchParams;
  const requested = Number(params.period);
  const days = premium && [7, 30, 90].includes(requested) ? requested : premium ? 90 : 30;
  const requestedReport = params.report ?? "executive";
  const reportKey = REPORTS.some((item) => item.key === requestedReport) && (requestedReport !== "team" || premium) ? requestedReport : "executive";
  const now = new Date();
  const today = keyFor(now, business.timezone);
  const start = addDays(today, -(days - 1));
  const previousStart = addDays(today, -(days * 2 - 1));
  const from = new Date(`${previousStart}T00:00:00.000Z`);
  const { data, error } = await supabase.from("appointments")
    .select("id,service_name,service_price,starts_at,status,customers(name),employees(name)")
    .eq("business_id", business.id)
    .gte("starts_at", new Date(from.getTime() - DAY).toISOString())
    .lte("starts_at", now.toISOString())
    .order("starts_at", { ascending: false }).limit(10000);
  const all = (data ?? []) as Appointment[];
  const current = all.filter((item) => { const key = keyFor(item.starts_at, business.timezone); return key >= start && key <= today; });
  const previous = all.filter((item) => { const key = keyFor(item.starts_at, business.timezone); return key >= previousStart && key < start; });
  const completed = current.filter((item) => item.status === "completed");
  const previousCompleted = previous.filter((item) => item.status === "completed");
  const revenue = completed.reduce((total, item) => total + Number(item.service_price ?? 0), 0);
  const previousRevenue = previousCompleted.reduce((total, item) => total + Number(item.service_price ?? 0), 0);
  const averageTicket = completed.length ? revenue / completed.length : 0;
  const previousAverage = previousCompleted.length ? previousRevenue / previousCompleted.length : 0;
  const cancelled = current.filter((item) => item.status === "cancelled").length;
  const noShows = current.filter((item) => item.status === "no_show").length;
  const completionRate = current.length ? completed.length / current.length * 100 : 0;
  const previousRate = previous.length ? previousCompleted.length / previous.length * 100 : 0;
  const serviceRows = Object.entries(current.reduce<Record<string, number>>((acc, item) => { acc[item.service_name] = (acc[item.service_name] ?? 0) + 1; return acc; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxService = Math.max(1, ...serviceRows.map((item) => item[1]));
  const staffRows = Object.entries(current.reduce<Record<string, number>>((acc, item) => {
    const employee = Array.isArray(item.employees) ? item.employees[0] : item.employees;
    const name = employee?.name ?? "Sin profesional asignado";
    acc[name] = (acc[name] ?? 0) + 1;
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxStaff = Math.max(1, ...staffRows.map((item) => item[1]));
  const daily = Array.from({ length: days }, (_, index) => {
    const key = addDays(start, index);
    const items = completed.filter((item) => keyFor(item.starts_at, business.timezone) === key);
    return { key, label: labelDate(key), revenue: items.reduce((total, item) => total + Number(item.service_price ?? 0), 0), count: items.length };
  });
  const chart = days === 90 ? Array.from({ length: 13 }, (_, index) => {
    const items = daily.slice(index * 7, index * 7 + 7);
    return { key: items[0]?.key ?? start, label: items[0]?.label ?? "", revenue: items.reduce((total, item) => total + item.revenue, 0), count: items.reduce((total, item) => total + item.count, 0) };
  }) : daily;
  const maxRevenue = Math.max(1, ...chart.map((item) => item.revenue));
  const statuses = [
    { label: "Completadas", value: completed.length, color: "#397b55" },
    { label: "Canceladas", value: cancelled, color: "#c58a45" },
    { label: "No asistió", value: noShows, color: "#b65d58" },
    { label: "Pendientes / otras", value: Math.max(0, current.length - completed.length - cancelled - noShows), color: "#9aa89e" },
  ];
  const report = REPORTS.find((item) => item.key === reportKey) ?? REPORTS[0];
  const ReportIcon = report.icon;
  const dateFormat = new Intl.DateTimeFormat("es-DO", { timeZone: business.timezone, dateStyle: "medium" });

  return <div className="grid gap-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="section-eyebrow">Centro de análisis · {business.name}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#173d31]">Reportes</h1><p className="mt-2 text-sm text-[#78867c]">Informes construidos con las citas reales de tu negocio, no con datos de demostración.</p></div>
      <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#edf4ea] px-3 py-1.5 text-xs font-semibold text-[#356448]">{plan.plan_name ?? "Tu plan"}</span>{premium && <Link href={`/api/reports/appointments?period=${days}`} prefetch={false} className="inline-flex items-center gap-2 rounded-full border border-[#d8e3d9] bg-white px-4 py-2 text-xs font-semibold text-[#286846] hover:bg-[#f3f7f1]"><Download size={14}/>Exportar CSV</Link>}</div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {REPORTS.filter((item) => !("premium" in item) || premium).map((item) => {
        const Icon = item.icon;
        return <Link key={item.key} href={`/app/reportes?report=${item.key}&period=${days}`} aria-current={reportKey === item.key ? "page" : undefined} className={`rounded-2xl border p-4 transition hover:-translate-y-0.5 ${reportKey === item.key ? "border-[#8eb69a] bg-[#edf5ec] shadow-sm" : "border-[#e4ebe2] bg-white hover:border-[#b9cfbd]"}`}><span className="grid size-9 place-items-center rounded-xl bg-white text-[#397451]"><Icon size={18}/></span><p className="mt-3 text-sm font-semibold text-[#294a37]">{item.title}</p><p className="mt-1 text-xs leading-5 text-[#78867c]">{item.description}</p></Link>;
      })}
    </div>

    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4ebe2] bg-white px-4 py-3">
      <div><p className="text-sm font-semibold text-[#294a37]">Período del reporte</p><p className="mt-0.5 text-xs text-[#849087]">Comparación con el período inmediatamente anterior</p></div>
      <div className="flex flex-wrap gap-2">{(premium ? [7, 30, 90] : [30]).map((value) => <Link key={value} href={`/app/reportes?report=${reportKey}&period=${value}`} aria-current={days === value ? "true" : undefined} className={`rounded-full px-3 py-2 text-xs font-semibold transition ${days === value ? "bg-[#155b46] text-white" : "border border-[#dce7dc] bg-white text-[#587363] hover:bg-[#f1f6ef]"}`}>{value} días</Link>)}</div>
    </div>

    <Card className="overflow-hidden rounded-2xl">
      <div className="border-b border-[#edf1ec] bg-gradient-to-r from-[#f1f7ef] to-white px-5 py-5 sm:px-6"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-white text-[#397451]"><ReportIcon size={20}/></span><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#66816e]">Reporte · {days} días</p><h2 className="mt-1 text-xl font-semibold text-[#1d4636]">{report.title}</h2></div></div><p className="mt-3 text-sm leading-6 text-[#64766a]">Período del {dateFormat.format(new Date(`${start}T12:00:00Z`))} al {dateFormat.format(now)}. Los importes corresponden a citas completadas.</p></div>
      {error ? <div role="alert" className="m-5 rounded-xl border border-[#f0dfc5] bg-[#fff9ef] px-4 py-3 text-sm text-[#805c2f]">No se pudieron cargar los datos del reporte. No mostraremos cifras parciales como si fueran totales; inténtalo de nuevo.</div> : <div className="grid gap-5 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric title="Ingresos completados" value={formatDop(revenue)} note="Suma de citas completadas" icon={<CircleDollarSign size={18}/>} trend={<Trend current={revenue} previous={previousRevenue}/>}/>
          <Metric title="Citas recibidas" value={count(current.length)} note={`${count(previous.length)} en período anterior`} icon={<CalendarDays size={18}/>} trend={<Trend current={current.length} previous={previous.length}/>}/>
          <Metric title="Tasa de finalización" value={`${completionRate.toFixed(1)}%`} note={`${count(completed.length)} citas completadas`} icon={<CheckCircle2 size={18}/>} trend={<Trend current={completionRate} previous={previousRate} suffix=" puntos vs. período anterior" points/>}/>
          <Metric title="Ticket promedio" value={formatDop(averageTicket)} note="Por cita completada" icon={<CircleDollarSign size={18}/>} trend={<Trend current={averageTicket} previous={previousAverage}/>}/>
        </div>

        {(reportKey === "executive" || reportKey === "revenue") && <Card className="rounded-2xl p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-[#1d4636]">Evolución de ingresos</h3><p className="mt-1 text-xs text-[#849087]">Solo se suman citas marcadas como completadas.</p></div><span className="rounded-full bg-[#f1f6ef] px-3 py-1 text-xs font-medium text-[#547260]">{formatDop(revenue)} total</span></div>{completed.length ? <div className="mt-7 flex h-56 items-end gap-1.5 sm:gap-2.5" role="img" aria-label={`Gráfico de ingresos de los últimos ${days} días`}>{chart.map((bucket, index) => <div key={bucket.key} className="group flex h-full min-w-0 flex-1 flex-col justify-end" title={`${bucket.label}: ${formatDop(bucket.revenue)} · ${bucket.count} citas`}><div className="mb-1 h-4 overflow-hidden text-center text-[9px] text-[#698071]">{bucket.revenue > 0 && (days <= 30 || index % 2 === 0) ? formatDop(bucket.revenue) : ""}</div><div className="w-full rounded-t-md bg-[#8dbb83] transition-colors group-hover:bg-[#286846]" style={{ height: `${Math.max(bucket.revenue > 0 ? 4 : 0, bucket.revenue / maxRevenue * 72)}%` }}/><span className="mt-2 truncate text-center text-[9px] text-[#849087]">{days <= 30 || index % 2 === 0 ? bucket.label : ""}</span></div>)}</div> : <Empty message="Todavía no hay ingresos completados en este período."/>}</Card>}

        {(reportKey === "executive" || reportKey === "services") && <Card className="rounded-2xl p-5 sm:p-6"><h3 className="font-semibold text-[#1d4636]">Servicios más solicitados</h3><p className="mt-1 text-xs text-[#849087]">Clasificados por cantidad de citas recibidas.</p>{serviceRows.length ? <div className="mt-5 grid gap-4">{serviceRows.map(([name, value]) => <div key={name}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate font-medium">{name}</span><span className="text-[#78867c]">{count(value)}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ec]"><div className="h-full rounded-full bg-[#5b9671]" style={{ width: `${value / maxService * 100}%` }}/></div></div>)}</div> : <Empty message="Aún no hay reservas para comparar servicios."/>}</Card>}

        {(reportKey === "executive" || reportKey === "team") && <div className="grid gap-4 lg:grid-cols-2"><Card className="rounded-2xl p-5 sm:p-6"><h3 className="font-semibold text-[#1d4636]">Actividad por profesional</h3><p className="mt-1 text-xs text-[#849087]">Cantidad de citas asociadas a cada miembro del equipo.</p>{staffRows.length ? <div className="mt-5 grid gap-4">{staffRows.map(([name, value]) => <div key={name}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate font-medium">{name}</span><span className="text-[#78867c]">{count(value)}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ec]"><div className="h-full rounded-full bg-[#5b9671]" style={{ width: `${value / maxStaff * 100}%` }}/></div></div>)}</div> : <Empty message="No hay citas asignadas a profesionales en este período."/>}</Card><Card className="rounded-2xl p-5 sm:p-6"><h3 className="font-semibold text-[#1d4636]">Estado de las citas</h3><p className="mt-1 text-xs text-[#849087]">Distribución de la actividad del período.</p>{current.length ? <div className="mt-5 grid gap-4">{statuses.map((item) => <div key={item.label}><div className="mb-1 flex justify-between text-sm"><span>{item.label}</span><strong>{count(item.value)} <span className="font-normal text-[#87928a]">({Math.round(item.value / current.length * 100)}%)</span></strong></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ec]"><div className="h-full rounded-full" style={{ width: `${item.value / current.length * 100}%`, backgroundColor: item.color }}/></div></div>)}</div> : <Empty message="Todavía no hay citas registradas en este período."/>}</Card></div>}

        {reportKey === "revenue" && <div className="rounded-2xl border border-[#e4ebe2] bg-[#f8faf6] p-5"><p className="text-sm font-semibold text-[#294a37]">Lectura del período</p><p className="mt-2 text-sm leading-6 text-[#687a70]">Los ingresos se calculan sumando el precio registrado de cada cita completada. El cambio frente al período anterior es <strong className="text-[#294a37]"><Trend current={revenue} previous={previousRevenue}/></strong>. El ticket promedio actual es {formatDop(averageTicket)}.</p></div>}

        {reportKey === "team" && <Card className="overflow-hidden rounded-2xl"><div className="border-b border-[#edf1ec] px-5 py-4"><h3 className="font-semibold text-[#1d4636]">Ausencias y cancelaciones</h3><p className="mt-1 text-xs text-[#849087]">Indicadores para gestionar la disponibilidad del equipo.</p></div><div className="grid gap-4 p-5 sm:grid-cols-3"><Metric title="Canceladas" value={count(cancelled)} note="Citas canceladas" icon={<XCircle size={18}/>} trend={<span className="text-xs text-[#87928a]">Seguimiento</span>}/><Metric title="No asistió" value={count(noShows)} note="Ausencias registradas" icon={<Users size={18}/>} trend={<span className="text-xs text-[#87928a]">Seguimiento</span>}/><Metric title="Completadas" value={count(completed.length)} note="Citas realizadas" icon={<CheckCircle2 size={18}/>} trend={<span className="text-xs text-[#87928a]">Resultado</span>}/></div></Card>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf1ec] pt-4 text-xs text-[#849087]"><span>Datos actualizados al {dateFormat.format(now)} · Zona horaria del negocio</span><Link href="/app/estadisticas" className="font-semibold text-[#286846] hover:underline">Ver panel de estadísticas</Link></div>
      </div>}
    </Card>
    {!premium && <div className="rounded-2xl border border-[#e7eee5] bg-white px-5 py-4 text-sm text-[#687a70]"><p className="font-semibold text-[#294a37]">Desbloquea los reportes avanzados con Premium</p><p className="mt-1">Premium añade análisis de equipo, períodos de 7, 30 y 90 días y exportación CSV.</p><Link className="mt-2 inline-flex font-semibold text-[#286846] underline" href="/app/suscripcion">Conoce Premium</Link></div>}
  </div>;
}
