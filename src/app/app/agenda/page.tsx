import { CalendarDays, ChevronLeft, ChevronRight, CircleAlert } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";
import { ReminderButton } from "@/features/dashboard/appointments/reminder-button";
import { StatusControl } from "@/features/dashboard/appointments/status-control";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { formatBusinessTime, formatDop } from "@/lib/format";

export const dynamic = "force-dynamic";

const SELECT = "id,service_name,service_price,starts_at,ends_at,status,customers(name,phone),employees(name)";
const shift = (day: string, amount: number) => new Date(Date.parse(`${day}T12:00:00Z`) + amount * 86400000).toISOString().slice(0, 10);

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { supabase, business } = await getCurrentBusiness();
  const { dia } = await searchParams;
  const now = new Date();
  // Fechas en la zona del negocio, no en la del servidor.
  const dayOf = (value: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: business.timezone }).format(value);
  const today = dayOf(now);
  const day = /^20\d{2}-\d{2}-\d{2}$/.test(dia ?? "") && !Number.isNaN(Date.parse(`${dia}T12:00:00Z`)) ? shift(dia!, 0) : today;
  const tomorrow = shift(today, 1);
  // Se pide un margen de un día a cada lado y luego se filtra por la fecha local.
  const load = (date: string) => supabase.from("appointments").select(SELECT).eq("business_id", business.id).gte("starts_at", `${shift(date, -1)}T00:00:00Z`).lt("starts_at", `${shift(date, 2)}T00:00:00Z`).order("starts_at").limit(500);
  const [selected, next] = await Promise.all([load(day), load(tomorrow)]);
  const error = selected.error;
  const appointments = (selected.data ?? []).filter((a) => dayOf(new Date(a.starts_at)) === day);
  const active = appointments.filter((a) => a.status !== "cancelled" && a.status !== "no_show");
  const expected = active.reduce((sum, a) => sum + Number(a.service_price), 0);
  const title = new Intl.DateTimeFormat("es-DO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T12:00:00Z`));
  const reminder = (appointment: NonNullable<typeof appointments>[number]) => {
    const customer = Array.isArray(appointment.customers) ? appointment.customers[0] : appointment.customers;
    if (!customer?.phone || appointment.status !== "confirmed" || new Date(appointment.starts_at) <= now) return null;
    return <ReminderButton appointmentId={appointment.id} startsAt={appointment.starts_at} phone={customer.phone} message={`Hola ${customer.name}, te recordamos tu cita en ${business.name}: ${appointment.service_name}, ${formatBusinessTime(appointment.starts_at, business.timezone)}. Si no puedes asistir, avísanos por aquí.`} />;
  };
  const forTomorrow = (next.data ?? []).filter((a) => a.status === "confirmed" && dayOf(new Date(a.starts_at)) === tomorrow);

  return <div className="grid gap-6"><div><p className="section-eyebrow">Operaciones</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Agenda</h1><p className="mt-2 text-sm text-[#3D6770]">Las citas de {business.name}, día por día y en hora local.</p></div>
    {forTomorrow.length > 0 && <Card className="rounded-2xl p-5"><h2 className="text-2xl">Recordatorios para mañana</h2><ul className="mt-2 divide-y divide-[#D5E3E6]">{forTomorrow.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span><b>{(Array.isArray(a.customers) ? a.customers[0] : a.customers)?.name ?? "Cliente"}</b>, {a.service_name}, {formatBusinessTime(a.starts_at, business.timezone)}</span>{reminder(a)}</li>)}</ul></Card>}
    <nav aria-label="Elegir día" className="flex flex-wrap items-center gap-2">
      <Link href={`/app/agenda?dia=${shift(day, -1)}`} aria-label="Día anterior" className="grid size-11 place-items-center rounded-xl border border-[#D5E3E6] bg-white"><ChevronLeft size={18} /></Link>
      <Link href="/app/agenda" aria-current={day === today ? "date" : undefined} className={`grid h-11 place-items-center rounded-xl border px-4 text-sm font-semibold ${day === today ? "border-[#0F3D47] bg-[#0F3D47] text-white" : "border-[#D5E3E6] bg-white"}`}>Hoy</Link>
      <Link href={`/app/agenda?dia=${shift(day, 1)}`} aria-label="Día siguiente" className="grid size-11 place-items-center rounded-xl border border-[#D5E3E6] bg-white"><ChevronRight size={18} /></Link>
      <form action="/app/agenda" method="get" className="flex gap-2"><input key={day} type="date" name="dia" defaultValue={day} required aria-label="Fecha" className="h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-base" /><button type="submit" className="h-11 rounded-xl bg-[#F59E7B] px-4 text-sm font-semibold text-[#0F3D47]">Ver</button></form>
    </nav>
    <Card className="overflow-hidden rounded-2xl"><div className="flex items-center justify-between border-b border-[#F5F8FA] px-5 py-4"><div><h2 className="text-2xl first-letter:uppercase">{title}</h2>{!error && <p className="mt-1 text-xs text-[#3D6770]">{active.length} {active.length === 1 ? "cita activa" : "citas activas"} · {formatDop(expected)} en servicios</p>}</div><CalendarDays size={20} className="text-[#3D6770]" /></div>
      {error ? <div role="alert" className="grid justify-items-center gap-2 px-5 py-14 text-center"><CircleAlert className="text-[#a1473c]" size={26}/><p className="font-medium">No pudimos cargar las citas.</p><p className="text-sm text-[#3D6770]">Comprueba tu conexión e inténtalo de nuevo. No mostraremos una lista vacía como si no hubiera reservas.</p></div>
      : appointments.length ? <><div className="divide-y divide-[#F5F8FA]">{appointments.map((appointment) => {
        const customer = Array.isArray(appointment.customers) ? appointment.customers[0] : appointment.customers;
        const employee = Array.isArray(appointment.employees) ? appointment.employees[0] : appointment.employees;
        return <article key={appointment.id} className="grid gap-4 px-5 py-4 xl:grid-cols-[190px_1fr_170px] xl:items-center"><div><p className="font-semibold text-[#0F3D47]">{formatBusinessTime(appointment.starts_at,business.timezone)}</p><p className="mt-1 text-xs text-[#4D737C]">hasta {new Intl.DateTimeFormat("es-DO",{timeZone:business.timezone,hour:"numeric",minute:"2-digit"}).format(new Date(appointment.ends_at))}</p></div><div><p className="font-semibold text-[#0F3D47]">{customer?.name ?? "Cliente"} <span className="font-normal text-[#3D6770]">· {appointment.service_name}</span></p><p className="mt-1 text-sm text-[#3D6770]">{employee?.name ?? "Profesional"}{customer?.phone ? ` · ${customer.phone}` : ""} · {formatDop(Number(appointment.service_price))}</p></div><div className="grid gap-2"><AppointmentStatusBadge status={appointment.status}/><StatusControl businessId={business.id} appointmentId={appointment.id} status={appointment.status}/>{reminder(appointment)}</div></article>;
      })}</div></>
      : <div className="px-5 py-14 text-center"><CalendarDays className="mx-auto text-[#4D737C]" size={26}/><p className="mt-3 font-medium">No hay citas este día.</p><p className="mt-1 text-sm text-[#3D6770]">Las reservas nuevas aparecerán aquí.</p></div>}</Card>
  </div>;
}
