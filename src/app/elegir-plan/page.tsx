import { redirect } from "next/navigation";
import { Check, CreditCard } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { chooseFreePlanAction } from "@/lib/actions/plan-choice";
import { startPaypalCheckoutAction } from "@/lib/actions/subscription";
import type { LooseRpc } from "@/lib/billing/finalize";
import { paypalConfigured } from "@/lib/billing/paypal";
import { MONTH_OPTIONS, formatUsd, planHighlights, sortPlans, toPlan, totalUsd } from "@/lib/billing/plans";
import { RenewalTerms } from "@/components/billing/renewal-terms";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const NOTICES: Record<string, string> = {
  "error:datos": "Revisa los datos e inténtalo de nuevo.",
  "error:gratis": "No pudimos activar el plan Gratis. Inténtalo otra vez.",
  "error:config": "El cobro con PayPal todavía no está habilitado en esta plataforma.",
  "error:permiso": "Solo el propietario o administrador del negocio puede elegir el plan.",
  "error:plan": "Ese plan no está disponible para pago.",
  "error:paypal": "No pudimos iniciar el pago con PayPal. Inténtalo de nuevo en unos minutos.",
  "error:paypal_cuenta": "La cuenta de PayPal que recibe los pagos tiene una restricción. No se realizó el cobro; contacta al equipo de CitaFácilRD.",
  "pago:cancelado": "Cancelaste el pago en PayPal. No se hizo ningún cobro.",
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

const inputClass = "min-h-11 w-full rounded-xl border border-[#d8e3d9] bg-white px-3 text-sm text-[#173b31]";

export default async function ChoosePlanPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { business, supabase } = await getCurrentBusiness();

  let needsChoice = false;
  try {
    const admin = createAdminClient() as unknown as LooseRpc;
    const { data } = await admin.rpc("business_needs_plan_choice", { p_business: business.id });
    needsChoice = data === true;
  } catch {
    needsChoice = false;
  }
  if (!needsChoice) redirect("/app");

  const { data: rows } = await supabase
    .from("subscription_plans")
    .select("id,code,name,price_dop,price_usd,max_employees,max_appointments_month,features")
    .eq("active", true);
  const plans = sortPlans((rows ?? []).map(toPlan));
  const enabled = paypalConfigured();
  const noticeKey = params.error ? `error:${first(params.error)}` : params.pago ? `pago:${first(params.pago)}` : "";
  const notice = NOTICES[noticeKey];
  const ref = first(params.ref).replace(/[^A-Za-z0-9:_|.-]/g, "").slice(0, 80);

  return (
    <main className="min-h-screen bg-[#f7f8f4] text-[#173b31]">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 py-5 sm:px-8">
        <BrandMark />
        <span className="max-w-[50%] truncate text-sm text-[#78867c]">{business.name}</span>
      </header>

      <section className="mx-auto w-full max-w-[1200px] px-5 pb-4 pt-6 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6a876c]">Último paso</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight">Elige el plan de tu negocio</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[#687a70]">
          Empieza gratis o activa un plan de pago con PayPal. Tu plan vence cada día 29: te avisamos el 27 y el 28, y si no renuevas, el 29 tu negocio vuelve al plan Gratis.
        </p>
        {notice && <p role="status" className="mt-5 rounded-xl bg-[#fdf2e3] px-4 py-3 text-sm text-[#7a4b0c]">{notice}{ref ? ` Código de referencia: ${ref}.` : ""}</p>}
        {!enabled && <p className="mt-5 rounded-xl bg-[#fdf2e3] px-4 py-3 text-sm text-[#7a4b0c]">El cobro con PayPal se activará en cuanto se complete la configuración. Mientras tanto puedes continuar con el plan Gratis.</p>}
      </section>

      <section className="mx-auto grid w-full max-w-[1200px] gap-4 px-5 py-6 sm:grid-cols-2 sm:px-8 lg:grid-cols-4" aria-label="Planes disponibles">
        {plans.map((plan) => {
          const free = !plan.priceUsd || plan.priceUsd <= 0;
          return (
            <article key={plan.id} className="flex flex-col rounded-3xl border border-[#e3eae2] bg-white p-6 shadow-[0_16px_40px_-32px_rgba(24,63,47,.32)]">
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight">{free ? "Gratis" : formatUsd(plan.priceUsd ?? 0)}</span>
                {!free && <span className="text-sm text-[#78867c]">/ mes</span>}
              </p>
              <ul className="mt-5 grid flex-1 gap-2.5 text-sm text-[#40594c]">
                {planHighlights(plan).map((item) => (
                  <li key={item} className="flex gap-2.5"><Check size={16} className="mt-0.5 shrink-0 text-[#2f7a57]" />{item}</li>
                ))}
              </ul>
              {free ? (
                <form action={chooseFreePlanAction} className="mt-6">
                  <input type="hidden" name="businessId" value={business.id} />
                  <Button type="submit" variant="secondary" className="w-full">Continuar con Gratis</Button>
                </form>
              ) : (
                <form action={startPaypalCheckoutAction} className="mt-6 grid gap-3">
                  <input type="hidden" name="businessId" value={business.id} />
                  <input type="hidden" name="planId" value={plan.id} />
                  <input type="hidden" name="back" value="elegir" />
                  <select name="months" defaultValue="1" aria-label="Duración" className={inputClass}>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m} {m === 1 ? "mes" : "meses"} · {formatUsd(totalUsd(plan, m))}</option>
                    ))}
                  </select>
                  <Button type="submit" disabled={!enabled}><CreditCard size={16} />Pagar con PayPal</Button>
                  <RenewalTerms compact />
                </form>
              )}
            </article>
          );
        })}
      </section>

      <div className="mx-auto w-full max-w-[1200px] px-5 pb-12 sm:px-8">
        <RenewalTerms />
      </div>
    </main>
  );
}
