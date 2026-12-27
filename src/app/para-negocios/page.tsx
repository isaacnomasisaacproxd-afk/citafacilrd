import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { ButtonLink } from "@/components/ui/button";
import { formatUsd, planHighlights, sortPlans, toPlan } from "@/lib/billing/plans";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Para negocios",
  description: "Recibe reservas en línea en tu salón, barbería o spa en República Dominicana. Empieza gratis con tu propia página de reservas.",
  alternates: { canonical: "/para-negocios" },
};

export const dynamic = "force-dynamic";

const views = [
  { title: "Tu agenda", text: "Confirma, completa o marca quién no asistió, y envía recordatorios por WhatsApp.", rows: [["9:00 · Corte", "Confirmada"], ["10:00 · Color", "Pendiente de pago"], ["12:00", "Libre"]] },
  { title: "Tu página pública", text: "Logo, fotos, servicios, precios y reseñas en un enlace para compartir.", rows: [["Corte clásico", "RD$500"], ["Color y secado", "RD$900"], ["Reservar ahora", "→"]] },
  { title: "Tus cobros", text: "Registra anticipos y pagos, y revisa los comprobantes que envían tus clientes.", rows: [["Cobrado este mes", "RD$12,400"], ["Por verificar", "RD$600"], ["Transferencia", "Verificado"]] },
];

const questions = [
  ["¿Necesito saber de tecnología?", "No. Añades tus servicios, tu equipo y tus horarios, y compartes tu enlace. El panel te guía con un tutorial."],
  ["¿Mis clientes tienen que crear una cuenta?", "No. Pueden reservar con su nombre y teléfono, y reciben un enlace privado para ver o cancelar la cita."],
  ["¿Puedo pedir anticipo?", "Sí. Puedes solicitar un depósito y revisar el comprobante antes de confirmar."],
  ["¿Cómo se paga el plan?", "Con PayPal, en dólares. No hay cobros automáticos: tú decides cuándo renovar. El corte es el día 29 y, si no renuevas, vuelves al plan Gratis."],
  ["¿Cómo consigo clientes?", "Tu negocio aparece en el directorio y tienes un enlace propio para Instagram y WhatsApp. No garantizamos una cantidad de reservas."],
];

const card = "rounded-3xl border border-[#D5E3E6] bg-white p-6";

export default async function ForBusinessPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("subscription_plans").select("id,code,name,price_dop,price_usd,max_employees,max_appointments_month,features").eq("active", true);
  const plans = sortPlans((data ?? []).map(toPlan));
  // El botón de contacto solo aparece si configuraste tu número en Vercel.
  const phone = (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP ?? "").replace(/\D/g, "");
  const contact = phone.length >= 10 ? `https://wa.me/${phone.length === 10 ? "1" : ""}${phone}?text=${encodeURIComponent("Hola, quiero información de CitaFácilRD para mi negocio.")}` : null;
  const whatsapp = contact && <a href={contact} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-current px-5 text-sm font-semibold">Escríbenos por WhatsApp</a>;

  return (
    <main className="min-h-screen bg-[#F5F8FA] text-[#0F3D47]">
      <div className="band">
        <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between gap-3 px-5 py-5">
          <BrandMark />
          <Link href="/login" className="text-sm font-semibold">Iniciar sesión</Link>
        </header>
        <section className="mx-auto w-full max-w-[1100px] px-5 pb-8 pt-8">
          <h1 className="max-w-2xl">Menos mensajes, más tiempo para atender.</h1>
          <p className="mt-5 max-w-xl text-base leading-7">Tus clientes ven los horarios libres y reservan solos, a cualquier hora.</p>
          <div className="mt-8 flex flex-wrap gap-3"><ButtonLink href="/registro">Crear mi negocio gratis</ButtonLink>{whatsapp}</div>
        </section>
      </div>

      <section className="mx-auto max-w-[1100px] px-5 py-12">
        <h2 className="text-4xl">Lo que manejas desde tu panel</h2>
        <p className="mt-2 text-sm text-[#3D6770]">Vistas de ejemplo con datos ficticios.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {views.map((view) => (
            <article key={view.title} className={card}>
              <h3 className="text-lg font-semibold">{view.title}</h3>
              <p className="mt-2 min-h-16 text-sm text-[#3D6770]">{view.text}</p>
              <div aria-hidden="true" className="mt-4 grid gap-2">{view.rows.map(([left, right]) => <p key={left} className="flex justify-between gap-3 rounded-xl bg-[#F5F8FA] px-3 py-3 text-sm"><span>{left}</span><b>{right}</b></p>)}</div>
            </article>
          ))}
        </div>
      </section>

      {plans.length > 0 && (
        <section className="mx-auto max-w-[1100px] px-5 py-8">
          <h2 className="text-4xl">Qué incluye cada plan</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <article key={plan.id} className={card}>
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                <p className="mt-2 text-3xl font-semibold">{plan.priceUsd && plan.priceUsd > 0 ? `${formatUsd(plan.priceUsd)} / mes` : "Gratis"}</p>
                <ul className="mt-4 grid gap-2 text-sm">{planHighlights(plan).map((item) => <li key={item}>✓ {item}</li>)}</ul>
              </article>
            ))}
          </div>
          <p className="mt-4"><Link href="/planes" className="text-sm font-semibold underline">Ver detalles de pago</Link></p>
        </section>
      )}

      <section className="mx-auto max-w-[800px] px-5 py-12">
        <h2 className="text-4xl">Preguntas frecuentes</h2>
        <div className="mt-6 grid gap-3">
          {questions.map(([question, answer]) => (
            <details key={question} className="rounded-2xl border border-[#D5E3E6] bg-white px-5">
              <summary className="cursor-pointer py-4 font-semibold">{question}</summary>
              <p className="pb-4 text-sm leading-6 text-[#3D6770]">{answer}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap justify-center gap-3"><ButtonLink href="/registro">Crear mi negocio gratis</ButtonLink>{whatsapp}</div>
      </section>
    </main>
  );
}
