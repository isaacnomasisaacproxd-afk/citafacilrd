"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { recordPaymentAction, verifyPaymentAction } from "@/lib/actions/payments";

type AppointmentOption = { id: string; service_name: string; starts_at: string; service_price: number; customers: { name: string } | null };

export function PaymentForm({ businessId, timezone, appointments, initialIdempotencyKey }: { businessId: string; timezone: string; appointments: AppointmentOption[]; initialIdempotencyKey: string }) {
  const [state, action, pending] = useActionState(recordPaymentAction.bind(null, businessId), { status: "idle" as const, message: "", idempotencyKey: initialIdempotencyKey });
  return <form action={action} className="grid gap-4 rounded-2xl border border-[#D5E3E6] bg-white p-5 sm:grid-cols-2"><input type="hidden" name="idempotencyKey" value={state.idempotencyKey}/><div className="sm:col-span-2"><h2 className="font-semibold text-[#0F3D47]">Registrar pago</h2><p className="mt-1 text-sm text-[#3D6770]">Registra un pago recibido fuera de línea.</p></div>
    <label className="grid gap-1.5 text-sm font-semibold text-[#0F3D47] sm:col-span-2">Cita<select name="appointmentId" required defaultValue="" className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm font-normal"><option value="" disabled>Selecciona una cita</option>{appointments.map((item) => <option key={item.id} value={item.id}>{item.customers?.name ?? "Cliente"} · {item.service_name} · {new Intl.DateTimeFormat("es-DO",{dateStyle:"short",timeStyle:"short",timeZone:timezone}).format(new Date(item.starts_at))}</option>)}</select></label>
    <TextField name="amount" label="Monto (DOP)" type="number" min="0.01" step="0.01" placeholder="1000" required/>
    <label className="grid gap-1.5 text-sm font-semibold text-[#0F3D47]">Tipo<select name="kind" className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm font-normal"><option value="full">Pago completo</option><option value="deposit">Depósito</option><option value="balance">Balance</option><option value="refund">Reembolso</option></select></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#0F3D47]">Método<select name="method" className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm font-normal"><option value="cash">Efectivo</option><option value="bank_transfer">Transferencia bancaria</option></select></label>
    <TextField name="reference" label="Referencia (opcional)" maxLength={120}/><TextField name="notes" label="Notas (opcional)" maxLength={500}/>
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm sm:col-span-2 ${state.status === "error" ? "text-[#a64237]" : "text-[#0F3D47]"}`}>{state.message}</p>}<div className="sm:col-span-2"><Button type="submit" disabled={pending || !appointments.length}><Plus size={16}/>{pending ? "Guardando…" : "Registrar pago"}</Button></div>
  </form>;
}

export function PaymentVerification({ businessId, paymentId }: { businessId: string; paymentId: string }) {
  const [message, setMessage] = useState(""); const [pending, startTransition] = useTransition();
  function submit(approve: boolean) { startTransition(async () => { const result = await verifyPaymentAction({ businessId, paymentId, approve }); setMessage(result.message); }); }
  return <div className="flex flex-wrap gap-2"><button type="button" disabled={pending} onClick={() => submit(true)} className="inline-flex items-center gap-1 rounded-full bg-[#F5F8FA] px-3 py-1.5 text-xs font-semibold text-[#0F3D47]"><Check size={13}/>{pending ? "Guardando…" : "Verificar"}</button><button type="button" disabled={pending} onClick={() => submit(false)} className="inline-flex items-center gap-1 rounded-full bg-[#fff0ed] px-3 py-1.5 text-xs font-semibold text-[#a1473c]"><X size={13}/>Rechazar</button>{message && <span role="status" className="basis-full text-xs text-[#3D6770]">{message}</span>}</div>;
}
