"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { createEmployeeAction, setEmployeeActiveAction, setEmployeeServicesAction } from "@/lib/actions/catalog";

export function EmployeeCreateForm({ businessId }: { businessId: string }) {
  const [state, action, pending] = useActionState(createEmployeeAction.bind(null, businessId), { status: "idle" as const, message: "" });
  return <form action={action} className="grid gap-4 rounded-2xl border border-[#e3eae2] bg-white p-5 sm:grid-cols-[1fr_auto] sm:items-end"><TextField name="name" label="Nombre del profesional" placeholder="Nombre y apellido" required />{state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm sm:col-span-2 ${state.status === "error" ? "text-[#a64237]" : "text-[#36704b]"}`}>{state.message}</p>}<Button type="submit" disabled={pending}><Plus size={16}/>{pending ? "Guardando…" : "Agregar profesional"}</Button></form>;
}

export function EmployeeServiceSelector({ businessId, employeeId, serviceOptions, selected, active }: { businessId: string; employeeId: string; serviceOptions: { id: string; name: string }[]; selected: string[]; active: boolean }) {
  const [values, setValues] = useState(selected); const [message, setMessage] = useState(""); const [pending, startTransition] = useTransition();
  return <div className="mt-5 border-t border-[#edf1ec] pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-[#718077]">Servicios que realiza</p>{serviceOptions.length ? <div className="mt-3 flex flex-wrap gap-2">{serviceOptions.map((service) => {
    const checked = values.includes(service.id);
    return <label key={service.id} className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-xs font-medium ${checked ? "border-[#b9d6b1] bg-[#f1f7ee] text-[#2c6842]" : "border-[#e2eae1] text-[#738078]"}`}><input type="checkbox" disabled={!active} checked={checked} onChange={() => setValues((old) => checked ? old.filter((id) => id !== service.id) : [...old, service.id])} className="accent-[#286846]" />{service.name}</label>;
  })}</div> : <p className="mt-2 text-sm text-[#87928a]">Primero crea servicios para asignarlos al equipo.</p>}
    <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" disabled={pending || !active} onClick={() => startTransition(async () => { const result = await setEmployeeServicesAction({ businessId, employeeId, serviceIds: values }); setMessage(result.message); })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#eaf3e8] px-3 text-xs font-semibold text-[#286846] disabled:opacity-50"><Check size={14}/>{pending ? "Guardando…" : "Guardar servicios"}</button><EmployeeActiveControl businessId={businessId} employeeId={employeeId} active={active}/>{message && <span role="status" className="text-xs text-[#718077]">{message}</span>}</div>
  </div>;
}

function EmployeeActiveControl({ businessId, employeeId, active }: { businessId: string; employeeId: string; active: boolean }) {
  const [message, setMessage] = useState(""); const [pending, startTransition] = useTransition();
  return <button type="button" disabled={pending} onClick={() => startTransition(async () => { const result = await setEmployeeActiveAction({ businessId, employeeId, active: !active }); setMessage(result.message); })} className="text-xs font-semibold text-[#718077]">{pending ? "Guardando…" : active ? "Desactivar" : "Activar"}{message && <span className="sr-only">{message}</span>}</button>;
}
