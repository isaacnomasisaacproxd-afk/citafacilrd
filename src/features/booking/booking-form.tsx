"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Check, Clock3, LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDop } from "@/lib/format";
import { getPublicAvailableSlotsAction } from "@/lib/actions/public-booking";

type Service = { id: string; name: string; description: string | null; duration_minutes: number; price: number };
type Employee = { id: string; name: string };

function currentDateFor(timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function BookingForm({ businessSlug, timezone, services, employees }: { businessSlug: string; timezone: string; services: Service[]; employees: Employee[] }) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [date, setDate] = useState(() => currentDateFor(timezone));
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [availabilityMessage, setAvailabilityMessage] = useState("Elige el día para ver los horarios.");
  const [pendingSlots, startTransition] = useTransition();
  const [pendingBooking, setPendingBooking] = useState(false);
  const [message, setMessage] = useState("");
  const service = services.find((item) => item.id === serviceId);

  useEffect(() => {
    if (!serviceId || !employeeId || !date) return;
    let live = true;
    startTransition(async () => {
      const result = await getPublicAvailableSlotsAction({ businessSlug, serviceId, employeeId, date });
      if (live) { setSlots(result.slots); setAvailabilityMessage(result.message); }
    });
    return () => { live = false; };
  }, [businessSlug, date, employeeId, serviceId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSlot) { setMessage("Selecciona un horario antes de continuar."); return; }
    setPendingBooking(true); setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/booking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      businessSlug, serviceId, employeeId, startsAt: selectedSlot, idempotencyKey,
      customerName: form.get("customerName"), customerPhone: form.get("customerPhone"), customerEmail: form.get("customerEmail"),
    }) });
    const result = await response.json().catch(() => ({})) as { token?: string; message?: string };
    setPendingBooking(false);
    if (!response.ok || !result.token) { setMessage(result.message ?? "No se pudo completar la reserva."); return; }
    router.push(`/reserva/${result.token}`);
  }

  return <form onSubmit={submit} className="grid gap-6">
    <div className="grid gap-3">
      <label className="grid gap-2 text-sm font-semibold text-[#0F3D47]">Servicio
        <select value={serviceId} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setServiceId(event.target.value); }} required className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70">{services.map((item) => <option key={item.id} value={item.id}>{item.name} · {formatDop(item.price)}</option>)}</select>
      </label>
      {service && <div className="flex items-center gap-3 rounded-xl bg-[#F5F8FA] p-3 text-sm text-[#3D6770]"><Clock3 size={16} /><span>{service.duration_minutes} minutos</span>{service.description && <span className="hidden sm:inline">· {service.description}</span>}</div>}
      <label className="grid gap-2 text-sm font-semibold text-[#0F3D47]">Profesional
        <select value={employeeId} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setEmployeeId(event.target.value); }} required className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70">{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </label>
    </div>

    <section className="grid gap-3" aria-labelledby="date-title">
      <div className="flex items-center justify-between"><div><h3 id="date-title" className="font-semibold text-[#0F3D47]">Fecha y hora</h3><p className="text-xs text-[#3D6770]">Hora local del negocio</p></div><CalendarDays size={19} className="text-[#3D6770]" /></div>
      <input aria-label="Fecha de la cita" type="date" min={currentDateFor(timezone)} value={date} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setDate(event.target.value); }} className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm text-[#0F3D47] outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" />
      {pendingSlots ? <p className="flex items-center gap-2 py-4 text-sm text-[#3D6770]"><LoaderCircle size={16} className="animate-spin" />Consultando disponibilidad…</p> : slots.length ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map((slot) => <button key={slot} type="button" aria-pressed={selectedSlot === slot} onClick={() => { setIdempotencyKey(crypto.randomUUID()); setSelectedSlot(slot); }} className={`min-h-11 rounded-xl border px-2 text-sm font-medium transition ${selectedSlot === slot ? "border-[#0F3D47] bg-[#0F3D47] text-white" : "border-[#D5E3E6] bg-white text-[#0F3D47] hover:border-[#7F9EA5] hover:bg-[#F5F8FA]"}`}>{new Intl.DateTimeFormat("es-DO", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(slot))}</button>)}</div> : <p className="rounded-xl bg-[#F5F8FA] px-4 py-3 text-sm text-[#3D6770]">{availabilityMessage}</p>}
      <p className="sr-only" aria-live="polite">{availabilityMessage}</p>
    </section>

    <section className="grid gap-3 border-t border-[#D5E3E6] pt-5">
      <div className="flex items-center gap-2"><Sparkles size={17} className="text-[#3D6770]" /><h3 className="font-semibold text-[#0F3D47]">Tus datos</h3></div>
      <label className="grid gap-1.5 text-sm font-medium text-[#0F3D47]">Nombre completo<input name="customerName" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="name" minLength={2} maxLength={120} required className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" placeholder="Tu nombre" /></label>
      <label className="grid gap-1.5 text-sm font-medium text-[#0F3D47]">Teléfono<input name="customerPhone" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="tel" type="tel" minLength={7} maxLength={40} required className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" placeholder="809 555 0123" /></label>
      <label className="grid gap-1.5 text-sm font-medium text-[#0F3D47]">Correo electrónico <span className="font-normal text-[#7F9EA5]">(opcional)</span><input name="customerEmail" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="email" type="email" maxLength={254} className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" placeholder="tu@correo.com" /></label>
    </section>
    {message && <p role="alert" className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm text-[#943d33]">{message}</p>}
    <Button type="submit" disabled={pendingBooking || !selectedSlot} className="min-h-12 w-full rounded-full">{pendingBooking ? "Confirmando…" : "Reservar cita"}{pendingBooking ? null : <ArrowRight size={17} />}</Button>
    <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#7F9EA5]"><Check size={13} />Tus datos se comparten solo con este negocio.</p>
  </form>;
}
