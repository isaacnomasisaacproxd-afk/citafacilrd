"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cancelCustomerAppointmentAction, rescheduleCustomerAppointmentAction } from "@/lib/actions/customer-appointment";
import { getPublicAvailableSlotsAction } from "@/lib/actions/public-booking";

export function CustomerCancelControl({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return <div className="grid gap-3"><Button type="button" variant="secondary" disabled={pending} onClick={() => {
    if (!window.confirm("¿Deseas cancelar esta cita?")) return;
    startTransition(async () => { const result = await cancelCustomerAppointmentAction(token); setMessage(result.message); if (result.ok) window.location.reload(); });
  }}>{pending ? "Cancelando…" : "Cancelar cita"}</Button>{message && <p role="status" className="text-sm text-[#3D6770]">{message}</p>}</div>;
}

export function CustomerRescheduleControl({ token, businessSlug, serviceId, employeeId, timezone }: { token: string; businessSlug: string; serviceId: string; employeeId: string; timezone: string }) {
  const [date, setDate] = useState(() => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const get = (key: string) => parts.find((part) => part.type === key)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  });
  const [slots, setSlots] = useState<string[]>([]); const [selected, setSelected] = useState(""); const [message, setMessage] = useState(""); const [loading, startLoading] = useTransition(); const [saving, startSaving] = useTransition();
  useEffect(() => {
    let active = true;
    startLoading(async () => { const result = await getPublicAvailableSlotsAction({ businessSlug, serviceId, employeeId, date }); if (active) { setSlots(result.slots); setSelected(""); setMessage(result.message); } });
    return () => { active = false; };
  }, [businessSlug, date, employeeId, serviceId]);
  return <div className="grid gap-3 border-t border-[#D5E3E6] pt-5"><h2 className="font-semibold text-[#0F3D47]">¿Necesitas otro horario?</h2><input aria-label="Nueva fecha de la cita" type="date" min={date} value={date} onChange={(event) => setDate(event.target.value)} className="min-h-11 rounded-xl border border-[#D5E3E6] px-3 text-sm"/>
    {loading ? <p className="text-sm text-[#3D6770]">Buscando horarios…</p> : slots.length ? <div className="grid grid-cols-3 gap-2">{slots.map((slot) => <button key={slot} type="button" aria-pressed={selected === slot} onClick={() => setSelected(slot)} className={`min-h-10 rounded-xl border text-sm ${selected === slot ? "border-[#0F3D47] bg-[#0F3D47] text-white" : "border-[#D5E3E6] bg-white text-[#0F3D47]"}`}>{new Intl.DateTimeFormat("es-DO", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(slot))}</button>)}</div> : <p className="text-sm text-[#3D6770]">{message}</p>}
    <Button type="button" disabled={!selected || saving} onClick={() => startSaving(async () => { const result = await rescheduleCustomerAppointmentAction({ token, newStart: selected, newEmployeeId: employeeId }); setMessage(result.message); if (result.ok) window.location.reload(); })}>{saving ? "Actualizando…" : "Cambiar horario"}</Button>{message && <p role="status" className="text-xs text-[#3D6770]">{message}</p>}
  </div>;
}
