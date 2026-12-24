import type { Metadata } from "next";
import Link from "next/link";
import { Check, CreditCard, ShieldCheck, Clock3 } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ButtonLink } from "@/components/ui/button";
import { formatUsd, planHighlights, sortPlans, toPlan } from "@/lib/billing/plans";
import { formatDop } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Planes y precios | CitaFácilRD",
  description: "Elige el plan de CitaFácilRD que mejor se adapta a tu negocio. Pago mensual con PayPal.",
};

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("subscription_plans")
    .select("id,code,name,price_dop,price_usd,max_employees,max_appointments_month,features")
    .eq("active", true);
  const plans = sortPlans((data ?? []).map(toPlan));

  return (
    <main className="min-h-screen bg-[#F5F8FA] text-[#0F3D47]">
      <div className="band">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 py-5 sm:px-8">
        <BrandMark />
        <div className="flex items-center gap-3">
          <Link href="/login" className="hidden px-3 py-2 text-sm font-semibold text-[#0F3D47] hover:text-[#0F3D47] sm:inline-flex">Iniciar sesión</Link>
          <ButtonLink href="/registro">Crear mi negocio</ButtonLink>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1200px] px-5 pb-6 pt-8 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3D6770]">Planes y precios</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight">Empieza gratis y crece cuando lo necesites</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[#3D6770]">
          Todos los planes incluyen tu página de reservas con enlace propio. Cambia de plan en cualquier momento desde tu panel.
        </p>
      </section>
      </div>

      <section className="mx-auto grid w-full max-w-[1200px] gap-4 px-5 py-6 sm:grid-cols-2 sm:px-8 lg:grid-cols-4" aria-label="Planes disponibles">
        {plans.map((plan) => {
          const free = !plan.priceUsd || plan.priceUsd <= 0;
          return (
            <article key={plan.id} className="flex flex-col rounded-3xl border border-[#D5E3E6] bg-white p-6 shadow-[0_16px_40px_-32px_rgba(15,61,71,.32)]">
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight">{free ? "Gratis" : formatUsd(plan.priceUsd ?? 0)}</span>
                {!free && <span className="text-sm text-[#3D6770]">/ mes</span>}
              </p>
              <p className="mt-1 min-h-5 text-xs text-[#7F9EA5]">{!free && plan.priceDop ? `Referencia: ${formatDop(plan.priceDop)} al mes` : ""}</p>
              <ul className="mt-5 grid flex-1 gap-2.5 text-sm text-[#0F3D47]">
                {planHighlights(plan).map((item) => (
                  <li key={item} className="flex gap-2.5"><Check size={16} className="mt-0.5 shrink-0 text-[#0F3D47]" />{item}</li>
                ))}
              </ul>
              <ButtonLink href="/registro" variant={free ? "secondary" : "primary"} className="mt-6 w-full">
                {free ? "Empezar gratis" : `Elegir ${plan.name}`}
              </ButtonLink>
            </article>
          );
        })}
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-5 py-10 sm:px-8" aria-labelledby="como-se-paga">
        <h2 id="como-se-paga" className="text-2xl font-semibold tracking-tight">Cómo se paga la membresía</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#D5E3E6] bg-white p-5">
            <CreditCard className="text-[#0F3D47]" size={22} />
            <h3 className="mt-3 font-semibold">Pago con PayPal</h3>
            <p className="mt-1.5 text-sm leading-6 text-[#3D6770]">Pagas con tu cuenta PayPal o con tarjeta, según lo que PayPal habilite en tu país. El cobro se hace en dólares (USD).</p>
          </div>
          <div className="rounded-2xl border border-[#D5E3E6] bg-white p-5">
            <ShieldCheck className="text-[#0F3D47]" size={22} />
            <h3 className="mt-3 font-semibold">Tú decides cuándo pagar</h3>
            <p className="mt-1.5 text-sm leading-6 text-[#3D6770]">No hay cobros automáticos ni guardamos los datos de tu tarjeta. Puedes pagar 1, 3, 6 o 12 meses por adelantado.</p>
          </div>
          <div className="rounded-2xl border border-[#D5E3E6] bg-white p-5">
            <Clock3 className="text-[#0F3D47]" size={22} />
            <h3 className="mt-3 font-semibold">Vence cada día 29</h3>
            <p className="mt-1.5 text-sm leading-6 text-[#3D6770]">Tu plan se renueva cada mes con corte el día 29. Te avisamos el 27 y el 28 y, si no renuevas, el 29 tu negocio vuelve al plan Gratis.</p>
          </div>
        </div>
        <p className="mt-5 text-xs text-[#7F9EA5]">Los precios en pesos dominicanos son solo una referencia. El monto cobrado y mostrado por PayPal es el precio en dólares.</p>
      </section>
    </main>
  );
}
