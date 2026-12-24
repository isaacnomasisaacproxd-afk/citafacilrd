import { randomUUID } from "node:crypto";
import { CircleDollarSign } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";
import { PaymentForm, PaymentVerification } from "@/features/dashboard/payments/payment-controls";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { formatBusinessTime, formatDop } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const { business, supabase } = await getCurrentBusiness();
  const from = new Date(new Date().getTime()-30*86400000).toISOString();
  const [{ data: payments }, { data: appointments }] = await Promise.all([
    supabase.from("payments").select("id,appointment_id,amount,kind,method,status,reference,proof_path,created_at,appointments(service_name,starts_at,customers(name))").eq("business_id", business.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("appointments").select("id,service_name,starts_at,service_price,customers(name)").eq("business_id", business.id).in("status", ["pending_payment", "confirmed"]).gte("starts_at", from).order("starts_at", { ascending: false }).limit(100),
  ]);
  return <div className="grid gap-6"><div><p className="section-eyebrow">Finanzas</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Pagos</h1><p className="mt-2 text-sm text-[#3D6770]">Registra pagos y verifica las transferencias recibidas.</p></div>
    <PaymentForm businessId={business.id} timezone={business.timezone} initialIdempotencyKey={randomUUID()} appointments={(appointments ?? []).map((item) => ({ ...item, customers: Array.isArray(item.customers) ? item.customers[0] ?? null : item.customers }))}/>
    <Card className="overflow-hidden rounded-2xl"><div className="flex items-center gap-3 border-b border-[#F5F8FA] px-5 py-4"><CircleDollarSign size={19} className="text-[#3D6770]"/><div><h2 className="font-semibold">Movimientos recientes</h2><p className="mt-1 text-xs text-[#3D6770]">{payments?.length ?? 0} pagos registrados</p></div></div>{payments?.length ? <div className="divide-y divide-[#F5F8FA]">{payments.map((payment) => {
      const appointment = Array.isArray(payment.appointments) ? payment.appointments[0] : payment.appointments;
      const customer = appointment?.customers && (Array.isArray(appointment.customers) ? appointment.customers[0] : appointment.customers);
      return <div key={payment.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_auto] md:items-center"><div><p className="font-semibold text-[#0F3D47]">{formatDop(Number(payment.amount))} · {appointment?.service_name ?? "Cita"}</p><p className="mt-1 text-xs text-[#7F9EA5]">{customer?.name ?? "Cliente"} · {formatBusinessTime(payment.created_at,business.timezone)} · {payment.method.replaceAll("_"," ")}{payment.reference ? ` · ${payment.reference}` : ""}</p>{payment.proof_path && <a className="mt-2 inline-flex text-xs font-semibold text-[#0F3D47] underline" href={`/api/payments/${payment.id}/proof`} target="_blank" rel="noreferrer">Ver comprobante</a>}</div><div className="flex flex-wrap items-center gap-3"><AppointmentStatusBadge status={payment.status}/>{payment.status === "pending" && <PaymentVerification businessId={business.id} paymentId={payment.id}/>}</div></div>;
    })}</div> : <p className="px-5 py-10 text-center text-sm text-[#3D6770]">Todavía no hay pagos registrados.</p>}</Card>
  </div>;
}
