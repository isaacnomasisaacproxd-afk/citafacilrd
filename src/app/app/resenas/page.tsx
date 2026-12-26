import type { Metadata } from "next";
import { headers } from "next/headers";
import { Card } from "@/components/ui/card";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { average, getReviews, reviewDb, stars } from "@/features/reviews/data";
import { ReplyForm } from "@/features/reviews/forms";
import { requireBusinessManager } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Reseñas" };
export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const { business } = await getCurrentBusiness();
  await requireBusinessManager(business.id);
  const reviews = await getReviews([business.id]);
  if (!reviews) return <Card className="rounded-2xl p-6 text-sm">Las reseñas todavía no están activadas.</Card>;

  // Clientes atendidos en los últimos 30 días que aún no han opinado.
  const since = new Date(new Date().getTime() - 30 * 86400000).toISOString();
  const { data } = await reviewDb().from("appointments").select("id,access_token,service_name,customers(name,phone)").eq("business_id", business.id).eq("status", "completed").gte("starts_at", since).order("starts_at", { ascending: false }).limit(20);
  const done = new Set(reviews.map((r) => r.appointment_id));
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${h.get("host")}`;
  type Row = { id: string; access_token: string; service_name: string; customers: { name: string; phone: string } | null };
  const pending = ((data ?? []) as Row[]).filter((a) => !done.has(a.id) && a.customers);

  return (
    <div className="grid gap-6">
      <div><h1 className="text-3xl">Reseñas</h1><p className="mt-2 text-sm text-[#3D6770]">{reviews.length ? `${average(reviews)} de 5 en ${reviews.length} ${reviews.length === 1 ? "reseña" : "reseñas"}` : "Todavía no tienes reseñas."}</p></div>
      {pending.length > 0 && (
        <Card className="rounded-2xl p-5">
          <h2 className="text-2xl">Pide una reseña</h2>
          <ul className="mt-3 divide-y divide-[#D5E3E6]">
            {pending.map((a) => {
              const digits = a.customers!.phone.replace(/\D/g, "");
              const text = `Hola ${a.customers!.name}, gracias por visitar ${business.name}. ¿Nos dejas tu opinión? ${origin.replace(/\/$/, "")}/reserva/${a.access_token}`;
              return <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span><b>{a.customers!.name}</b>, {a.service_name}</span><a className="rounded-full bg-[#F59E7B] px-4 py-2 font-semibold text-[#0F3D47]" target="_blank" rel="noreferrer" href={`https://wa.me/${digits.length === 10 ? "1" : ""}${digits}?text=${encodeURIComponent(text)}`}>Pedir por WhatsApp</a></li>;
            })}
          </ul>
        </Card>
      )}
      {reviews.map((r) => (
        <Card key={r.id} className="rounded-2xl p-5">
          <p className="text-[#c9653f]" aria-label={`${r.rating} de 5`}>{stars(r.rating)}</p>
          <p className="text-sm font-semibold">{r.author_name}</p>
          {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
          <ReplyForm businessId={business.id} reviewId={r.id} reply={r.reply} />
        </Card>
      ))}
    </div>
  );
}
