import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck2, CheckCircle2, Clock3, MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CustomerCancelControl } from "@/features/booking/customer-controls";
import { CustomerRescheduleControl } from "@/features/booking/customer-controls";
import { TransferForm } from "@/features/booking/transfer-form";
import { formatBusinessTime } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tu reserva | CitaFácilRD", robots: { index: false, follow: false } };

export default async function CustomerAppointmentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/i.test(token)) notFound();
  let appointment; let customer; let business; let transferSettings; let verifiedPayments;
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("appointments").select("id,business_id,customer_id,service_id,employee_id,service_name,service_price,starts_at,ends_at,status,deposit_required").eq("access_token", token).maybeSingle();
    appointment = data;
    if (appointment) {
      const results = await Promise.all([
        admin.from("customers").select("name,phone").eq("id", appointment.customer_id).eq("business_id", appointment.business_id).maybeSingle(),
        admin.from("businesses").select("name,slug,address,phone,timezone").eq("id", appointment.business_id).maybeSingle(),
        admin.from("business_settings").select("accepts_transfer,bank_instructions").eq("business_id", appointment.business_id).maybeSingle(),
        admin.from("payments").select("amount").eq("appointment_id", appointment.id).eq("status", "verified"),
      ]);
      customer = results[0].data;
      business = results[1].data;
      transferSettings = results[2].data;
      verifiedPayments = results[3].data;
    }
  } catch { /* A missing server secret is handled as a neutral unavailable page. */ }
  if (!appointment || !business) notFound();
  const canCancel = appointment.status === "confirmed" || appointment.status === "pending_payment";
  const paidAmount = (verifiedPayments ?? []).reduce((sum, payment) => sum + Number(payment.amount), 0);
  const paymentTarget = appointment.status === "pending_payment" ? Number(appointment.deposit_required) : Number(appointment.service_price);
  const amountDue = Math.max(0, paymentTarget - paidAmount);

  return <main className="min-h-screen bg-[#f7f8f4] px-4 py-10 sm:px-6"><div className="mx-auto max-w-xl">
    <Link href={`/${business.slug}`} className="text-sm font-semibold text-[#286846]">CitaFácilRD</Link>
    <Card className="mt-7 rounded-[26px] p-6 sm:p-8">
      <div className="grid size-14 place-items-center rounded-2xl bg-[#eaf4e6] text-[#33734a]"><CalendarCheck2 size={25} /></div>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#173d31]">Tu cita</h1>
      <p className="mt-2 text-[#6e7c72]">Hola{customer?.name ? `, ${customer.name}` : ""}. Aquí puedes consultar los detalles de tu reserva.</p>
      <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[#f5f8f3] p-4"><CheckCircle2 size={19} className="text-[#4d8058]"/><div><p className="font-semibold text-[#284a36]">{business.name}</p><div className="mt-1"><AppointmentStatusBadge status={appointment.status} /></div></div></div>
      <dl className="mt-5 grid gap-4 border-b border-[#eaf0e8] pb-5 text-sm"><div><dt className="text-xs font-medium text-[#839087]">Servicio</dt><dd className="mt-1 font-semibold text-[#294a37]">{appointment.service_name}</dd></div><div><dt className="text-xs font-medium text-[#839087]">Fecha y hora</dt><dd className="mt-1 flex items-center gap-2 font-semibold text-[#294a37]"><Clock3 size={15}/>{formatBusinessTime(appointment.starts_at, business.timezone)}</dd></div>{business.address && <div><dt className="text-xs font-medium text-[#839087]">Dirección</dt><dd className="mt-1 flex items-center gap-2 text-[#52675a]"><MapPin size={15}/>{business.address}</dd></div>}{customer?.phone && <div><dt className="text-xs font-medium text-[#839087]">Teléfono de contacto</dt><dd className="mt-1 text-[#52675a]">{customer.phone}</dd></div>}</dl>
      {canCancel && <div className="mt-5 grid gap-5"><CustomerRescheduleControl token={token} businessSlug={business.slug} serviceId={appointment.service_id ?? ""} employeeId={appointment.employee_id} timezone={business.timezone}/><CustomerCancelControl token={token}/></div>}
      {transferSettings?.accepts_transfer && amountDue > 0 && ["pending_payment", "confirmed"].includes(appointment.status) && <div className="mt-6"><TransferForm token={token} amountDue={amountDue} instructions={transferSettings.bank_instructions}/></div>}
      <p className="mt-5 text-center text-xs leading-5 text-[#89948c]">Guarda este enlace para volver a consultar tu reserva. No lo compartas públicamente.</p>
    </Card>
  </div></main>;
}
