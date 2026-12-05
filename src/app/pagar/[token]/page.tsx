import Link from "next/link";
import { notFound } from "next/navigation";
import { createHash } from "node:crypto";
import { Banknote, CalendarDays, Clock3, Info, MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatBusinessTime } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instrucciones de pago | CitaFácil RD", robots: { index: false, follow: false } };

export default async function CustomerPaymentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/i.test(token)) notFound();

  let link: { appointment_id: string; business_id: string; expires_at: string; revoked_at: string | null } | null = null;
  let appointment: { id: string; business_id: string; service_name: string; service_price: number; deposit_required: number; starts_at: string; status: string } | null = null;
  let business: { name: string; slug: string; address: string | null; phone: string | null; timezone: string } | null = null;
  let settings: { accepts_cash: boolean; accepts_transfer: boolean; bank_instructions: string | null } | null = null;
  let payments: { amount: number; kind: string }[] = [];
  let paymentHistoryUnavailable = false;

  try {
    const admin = createAdminClient();
    const tokenHash = createHash("sha256").update(token.toLowerCase()).digest("hex");
    const { data: linkRows } = await admin.rpc("get_appointment_payment_link", { p_token_hash: tokenHash });
    link = linkRows?.[0] ?? null;

    // The RPC only returns tokens that are active and unexpired according to the database clock.
    if (link) {
      const [appointmentResult, businessResult, settingsResult] = await Promise.all([
        admin.from("appointments").select("id,business_id,service_name,service_price,deposit_required,starts_at,status")
          .eq("id", link.appointment_id).eq("business_id", link.business_id).maybeSingle(),
        admin.from("businesses").select("name,slug,address,phone,timezone").eq("id", link.business_id).maybeSingle(),
        admin.from("business_settings").select("accepts_cash,accepts_transfer,bank_instructions").eq("business_id", link.business_id).maybeSingle(),
      ]);
      appointment = appointmentResult.data;
      business = businessResult.data;
      settings = settingsResult.data;
      if (appointment) {
        const { data, error } = await admin.from("payments").select("amount,kind")
          .eq("appointment_id", appointment.id).eq("status", "verified");
        // Never display a guessed balance if payment history could not be read.
        if (error) paymentHistoryUnavailable = true;
        else payments = data ?? [];
      }
    }
  } catch {
    // Fail closed: do not reveal appointment or business data when server access fails.
  }

  // Keep this check outside the try/catch: Next.js notFound() throws a control-flow
  // exception that must not be swallowed by the fail-closed data-fetch handler.
  if (paymentHistoryUnavailable) notFound();
  if (!link || !appointment || !business) notFound();
  if (!["pending_payment", "confirmed"].includes(appointment.status)) notFound();

  const paidAmount = payments.reduce((sum, payment) => sum + (payment.kind === "refund" ? -Number(payment.amount) : Number(payment.amount)), 0);
  const target = appointment.status === "pending_payment" ? Number(appointment.deposit_required) : Number(appointment.service_price);
  const amountDue = Math.max(0, target - paidAmount);

  return <main className="min-h-screen bg-[#f7f8f4] px-4 py-10 sm:px-6"><div className="mx-auto max-w-xl">
    <Link href={`/${business.slug}`} className="text-sm font-semibold text-[#286846]">CitaFácil RD</Link>
    <Card className="mt-7 rounded-[26px] p-6 sm:p-8">
      <div className="grid size-14 place-items-center rounded-2xl bg-[#eaf4e6] text-[#33734a]"><Banknote size={25}/></div>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#173d31]">Instrucciones de pago</h1>
      <p className="mt-2 text-[#6e7c72]">Paga directamente a {business.name}. CitaFácil RD no recibe ni procesa este dinero.</p>
      <div className="mt-6 rounded-2xl bg-[#f5f8f3] p-4">
        <p className="font-semibold text-[#284a36]">{business.name}</p>
        <p className="mt-1 text-sm text-[#52675a]">{appointment.service_name}</p>
        <p className="mt-3 flex items-center gap-2 text-sm text-[#52675a]"><CalendarDays size={15}/>{formatBusinessTime(appointment.starts_at, business.timezone)}</p>
        {business.address && <p className="mt-2 flex items-center gap-2 text-sm text-[#52675a]"><MapPin size={15}/>{business.address}</p>}
      </div>
      <div className="mt-6 rounded-2xl border border-[#dce8d8] p-5">
        <p className="text-sm font-medium text-[#77857c]">Monto pendiente</p>
        <p className="mt-1 text-3xl font-bold text-[#173d31]">{new Intl.NumberFormat("es-DO",{style:"currency",currency:"DOP"}).format(amountDue)}</p>
        {paidAmount > 0 && <p className="mt-1 text-xs text-[#77857c]">Pagos netos verificados: {new Intl.NumberFormat("es-DO",{style:"currency",currency:"DOP"}).format(paidAmount)}</p>}
      </div>
      {amountDue <= 0 ? <p className="mt-5 rounded-xl bg-[#edf6e9] p-4 text-sm font-medium text-[#286846]">No hay balance pendiente registrado. Contacta al negocio si necesitas confirmar algún detalle.</p> : <div className="mt-6 grid gap-4">
        {settings?.accepts_transfer && <section className="rounded-2xl border border-[#e3eae2] p-4"><h2 className="font-semibold text-[#294a37]">Transferencia bancaria</h2>{settings.bank_instructions ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#52675a]">{settings.bank_instructions}</p> : <p className="mt-2 text-sm text-[#77857c]">Contacta al negocio para recibir los datos bancarios.</p>}</section>}
        {settings?.accepts_cash && <section className="rounded-2xl border border-[#e3eae2] p-4"><h2 className="font-semibold text-[#294a37]">Efectivo</h2><p className="mt-2 text-sm text-[#52675a]">Puedes pagar directamente en el establecimiento.</p></section>}
        {!settings?.accepts_cash && !settings?.accepts_transfer && <p className="text-sm text-[#77857c]">Contacta al negocio para conocer los métodos de pago disponibles.</p>}
      </div>}
      {business.phone && <p className="mt-5 text-sm text-[#52675a]">Contacto del negocio: {business.phone}</p>}
      <div className="mt-6 flex gap-2 rounded-xl bg-[#f5f8f3] p-3 text-xs leading-5 text-[#718077]"><Info size={16} className="mt-0.5 shrink-0"/>Este enlace solo muestra información de pago. No permite modificar ni cancelar tu cita. Los pagos deben confirmarse directamente con el negocio.</div>
      <p className="mt-5 flex items-center gap-2 text-center text-xs text-[#89948c]"><Clock3 size={13}/>Enlace temporal y privado.</p>
    </Card>
  </div></main>;
}
