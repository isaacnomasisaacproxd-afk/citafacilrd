"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Copy, Link2, Plus, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { recordPaymentAction, verifyPaymentAction } from "@/lib/actions/payments";
import { createAppointmentPaymentLinkAction } from "@/lib/actions/payment-links";

type AppointmentOption = { id: string; service_name: string; starts_at: string; service_price: number; customers: { name: string } | null };

export function PaymentForm({ businessId, appointments }: { businessId: string; appointments: AppointmentOption[] }) {
  const [state, action, pending] = useActionState(recordPaymentAction.bind(null, businessId), { status: "idle" as const, message: "" });
  const [selectedAppointment, setSelectedAppointment] = useState("");
  const [link, setLink] = useState("");
  const [linkMessage, setLinkMessage] = useState("");
  const [linkExpiry, setLinkExpiry] = useState("");
  const [linkPending, startLinkTransition] = useTransition();

  function generateLink() {
    setLink(""); setLinkMessage(""); setLinkExpiry("");
    startLinkTransition(async () => {
      const result = await createAppointmentPaymentLinkAction({ businessId, appointmentId: selectedAppointment });
      if (result.ok) {
        setLink(result.url);
        setLinkExpiry(result.expiresAt);
      } else setLinkMessage(result.message);
    });
  }

  async function shareLink() {
    if (!link) return;
    try {
      if (navigator.share) await navigator.share({ title: "Instrucciones de pago de tu reserva", text: "Consulta el monto pendiente y las instrucciones para pagar directamente al negocio:", url: link });
      else { await navigator.clipboard.writeText(link); setLinkMessage("Enlace copiado. Ya puedes enviarlo por WhatsApp."); }
    } catch { setLinkMessage("No se pudo compartir. Copia el enlace manualmente."); }
  }

  return <form action={action} className="grid gap-4 rounded-2xl border border-[#e3eae2] bg-white p-5 sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="font-semibold text-[#1d4636]">Registrar pago</h2><p className="mt-1 text-sm text-[#77857c]">Registra un pago recibido fuera de línea.</p></div>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a] sm:col-span-2">Cita<select name="appointmentId" required value={selectedAppointment} onChange={(event) => { setSelectedAppointment(event.target.value); setLink(""); setLinkMessage(""); setLinkExpiry(""); }} className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3 text-sm font-normal"><option value="" disabled>Selecciona una cita</option>{appointments.map((item) => <option key={item.id} value={item.id}>{item.customers?.name ?? "Cliente"} · {item.service_name} · {new Intl.DateTimeFormat("es-DO",{dateStyle:"short",timeStyle:"short"}).format(new Date(item.starts_at))}</option>)}</select></label>
    <div className="sm:col-span-2 rounded-xl border border-[#e3eae2] bg-[#f8faf6] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-[#294a37]">Enlace de pago para el cliente</p><p className="mt-1 text-xs text-[#77857c]">Muestra únicamente los detalles del pago, el balance pendiente y las instrucciones del negocio. No permite cancelar ni modificar la reserva.</p></div>
        <Button type="button" variant="secondary" disabled={!selectedAppointment || linkPending} onClick={generateLink}><Link2 size={15}/>{linkPending ? "Generando…" : "Generar enlace"}</Button>
      </div>
      {link && <div className="mt-3 grid gap-2"><p className="break-all rounded-lg bg-white p-3 text-xs text-[#52675a]">{link}</p><p className="text-xs text-[#77857c]">Vence: {new Intl.DateTimeFormat("es-DO",{dateStyle:"medium",timeStyle:"short"}).format(new Date(linkExpiry))}. Al generar otro enlace, este quedará revocado.</p><Button type="button" onClick={shareLink}><Share2 size={15}/>Compartir enlace</Button><button type="button" onClick={async () => { await navigator.clipboard.writeText(link); setLinkMessage("Enlace copiado."); }} className="inline-flex items-center justify-center gap-2 text-xs font-semibold text-[#286846]"><Copy size={14}/>Copiar enlace</button></div>}
      {linkMessage && <p role="status" className="mt-2 text-xs text-[#52675a]">{linkMessage}</p>}
      <p className="mt-2 text-[11px] leading-5 text-[#89948c]">El cliente paga directamente al negocio en efectivo o transferencia. CitaFácil RD no recibe ni procesa ese dinero. Confirma manualmente los pagos recibidos.</p>
    </div>
    <TextField name="amount" label="Monto (DOP)" type="number" min="0.01" step="0.01" placeholder="1000" required/>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a]">Tipo<select name="kind" className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3 text-sm font-normal"><option value="full">Pago completo</option><option value="deposit">Depósito</option><option value="balance">Balance</option><option value="refund">Reembolso</option></select></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a]">Método<select name="method" className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3 text-sm font-normal"><option value="cash">Efectivo</option><option value="bank_transfer">Transferencia</option><option value="card_pos">Tarjeta en el local</option><option value="payment_link">Enlace de pago</option></select></label>
    <TextField name="reference" label="Referencia (opcional)" maxLength={120}/><TextField name="notes" label="Notas (opcional)" maxLength={500}/>
    {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`text-sm sm:col-span-2 ${state.status === "error" ? "text-[#a64237]" : "text-[#36704b]"}`}>{state.message}</p>}<div className="sm:col-span-2"><Button type="submit" disabled={pending || !appointments.length}><Plus size={16}/>{pending ? "Guardando…" : "Registrar pago"}</Button></div>
  </form>;
}

export function PaymentVerification({ businessId, paymentId }: { businessId: string; paymentId: string }) {
  const [message, setMessage] = useState(""); const [pending, startTransition] = useTransition();
  function submit(approve: boolean) { startTransition(async () => { const result = await verifyPaymentAction({ businessId, paymentId, approve }); setMessage(result.message); }); }
  return <div className="flex flex-wrap gap-2"><button type="button" disabled={pending} onClick={() => submit(true)} className="inline-flex items-center gap-1 rounded-full bg-[#edf6e9] px-3 py-1.5 text-xs font-semibold text-[#286846]"><Check size={13}/>{pending ? "Guardando…" : "Verificar"}</button><button type="button" disabled={pending} onClick={() => submit(false)} className="inline-flex items-center gap-1 rounded-full bg-[#fff0ed] px-3 py-1.5 text-xs font-semibold text-[#a1473c]"><X size={13}/>Rechazar</button>{message && <span role="status" className="basis-full text-xs text-[#718077]">{message}</span>}</div>;
}
