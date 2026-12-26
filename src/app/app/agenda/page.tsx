import { CalendarDays, CircleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";
import { StatusControl } from "@/features/dashboard/appointments/status-control";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { formatBusinessTime, formatDop } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const { supabase, business } = await getCurrentBusiness();
  const now = new Date();
  const from = new Date(now.getTime() - 30 * 86400000).toISOString();
  const to = new Date(now.getTime() + 60 * 86400000).toISOString();
  const { data: appointments, error, count } = await supabase.from("appointments").select("id,service_name,service_price,starts_at,ends_at,status,customers(name,phone),employees(name)", { count: "exact" }).eq("business_id", business.id).gte("starts_at", from).lt("starts_at", to).order("starts_at").limit(200);

  return <div className="grid gap-6"><div><p className="section-eyebrow">Operaciones</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Agenda</h1><p className="mt-2 text-sm text-[#3D6770]">Citas próximas y recientes de {business.name}, en hora local.</p></div>
    <Card className="overflow-hidden rounded-2xl"><div className="flex items-center justify-between border-b border-[#F5F8FA] px-5 py-4"><div><h2 className="font-semibold">Listado de citas</h2><p className="mt-1 text-xs text-[#3D6770]">Últimos 30 días y próximos 60 días{count !== null ? ` · ${count} en total` : ""}</p></div><CalendarDays size={20} className="text-[#3D6770]" /></div>
      {error ? <div role="alert" className="grid justify-items-center gap-2 px-5 py-14 text-center"><CircleAlert className="text-[#a1473c]" size={26}/><p className="font-medium">No pudimos cargar las citas.</p><p className="text-sm text-[#3D6770]">Comprueba tu conexión e inténtalo de nuevo. No mostraremos una lista vacía como si no hubiera reservas.</p></div>
      : appointments?.length ? <><div className="divide-y divide-[#F5F8FA]">{appointments.map((appointment) => {
        const customer = Array.isArray(appointment.customers) ? appointment.customers[0] : appointment.customers;
        const employee = Array.isArray(appointment.employees) ? appointment.employees[0] : appointment.employees;
        return <article key={appointment.id} className="grid gap-4 px-5 py-4 xl:grid-cols-[190px_1fr_170px] xl:items-center"><div><p className="font-semibold text-[#0F3D47]">{formatBusinessTime(appointment.starts_at,business.timezone)}</p><p className="mt-1 text-xs text-[#4D737C]">hasta {new Intl.DateTimeFormat("es-DO",{timeZone:business.timezone,hour:"numeric",minute:"2-digit"}).format(new Date(appointment.ends_at))}</p></div><div><p className="font-semibold text-[#0F3D47]">{customer?.name ?? "Cliente"} <span className="font-normal text-[#3D6770]">· {appointment.service_name}</span></p><p className="mt-1 text-sm text-[#3D6770]">{employee?.name ?? "Profesional"}{customer?.phone ? ` · ${customer.phone}` : ""} · {formatDop(Number(appointment.service_price))}</p></div><div className="grid gap-2"><AppointmentStatusBadge status={appointment.status}/><StatusControl businessId={business.id} appointmentId={appointment.id} status={appointment.status}/></div></article>;
      })}</div>{(count ?? 0) > 200 && <p className="border-t border-[#F5F8FA] px-5 py-3 text-xs text-[#3D6770]">Se muestran las primeras 200 citas de {count}. Ajusta el período o consulta las citas más recientes para localizar otras reservas.</p>}</>
      : <div className="px-5 py-14 text-center"><CalendarDays className="mx-auto text-[#4D737C]" size={26}/><p className="mt-3 font-medium">No hay citas en este período.</p><p className="mt-1 text-sm text-[#3D6770]">Las reservas nuevas aparecerán aquí.</p></div>}</Card>
  </div>;
}
