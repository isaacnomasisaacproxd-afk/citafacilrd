import Link from "next/link";
import { fromZonedTime } from "date-fns-tz";
import { ArrowRight, CalendarDays, CircleDollarSign, Clock3, Users } from "lucide-react";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { ShareLink } from "@/components/share-link";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { formatBusinessTime, formatDop, isValidTimezone } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { supabase, business } = await getCurrentBusiness();
  const timezone = isValidTimezone(business.timezone) ? business.timezone : "America/Santo_Domingo";
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "01";
  const localDate = `${part("year")}-${part("month")}-${part("day")}`;
  const nextLocalDate = new Date(`${localDate}T12:00:00.000Z`);
  nextLocalDate.setUTCDate(nextLocalDate.getUTCDate() + 1);
  const nextDate = nextLocalDate.toISOString().slice(0, 10);
  const start = fromZonedTime(`${localDate}T00:00:00`, timezone);
  const end = fromZonedTime(`${nextDate}T00:00:00`, timezone);

  const [appointments, appointmentCount, sales, services, employees] = await Promise.all([
    supabase.from("appointments")
      .select("id,service_name,service_price,starts_at,status,customers(name),employees(name)")
      .eq("business_id", business.id)
      .gte("starts_at", now.toISOString())
      .lt("starts_at", end.toISOString())
      .order("starts_at")
      .limit(8),
    supabase.from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .gte("starts_at", start.toISOString())
      .lt("starts_at", end.toISOString()),
    (async () => {
      let total = 0;
      let offset = 0;
      const pageSize = 500;
      while (true) {
        const { data, error } = await supabase.from("appointments")
          .select("id,service_price")
          .eq("business_id", business.id)
          .eq("status", "completed")
          .gte("starts_at", start.toISOString())
          .lt("starts_at", end.toISOString())
          .order("starts_at")
          .order("id")
          .range(offset, offset + pageSize - 1);
        if (error) return null;
        for (const item of data ?? []) total += Number(item.service_price ?? 0);
        if (!data || data.length < pageSize) break;
        offset += pageSize;
      }
      return total;
    })(),
    supabase.from("services").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("active", true),
    supabase.from("employees").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("active", true),
  ]);
  const todayAppointments = appointments.data ?? [];

  return <div className="grid gap-7">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow">Panel de negocio</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#0F3D47]">Buenos días</h1><p className="mt-1 text-sm text-[#3D6770]">Aquí tienes el resumen de {business.name} para hoy.</p></div>{business.status === "active" && <ButtonLink href={`/${business.slug}`} target="_blank" variant="secondary" className="rounded-full">Ver página pública <ArrowRight size={15}/></ButtonLink>}</div>
    {business.status !== "active" && <div className="rounded-2xl border border-[#f0e2b8] bg-[#fff9e9] px-5 py-4 text-sm text-[#806b32]"><p className="font-semibold">Tu negocio está {business.status === "pending" ? "pendiente de aprobación" : "suspendido"}.</p><p className="mt-1">Podrás compartir tu página cuando el equipo de CitaFácilRD active el negocio.</p></div>}
    {business.status === "active" && <Card className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5"><p className="text-sm font-semibold">Comparte tu página y recibe más reservas</p><ShareLink path={`/${business.slug}`} name={business.name} /></Card>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard title="Citas de hoy" value={String(appointmentCount.count ?? 0)} detail="Agenda del día" icon={<CalendarDays size={18}/>} />
      <SummaryCard title="Servicios activos" value={String(services.count ?? 0)} detail="Disponibles para reservar" icon={<Clock3 size={18}/>} />
      <SummaryCard title="Equipo activo" value={String(employees.count ?? 0)} detail="Profesionales en agenda" icon={<Users size={18}/>} />
      <SummaryCard title="Ventas completadas" value={sales === null ? "—" : formatDop(sales)} detail={sales === null ? "No se pudieron cargar los importes" : "Citas marcadas como completadas"} icon={<CircleDollarSign size={18}/>} />
    </div>
    <Card className="overflow-hidden rounded-2xl"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5F8FA] px-5 py-4"><div><h2 className="font-semibold text-[#0F3D47]">Próximas citas de hoy</h2><p className="mt-1 text-xs text-[#3D6770]">Las citas se muestran en la zona horaria de tu negocio.</p></div><Link href="/app/agenda" className="text-sm font-semibold text-[#0F3D47]">Abrir agenda</Link></div>{todayAppointments.length ? <div className="divide-y divide-[#F5F8FA]">{todayAppointments.map((appointment) => {
      const customer = Array.isArray(appointment.customers) ? appointment.customers[0] : appointment.customers;
      const employee = Array.isArray(appointment.employees) ? appointment.employees[0] : appointment.employees;
      return <div key={appointment.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[100px_1fr_auto] sm:items-center"><p className="text-sm font-semibold text-[#0F3D47]">{new Intl.DateTimeFormat("es-DO", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(appointment.starts_at))}</p><div><p className="font-semibold text-[#0F3D47]">{customer?.name ?? "Cliente"} · {appointment.service_name}</p><p className="mt-1 text-xs text-[#3D6770]">{employee?.name ?? "Profesional"} · {formatDop(Number(appointment.service_price))}</p></div><AppointmentStatusBadge status={appointment.status}/></div>;
    })}</div> : <div className="px-5 py-12 text-center"><CalendarDays className="mx-auto text-[#4D737C]" size={25}/><p className="mt-3 font-medium text-[#0F3D47]">No hay citas próximas para hoy</p><p className="mt-1 text-sm text-[#3D6770]">Comparte tu enlace para que tus clientes reserven en línea.</p><Link href={`/${business.slug}`} className="mt-4 inline-flex text-sm font-semibold text-[#0F3D47]">Ver mi página pública</Link></div>}
    </Card>
    {todayAppointments.length > 0 && <p className="text-xs text-[#4D737C]">Última actualización · {formatBusinessTime(new Date().toISOString(), timezone)}</p>}
  </div>;
}

function SummaryCard({ title, value, detail, icon }: { title: string; value: string; detail: string; icon: React.ReactNode }) {
  return <Card className="rounded-2xl p-5"><div className="flex items-start justify-between"><p className="text-sm font-medium text-[#3D6770]">{title}</p><span className="grid size-9 place-items-center rounded-xl bg-[#F5F8FA] text-[#0F3D47]">{icon}</span></div><p className="mt-4 text-2xl font-semibold tracking-tight text-[#0F3D47]">{value}</p><p className="mt-1 text-xs text-[#4D737C]">{detail}</p></Card>;
}
