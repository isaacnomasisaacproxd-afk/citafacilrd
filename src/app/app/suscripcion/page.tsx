import { CheckCircle2, CreditCard, ShieldCheck } from "lucide-react";
import { RenewalTerms } from "@/components/billing/renewal-terms";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { MONTH_OPTIONS, formatUsd, planHighlights, sortPlans, toPlan, totalUsd } from "@/lib/billing/plans";
import type { LooseRpc } from "@/lib/billing/finalize";
import { paypalConfigured } from "@/lib/billing/paypal";
import { reportBankTransferAction, startPaypalCheckoutAction } from "@/lib/actions/subscription";
import { formatDop, isValidTimezone } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type PlanState = {
  plan_code?: string;
  plan_name?: string;
  state?: "active" | "expiring" | "grace" | "restricted";
  period_end?: string | null;
  grace_until?: string | null;
};

const STATE_LABEL: Record<string, string> = {
  active: "Al día",
  expiring: "Por vencer",
  grace: "En periodo de gracia",
  restricted: "Vencido (límites del plan Gratis)",
};

const NOTICES: Record<string, { tone: "ok" | "warn"; text: string }> = {
  "pago:ok": { tone: "ok", text: "¡Pago recibido! Tu plan ya está activo." },
  "pago:pendiente": { tone: "warn", text: "Tu pago está en revisión por PayPal. Se activará automáticamente cuando se complete." },
  "pago:cancelado": { tone: "warn", text: "Cancelaste el pago en PayPal. No se hizo ningún cobro." },
  "pago:reportado": { tone: "ok", text: "Recibimos tu transferencia. La verificaremos y activaremos tu plan." },
  "error:config": { tone: "warn", text: "El cobro con PayPal todavía no está habilitado en esta plataforma." },
  "error:permiso": { tone: "warn", text: "Solo el propietario o administrador del negocio puede cambiar el plan." },
  "error:plan": { tone: "warn", text: "Ese plan no está disponible para pago." },
  "error:datos": { tone: "warn", text: "Revisa los datos e inténtalo de nuevo." },
  "error:paypal": { tone: "warn", text: "No pudimos completar el pago con PayPal. Si te cobraron, escríbenos con el código de referencia." },
  "error:paypal_credenciales": { tone: "warn", text: "PayPal rechazó las credenciales de la plataforma. El pago no llegó a iniciarse; contacta al equipo de CitaFácil RD para corregir la conexión." },
  "error:paypal_entorno": { tone: "warn", text: "La configuración del entorno PayPal no es válida. No se inició ningún cobro." },
  "error:paypal_cuenta": { tone: "warn", text: "La cuenta de PayPal que recibe los pagos tiene una restricción. No se realizó el cobro; contacta al equipo de CitaFácilRD." },
  "error:rechazado": { tone: "warn", text: "Recibimos tu pago, pero no pudimos activarlo automáticamente. Escríbenos con el código de referencia." },
  "error:activacion": { tone: "warn", text: "Tu pago se recibió y se activará en unos minutos. Si no ocurre, escríbenos con el código de referencia." },
  "error:pendientes": { tone: "warn", text: "Ya tienes varias transferencias pendientes de verificación." },
  "error:transferencia": { tone: "warn", text: "No se pudo registrar la transferencia. Inténtalo de nuevo." },
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

const inputClass = "min-h-11 w-full rounded-xl border border-[#d8e3d9] bg-white px-3 text-sm text-[#173b31]";

export default async function SubscriptionPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { business, supabase } = await getCurrentBusiness();
  const zone = isValidTimezone(business.timezone) ? business.timezone : "America/Santo_Domingo";
  const day = new Intl.DateTimeFormat("es-DO", { dateStyle: "long", timeZone: zone });

  const { data: planRows } = await supabase
    .from("subscription_plans")
    .select("id,code,name,price_dop,price_usd,max_employees,max_appointments_month,features")
    .eq("active", true);
  const plans = sortPlans((planRows ?? []).map(toPlan));
  const paidPlans = plans.filter((plan) => (plan.priceUsd ?? 0) > 0);
  const planById = new Map(plans.map((plan) => [plan.id, plan]));

  let current: PlanState | null = null;
  let planLoadError = false;
  let bankInstructions: string | null = null;
  try {
    const admin = createAdminClient();
    const loose = admin as unknown as LooseRpc;
    const { data, error } = await loose.rpc("business_plan", { p_business: business.id });
    if (error || !data || typeof data !== "object") {
      planLoadError = true;
    } else {
      current = data as PlanState;
    }
    const { data: settings } = await admin.from("platform_settings").select("bank_instructions").eq("id", true).maybeSingle();
    bankInstructions = settings?.bank_instructions?.trim() || null;
  } catch {
    current = null;
    planLoadError = true;
  }

  const { data: payments } = await supabase
    .from("subscription_payments")
    .select("id,plan_id,months,currency,amount,provider,provider_ref,status,reference,created_at,provider_fee,net_amount,fee_source,period_start,period_end")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(12);

  const noticeKey = params.pago ? `pago:${first(params.pago)}` : params.error ? `error:${first(params.error)}` : "";
  const notice = NOTICES[noticeKey];
  const ref = first(params.ref).replace(/[^A-Za-z0-9:_|.-]/g, "").slice(0, 80);
  const enabled = paypalConfigured();
  const state = planLoadError ? "unknown" : current?.state ?? "active";

  return (
    <div className="grid gap-6">
      <div>
        <p className="section-eyebrow">Membresía</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Suscripción</h1>
        <p className="mt-2 text-sm text-[#78867c]">Consulta tu plan, renueva o mejora tu membresía mensual.</p>
      </div>

      {notice && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${notice.tone === "ok" ? "bg-[#e9f5e4] text-[#1e6045]" : "bg-[#fdf2e3] text-[#7a4b0c]"}`}>
          {notice.text}
          {ref && notice.tone === "warn" ? ` Código de referencia: ${ref}.` : ""}
        </p>
      )}

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <ShieldCheck className="text-[#2f7a57]" size={22} />
          <div>
            <p className="text-sm text-[#78867c]">Plan actual</p>
            <p className="text-xl font-semibold">{planLoadError ? "No disponible" : current?.plan_name ?? "Gratis"}</p>
          </div>
          <span className="ml-auto rounded-full bg-[#edf4ed] px-3 py-1 text-xs font-semibold text-[#2f6b4d]">{planLoadError ? "No verificado" : STATE_LABEL[state] ?? "Al día"}</span>
        </div>
        {planLoadError && (
          <p role="alert" className="mt-3 rounded-xl bg-[#fdf2e3] px-3 py-2 text-sm text-[#7a4b0c]">
            No pudimos verificar tu plan en este momento. Tus beneficios no han sido modificados; recarga la página o inténtalo más tarde.
          </p>
        )}
        {!planLoadError && current?.period_end && (
          <p className="mt-3 text-sm text-[#5b7063]">
            Vence el <strong>{day.format(new Date(current.period_end))}</strong>
            {state === "grace" && current.grace_until ? `. Gracia hasta el ${day.format(new Date(current.grace_until))}.` : "."}
          </p>
        )}
      </Card>

      {!enabled && (
        <p className="rounded-xl bg-[#fdf2e3] px-4 py-3 text-sm text-[#7a4b0c]">El cobro con PayPal se activará en cuanto se complete la configuración de la plataforma.</p>
      )}

      <div>
        <h2 className="text-lg font-semibold">Elige tu plan</h2>
        <p className="mt-1 text-sm text-[#78867c]">Pagas en dólares (USD) con PayPal. Puedes pagar 1, 3, 6 o 12 meses por adelantado.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {paidPlans.map((plan) => (
            <Card key={plan.id} className="flex flex-col p-5">
              <h3 className="text-base font-semibold">{plan.name}</h3>
              <p className="mt-2 text-3xl font-semibold tracking-tight">{formatUsd(plan.priceUsd ?? 0)}<span className="text-sm font-normal text-[#78867c]"> / mes</span></p>
              <ul className="mt-4 grid flex-1 gap-2 text-sm text-[#40594c]">
                {planHighlights(plan).map((item) => (
                  <li key={item} className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#2f7a57]" />{item}</li>
                ))}
              </ul>
              <form action={startPaypalCheckoutAction} className="mt-5 grid gap-3">
                <input type="hidden" name="businessId" value={business.id} />
                <input type="hidden" name="planId" value={plan.id} />
                <label className="grid gap-1.5 text-xs font-semibold text-[#345c4a]">
                  Duración
                  <select name="months" defaultValue="1" className={inputClass}>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m} {m === 1 ? "mes" : "meses"} · {formatUsd(totalUsd(plan, m))}</option>
                    ))}
                  </select>
                </label>
                <Button type="submit" disabled={!enabled}><CreditCard size={16} />Pagar con PayPal</Button>
                <RenewalTerms compact />
              </form>
            </Card>
          ))}
        </div>
      </div>

      <RenewalTerms />

      {bankInstructions && paidPlans.length > 0 && (
        <Card className="p-5">
          <h2 className="text-lg font-semibold">Pagar por transferencia bancaria</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-[#40594c]">{bankInstructions}</p>
          <form action={reportBankTransferAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="businessId" value={business.id} />
            <label className="grid gap-1.5 text-xs font-semibold text-[#345c4a]">
              Plan
              <select name="planId" className={inputClass}>
                {paidPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {formatDop(plan.priceDop ?? 0)} / mes</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-[#345c4a]">
              Duración
              <select name="months" defaultValue="1" className={inputClass}>
                {MONTH_OPTIONS.map((m) => <option key={m} value={m}>{m} {m === 1 ? "mes" : "meses"}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-[#345c4a] sm:col-span-2">
              Número de referencia de la transferencia
              <input name="reference" required minLength={4} maxLength={100} className={inputClass} />
            </label>
            <div className="sm:col-span-2"><Button type="submit" variant="secondary">Reportar transferencia</Button></div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-[#edf1ec] px-5 py-4"><h2 className="font-semibold">Historial de pagos</h2></div>
        {payments && payments.length > 0 ? (
          <div className="divide-y divide-[#edf1ec]">
            {payments.map((payment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <div>
                  <p className="font-semibold text-[#294a37]">{planById.get(payment.plan_id)?.name ?? "Plan"} · {payment.months} {payment.months === 1 ? "mes" : "meses"}</p>
                  <p className="text-xs text-[#78867c]">{day.format(new Date(payment.created_at))} · {payment.provider === "paypal" ? "PayPal" : "Transferencia"}</p>
                  {payment.provider_ref && <p className="text-xs text-[#78867c]">ID de transacción: {payment.provider_ref}</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold">{payment.currency === "USD" ? formatUsd(Number(payment.amount)) : formatDop(Number(payment.amount))}</p>
                  <p className="text-xs text-[#78867c]">{payment.status === "verified" ? "Confirmado" : payment.status === "pending" ? "En verificación" : payment.status === "refunded" ? "Reembolsado" : "Rechazado"}</p>
                  {payment.currency === "USD" && payment.provider === "paypal" && payment.provider_fee !== null && (
                    <p className="mt-1 text-xs text-[#78867c]">
                      Comisión {formatUsd(Number(payment.provider_fee))} · {payment.fee_source === "provider_reported" ? "real de PayPal" : "estimada"}
                    </p>
                  )}
                  {payment.currency === "USD" && payment.provider === "paypal" && payment.net_amount !== null && (
                    <p className="text-xs font-medium text-[#2f6b4d]">Neto {formatUsd(Number(payment.net_amount))}</p>
                  )}
                  {payment.period_end && (
                    <p className="text-xs text-[#78867c]">Cobertura hasta {day.format(new Date(payment.period_end))}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-[#849087]">Todavía no hay pagos de membresía.</p>
        )}
      </Card>
    </div>
  );
}
