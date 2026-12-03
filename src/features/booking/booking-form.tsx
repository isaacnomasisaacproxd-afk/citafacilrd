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
      <label className="grid gap-2 text-sm font-semibold text-[#345c4a]">Servicio
        <select value={serviceId} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setServiceId(event.target.value); }} required className="min-h-12 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm outline-none focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70">{services.map((item) => <option key={item.id} value={item.id}>{item.name} · {formatDop(item.price)}</option>)}</select>
      </label>
      {service && <div className="flex items-center gap-3 rounded-xl bg-[#f5f8f3] p-3 text-sm text-[#65766b]"><Clock3 size={16} /><span>{service.duration_minutes} minutos</span>{service.description && <span className="hidden sm:inline">· {service.description}</span>}</div>}
      <label className="grid gap-2 text-sm font-semibold text-[#345c4a]">Profesional
        <select value={employeeId} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setEmployeeId(event.target.value); }} required className="min-h-12 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm outline-none focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70">{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </label>
    </div>

    <section className="grid gap-3" aria-labelledby="date-title">
      <div className="flex items-center justify-between"><div><h3 id="date-title" className="font-semibold text-[#193e32]">Fecha y hora</h3><p className="text-xs text-[#7c8981]">Hora local del negocio</p></div><CalendarDays size={19} className="text-[#66816d]" /></div>
      <input aria-label="Fecha de la cita" type="date" min={currentDateFor(timezone)} value={date} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setDate(event.target.value); }} className="min-h-12 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm text-[#345c4a] outline-none focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70" />
      {pendingSlots ? <p className="flex items-center gap-2 py-4 text-sm text-[#6d7f72]"><LoaderCircle size={16} className="animate-spin" />Consultando disponibilidad…</p> : slots.length ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map((slot) => <button key={slot} type="button" aria-pressed={selectedSlot === slot} onClick={() => { setIdempotencyKey(crypto.randomUUID()); setSelectedSlot(slot); }} className={`min-h-11 rounded-xl border px-2 text-sm font-medium transition ${selectedSlot === slot ? "border-[#286846] bg-[#286846] text-white" : "border-[#dce7db] bg-white text-[#3e604a] hover:border-[#8dae8a] hover:bg-[#f4f8f2]"}`}>{new Intl.DateTimeFormat("es-DO", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(slot))}</button>)}</div> : <p className="rounded-xl bg-[#f4f7f2] px-4 py-3 text-sm text-[#718077]">{availabilityMessage}</p>}
      <p className="sr-only" aria-live="polite">{availabilityMessage}</p>
    </section>

    <section className="grid gap-3 border-t border-[#e8eee6] pt-5">
      <div className="flex items-center gap-2"><Sparkles size={17} className="text-[#59805f]" /><h3 className="font-semibold text-[#193e32]">Tus datos</h3></div>
      <label className="grid gap-1.5 text-sm font-medium text-[#345c4a]">Nombre completo<input name="customerName" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="name" minLength={2} maxLength={120} required className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm outline-none focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70" placeholder="Tu nombre" /></label>
      <label className="grid gap-1.5 text-sm font-medium text-[#345c4a]">Teléfono<input name="customerPhone" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="tel" type="tel" minLength={7} maxLength={40} required className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm outline-none focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70" placeholder="809 555 0123" /></label>
      <label className="grid gap-1.5 text-sm font-medium text-[#345c4a]">Correo electrónico <span className="font-normal text-[#87928a]">(opcional)</span><input name="customerEmail" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="email" type="email" maxLength={254} className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm outline-none focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70" placeholder="tu@correo.com" /></label>
    </section>
    {message && <p role="alert" className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm text-[#943d33]">{message}</p>}
    <Button type="submit" disabled={pendingBooking || !selectedSlot} className="min-h-12 w-full rounded-full">{pendingBooking ? "Confirmando…" : "Reservar cita"}{pendingBooking ? null : <ArrowRight size={17} />}</Button>
    <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#87928a]"><Check size={13} />Tus datos se comparten solo con este negocio.</p>
  </form>;
}
