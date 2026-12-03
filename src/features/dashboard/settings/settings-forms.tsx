"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { updateBookingSettingsAction, updateBusinessProfileAction } from "@/lib/actions/business-settings";
import type { Database } from "@/lib/supabase/database.types";

type Business = Pick<Database["public"]["Tables"]["businesses"]["Row"], "id" | "name" | "category" | "description" | "tagline" | "address" | "phone" | "whatsapp" | "maps_url" | "brand_color" | "slug" | "timezone" | "status">;
type Settings = Database["public"]["Tables"]["business_settings"]["Row"];

export function BusinessProfileForm({ business }: { business: Business }) {
  const [state, action, pending] = useActionState(updateBusinessProfileAction.bind(null, business.id), { status: "idle" as const, message: "" });
  return <form action={action} className="grid gap-4 rounded-2xl border border-[#e3eae2] bg-white p-5 sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="font-semibold text-[#1d4636]">Perfil público</h2><p className="mt-1 text-sm text-[#77857c]">Información que verán tus clientes al abrir tu enlace.</p></div>
    <TextField name="name" label="Nombre" defaultValue={business.name} required/><TextField name="category" label="Categoría" defaultValue={business.category} required/>
    <TextField name="tagline" label="Frase corta" defaultValue={business.tagline ?? ""} maxLength={180}/><TextField name="phone" label="Teléfono" defaultValue={business.phone ?? ""} type="tel"/>
    <TextField name="whatsapp" label="WhatsApp" defaultValue={business.whatsapp ?? ""} type="tel"/><TextField name="address" label="Dirección" defaultValue={business.address ?? ""}/>
    <TextField name="mapsUrl" label="Enlace de Google Maps" defaultValue={business.maps_url ?? ""} type="url"/><label className="grid gap-1.5 text-sm font-semibold text-[#345c4a]">Color de marca<input name="brandColor" type="color" defaultValue={business.brand_color ?? "#155b46"} className="h-11 w-full cursor-pointer rounded-xl border border-[#dce5dc] bg-white p-1"/></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a] sm:col-span-2">Descripción<textarea name="description" defaultValue={business.description ?? ""} maxLength={1200} rows={4} className="rounded-xl border border-[#dce5dc] px-3.5 py-3 text-sm font-normal"/></label>
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm sm:col-span-2 ${state.status === "error" ? "text-[#a64237]" : "text-[#36704b]"}`}>{state.message}</p>}<div className="sm:col-span-2"><Button type="submit" disabled={pending}><Save size={16}/>{pending ? "Guardando…" : "Guardar perfil"}</Button></div>
  </form>;
}

export function BookingSettingsForm({ businessId, settings }: { businessId: string; settings: Settings }) {
  const [state, action, pending] = useActionState(updateBookingSettingsAction.bind(null, businessId), { status: "idle" as const, message: "" });
  return <form action={action} className="grid gap-4 rounded-2xl border border-[#e3eae2] bg-white p-5 sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="font-semibold text-[#1d4636]">Reglas de reserva</h2><p className="mt-1 text-sm text-[#77857c]">Controla los horarios y métodos de pago disponibles.</p></div>
    <TextField name="buffer" label="Descanso entre citas (min)" type="number" min="0" max="240" defaultValue={settings.buffer_minutes} required/><TextField name="interval" label="Intervalo de horarios (min)" type="number" min="5" max="240" defaultValue={settings.slot_interval_minutes} required/>
    <TextField name="notice" label="Anticipación mínima (min)" type="number" min="0" defaultValue={settings.min_notice_minutes} required/><TextField name="maxDays" label="Días disponibles por adelantado" type="number" min="1" max="365" defaultValue={settings.max_days_ahead} required/>
    <TextField name="cancellation" label="Cancelación hasta (horas antes)" type="number" min="0" max="720" defaultValue={settings.cancellation_hours} required/><TextField name="hold" label="Reserva pendiente (minutos)" type="number" min="1" max="120" defaultValue={settings.booking_hold_minutes} required/>
    <CheckField name="cash" label="Aceptar efectivo" defaultChecked={settings.accepts_cash}/><CheckField name="transfer" label="Aceptar transferencia" defaultChecked={settings.accepts_transfer}/><CheckField name="format24h" label="Mostrar hora en formato 24 horas" defaultChecked={settings.time_format_24h}/>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a] sm:col-span-2">Instrucciones para transferencia<textarea name="instructions" defaultValue={settings.bank_instructions ?? ""} maxLength={1000} rows={3} className="rounded-xl border border-[#dce5dc] px-3.5 py-3 text-sm font-normal"/></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a] sm:col-span-2">Política de cancelación<textarea name="cancellationPolicy" defaultValue={settings.cancellation_policy ?? ""} maxLength={1000} rows={3} className="rounded-xl border border-[#dce5dc] px-3.5 py-3 text-sm font-normal"/></label>
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm sm:col-span-2 ${state.status === "error" ? "text-[#a64237]" : "text-[#36704b]"}`}>{state.message}</p>}<div className="sm:col-span-2"><Button type="submit" disabled={pending}><Save size={16}/>{pending ? "Guardando…" : "Guardar reglas"}</Button></div>
  </form>;
}

function CheckField({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return <label className="flex min-h-11 items-center gap-3 rounded-xl border border-[#e4ebe2] px-3 text-sm text-[#52675a]"><input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-[#286846]"/>{label}</label>;
}
