"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { createServiceAction } from "@/lib/actions/catalog";

export function ServiceForm({ businessId }: { businessId: string }) {
  const action = createServiceAction.bind(null, businessId);
  const [state, formAction, pending] = useActionState(action, { status: "idle" as const, message: "" });
  return <form action={formAction} className="grid gap-4 rounded-2xl border border-[#e3eae2] bg-white p-5 sm:grid-cols-2">
    <div className="sm:col-span-2"><h2 className="font-semibold text-[#1d4636]">Agregar servicio</h2><p className="mt-1 text-sm text-[#77857c]">Define el precio y cuánto tiempo requiere.</p></div>
    <TextField name="name" label="Nombre" placeholder="Ej. Manicure clásico" required />
    <TextField name="price" label="Precio en DOP" type="number" min="0" step="0.01" placeholder="1200" required />
    <TextField name="duration" label="Duración (minutos)" type="number" min="5" max="720" step="5" defaultValue="45" required />
    <TextField name="prep" label="Preparación (minutos)" type="number" min="0" max="240" step="5" defaultValue="0" required />
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a] sm:col-span-2">Descripción<textarea name="description" maxLength={500} rows={3} placeholder="Describe brevemente qué incluye" className="rounded-xl border border-[#dce5dc] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70" /></label>
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-[#a64237]" : "text-[#36704b]"}`}>{state.message}</p>}
    <div className="sm:col-span-2"><Button type="submit" disabled={pending}><Plus size={16}/>{pending ? "Guardando…" : "Agregar servicio"}</Button></div>
  </form>;
}
