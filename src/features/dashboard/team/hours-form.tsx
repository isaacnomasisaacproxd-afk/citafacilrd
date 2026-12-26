"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createTimeOffAction, replaceEmployeeHoursAction } from "@/lib/actions/working-hours";

const week = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
type Segment = { weekday: number; start_time: string; end_time: string };

export function EmployeeHoursForm({ businessId, employeeId, employeeName, segments }: { businessId: string; employeeId: string; employeeName: string; segments: Segment[] }) {
  const [state, action, pending] = useActionState(replaceEmployeeHoursAction.bind(null, businessId, employeeId), { status: "idle" as const, message: "" });
  const byDay = new Map(segments.map((segment) => [segment.weekday, segment]));
  return <form action={action} className="grid gap-3 rounded-2xl border border-[#D5E3E6] bg-white p-5">
    <div><h2 className="font-semibold text-[#0F3D47]">{employeeName}</h2><p className="mt-1 text-xs text-[#4D737C]">Marca los días laborables y define sus horas.</p></div>
    <div className="grid gap-2">{week.map((day, weekday) => {
      const segment = byDay.get(weekday);
      return <div key={weekday} className="grid grid-cols-[1fr_1fr_1fr] items-center gap-2 rounded-xl bg-[#F5F8FA] p-2 sm:grid-cols-[120px_1fr_1fr]"><label className="flex items-center gap-2 text-xs font-medium text-[#3D6770]"><input type="checkbox" name="weekday" value={weekday} defaultChecked={Boolean(segment)} className="accent-[#0F3D47]"/>{day}</label><input aria-label={`${day}, apertura`} name={`start-${weekday}`} type="time" defaultValue={segment?.start_time?.slice(0,5) ?? "09:00"} className="min-h-9 min-w-0 rounded-lg border border-[#D5E3E6] bg-white px-2 text-xs"/><input aria-label={`${day}, cierre`} name={`end-${weekday}`} type="time" defaultValue={segment?.end_time?.slice(0,5) ?? "17:00"} className="min-h-9 min-w-0 rounded-lg border border-[#D5E3E6] bg-white px-2 text-xs"/></div>;
    })}</div>
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-[#a64237]" : "text-[#0F3D47]"}`}>{state.message}</p>}
    <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar horario"}</Button>
  </form>;
}

export function TimeOffForm({ businessId, timezone, employees }: { businessId: string; timezone: string; employees: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createTimeOffAction.bind(null, businessId), { status: "idle" as const, message: "" });
  return <form action={action} className="grid gap-4 rounded-2xl border border-[#D5E3E6] bg-white p-5 md:grid-cols-2">
    <div className="md:col-span-2"><h2 className="font-semibold text-[#0F3D47]">Bloquear un horario</h2><p className="mt-1 text-sm text-[#3D6770]">Agrega una ausencia para todo el negocio o para una persona.</p></div>
    <input type="hidden" name="timezone" value={timezone}/>
    <label className="grid gap-1.5 text-sm font-semibold text-[#0F3D47]">Profesional<select name="employeeId" className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm font-normal"><option value="">Todo el negocio</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#0F3D47]">Motivo <input name="reason" maxLength={240} placeholder="Ej. Día feriado" className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm font-normal"/></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#0F3D47]">Desde <input name="start" type="datetime-local" required className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm font-normal"/></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#0F3D47]">Hasta <input name="end" type="datetime-local" required className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm font-normal"/></label>
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm md:col-span-2 ${state.status === "error" ? "text-[#a64237]" : "text-[#0F3D47]"}`}>{state.message}</p>}
    <div className="md:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Agregar ausencia"}</Button></div>
  </form>;
}
