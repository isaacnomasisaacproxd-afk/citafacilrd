"use client";

import { recordStep } from "@/features/metrics/track";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Check, Clock3, LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDop } from "@/lib/format";
import { getPublicAvailableSlotsAction } from "@/lib/actions/public-booking";

type Service = { id: string; name: string; description: string | null; duration_minutes: number; price: number };
type Employee = { id: string; name: string };

const CONTACT_KEY = "citafacil-contacto";
const CONTACT_FIELDS = ["customerName", "customerPhone", "customerEmail"];

function currentDateFor(timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function BookingForm({ businessSlug, timezone, services, employees, initialServiceId }: { businessSlug: string; timezone: string; services: Service[]; employees: Employee[]; initialServiceId?: string }) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState(initialServiceId ?? services[0]?.id ?? "");
  const [chosenEmployee, setEmployeeId] = useState(employees[0]?.id ?? "");
  // Al cambiar de servicio llega otra lista: si el elegido ya no está, se usa el primero.
  const employeeId = employees.some((item) => item.id === chosenEmployee) ? chosenEmployee : (employees[0]?.id ?? "");
  const [date, setDate] = useState(() => currentDateFor(timezone));
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [availabilityMessage, setAvailabilityMessage] = useState("Elige el día para ver los horarios.");
  const [pendingSlots, startTransition] = useTransition();
  const [pendingBooking, setPendingBooking] = useState(false);
  const [message, setMessage] = useState("");
  const service = services.find((item) => item.id === serviceId);
  const formRef = useRef<HTMLFormElement>(null);
  const today = currentDateFor(timezone);
  // Los próximos 7 días, calculados a partir de la fecha del negocio.
  const quickDays = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(`${today}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + i);
    const label = i === 0 ? "Hoy" : i === 1 ? "Mañana" : new Intl.DateTimeFormat("es-DO", { timeZone: "UTC", weekday: "short", day: "numeric" }).format(day);
    return { value: day.toISOString().slice(0, 10), label };
  });

  const [hasContact, setHasContact] = useState(false);
  const checkContact = () => {
    const form = formRef.current;
    const value = (name: string) => (form?.elements.namedItem(name) as HTMLInputElement | null)?.value.trim() ?? "";
    setHasContact(Boolean(value("customerName") && value("customerPhone")));
  };
  const progress = [Boolean(serviceId), Boolean(selectedSlot), hasContact];

  // Rellena los datos solo si el cliente pidió recordarlos en este dispositivo.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "null");
      const form = formRef.current;
      if (!saved || !form) return;
      for (const name of CONTACT_FIELDS) (form.elements.namedItem(name) as HTMLInputElement).value = String(saved[name] ?? "");
      (form.elements.namedItem("remember") as HTMLInputElement).checked = true;
    } catch {}
  }, []);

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
    try {
      if (form.get("remember")) localStorage.setItem(CONTACT_KEY, JSON.stringify(Object.fromEntries(CONTACT_FIELDS.map((name) => [name, form.get(name)]))));
      else localStorage.removeItem(CONTACT_KEY);
    } catch {}
    const response = await fetch("/api/booking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      businessSlug, serviceId, employeeId, startsAt: selectedSlot, idempotencyKey,
      customerName: form.get("customerName"), customerPhone: form.get("customerPhone"), customerEmail: form.get("customerEmail"),
    }) }).catch(() => null);
    // Sin conexión: se libera el botón y se puede reintentar sin duplicar la cita.
    if (!response) { setPendingBooking(false); setMessage("No hay conexión. Revisa tu internet e inténtalo de nuevo."); return; }
    const result = await response.json().catch(() => ({})) as { token?: string; message?: string };
    setPendingBooking(false);
    if (!response.ok || !result.token) { setMessage(result.message ?? "No se pudo completar la reserva."); return; }
    try { sessionStorage.setItem("citafacil-nueva", `/reserva/${result.token}`); } catch {}
    recordStep("booked", businessSlug);
    router.push(`/reserva/${result.token}`);
  }

  return <form ref={formRef} onSubmit={submit} onInput={checkContact} onFocus={checkContact} className="grid gap-6">
    <div role="progressbar" aria-label="Avance de la reserva" aria-valuemin={0} aria-valuemax={3} aria-valuenow={progress.filter(Boolean).length} className="sticky top-2 z-20 grid grid-cols-3 gap-2 rounded-xl bg-white/90 p-2 text-center text-xs font-semibold text-[#0F3D47] shadow-sm backdrop-blur">
      {["Servicio", "Horario", "Tus datos"].map((label, i) => <span key={label}><i className="mb-1 block h-1.5 overflow-hidden rounded-full bg-[#D5E3E6]"><i className="block h-full origin-left bg-[#F59E7B] transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `scaleX(${progress[i] ? 1 : 0})` }} /></i>{label}</span>)}
    </div>
    <div className="grid gap-3">
      <label className="grid gap-2 text-sm font-semibold text-[#0F3D47]">Servicio
        <select value={serviceId} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setServiceId(event.target.value); setSlots([]); router.replace(`?service=${event.target.value}`, { scroll: false }); }} required className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70">{services.map((item) => <option key={item.id} value={item.id}>{item.name} · {formatDop(item.price)}</option>)}</select>
      </label>
      {service && <div className="flex items-center gap-3 rounded-xl bg-[#F5F8FA] p-3 text-sm text-[#3D6770]"><Clock3 size={16} /><span>{service.duration_minutes} minutos</span>{service.description && <span className="hidden sm:inline">· {service.description}</span>}</div>}
      <label className="grid gap-2 text-sm font-semibold text-[#0F3D47]">Profesional
        <select value={employeeId} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setEmployeeId(event.target.value); }} required className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70">{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </label>
    </div>

    <section className="grid gap-3" aria-labelledby="date-title">
      <div className="flex items-center justify-between"><div><h3 id="date-title" className="font-semibold text-[#0F3D47]">Fecha y hora</h3><p className="text-xs text-[#3D6770]">Hora local del negocio</p></div><CalendarDays size={19} className="text-[#3D6770]" /></div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {quickDays.map((day) => <button key={day.value} type="button" aria-pressed={date === day.value} onClick={() => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setDate(day.value); }} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium capitalize ${date === day.value ? "border-[#0F3D47] bg-[#0F3D47] text-white" : "border-[#D5E3E6] bg-white text-[#0F3D47]"}`}>{day.label}</button>)}
      </div>
      <input aria-label="Fecha de la cita" type="date" min={currentDateFor(timezone)} value={date} onChange={(event) => { setSelectedSlot(""); setIdempotencyKey(crypto.randomUUID()); setDate(event.target.value); }} className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm text-[#0F3D47] outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" />
      {pendingSlots ? <p className="flex items-center gap-2 py-4 text-sm text-[#3D6770]"><LoaderCircle size={16} className="animate-spin" />Consultando disponibilidad…</p> : slots.length ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map((slot) => <button key={slot} type="button" aria-pressed={selectedSlot === slot} onClick={() => { setIdempotencyKey(crypto.randomUUID()); setSelectedSlot(slot); }} className={`min-h-11 rounded-xl border px-2 text-sm font-medium transition ${selectedSlot === slot ? "border-[#0F3D47] bg-[#0F3D47] text-white" : "border-[#D5E3E6] bg-white text-[#0F3D47] hover:border-[#7F9EA5] hover:bg-[#F5F8FA]"}`}>{new Intl.DateTimeFormat("es-DO", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(slot))}</button>)}</div> : <p className="rounded-xl bg-[#F5F8FA] px-4 py-3 text-sm text-[#3D6770]">{availabilityMessage}</p>}
      <p className="sr-only" aria-live="polite">{availabilityMessage}</p>
    </section>

    <section className="grid gap-3 border-t border-[#D5E3E6] pt-5">
      <div className="flex items-center gap-2"><Sparkles size={17} className="text-[#3D6770]" /><h3 className="font-semibold text-[#0F3D47]">Tus datos</h3></div>
      <label className="grid gap-1.5 text-sm font-medium text-[#0F3D47]">Nombre completo<input name="customerName" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="name" minLength={2} maxLength={120} required className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" placeholder="Tu nombre" /></label>
      <label className="grid gap-1.5 text-sm font-medium text-[#0F3D47]">Teléfono<input name="customerPhone" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="tel" type="tel" minLength={7} maxLength={40} required className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" placeholder="809 555 0123" /></label>
      <label className="grid gap-1.5 text-sm font-medium text-[#0F3D47]">Correo electrónico <span className="font-normal text-[#4D737C]">(opcional)</span><input name="customerEmail" onChange={() => setIdempotencyKey(crypto.randomUUID())} autoComplete="email" type="email" maxLength={254} className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3.5 text-sm outline-none focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70" placeholder="tu@correo.com" /></label>
      <label className="flex items-center gap-2 text-sm text-[#0F3D47]"><input type="checkbox" name="remember" className="size-4" />Recordar mis datos en este dispositivo</label>
    </section>
    {message && <p role="alert" className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm text-[#943d33]">{message}</p>}
    <Button type="submit" disabled={pendingBooking || !selectedSlot} className="min-h-12 w-full rounded-full">{pendingBooking ? "Confirmando…" : "Reservar cita"}{pendingBooking ? null : <ArrowRight size={17} />}</Button>
    <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#4D737C]"><Check size={13} />Tus datos se comparten solo con este negocio.</p>
  </form>;
}
