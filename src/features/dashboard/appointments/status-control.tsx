"use client";

import { useState, useTransition } from "react";
import { changeAppointmentStatusAction } from "@/lib/actions/appointments";

export function StatusControl({ businessId, appointmentId, status }: { businessId: string; appointmentId: string; status: string }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const actions = status === "pending_payment" ? [{ to: "confirmed" as const, label: "Confirmar" }, { to: "cancelled" as const, label: "Cancelar" }] : status === "confirmed" ? [{ to: "completed" as const, label: "Completar" }, { to: "no_show" as const, label: "No asistió" }, { to: "cancelled" as const, label: "Cancelar" }] : [];
  if (!actions.length) return <span className="text-xs text-[#87938b]">Sin acciones</span>;
  return <div className="flex flex-wrap items-center gap-2">{actions.map(({ to, label }) => <button key={to} type="button" disabled={pending} onClick={() => startTransition(async () => { const result = await changeAppointmentStatusAction({ businessId, appointmentId, to }); setMessage(result.message); })} className={`rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${to === "cancelled" || to === "no_show" ? "border-[#f1d8d4] text-[#a1473c] hover:bg-[#fff5f3]" : "border-[#dbe9d7] text-[#286846] hover:bg-[#f2f8ef]"}`}>{pending ? "Guardando…" : label}</button>)}{message && <span role="status" className="basis-full text-xs text-[#65766b]">{message}</span>}</div>;
}
