import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin, Phone, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PublicBusinessChatbot } from "@/components/public-business-chatbot";
import { formatDop } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("name,category,description").eq("slug", slug).eq("status", "active").maybeSingle();
  return {
    title: data ? `${data.name} · Reserva en CitaFácilRD` : "Negocio no disponible | CitaFácilRD",
    description: data?.description ?? `Reserva una cita en ${data?.name ?? "este negocio"}.`,
    alternates: { canonical: `/${slug}` },
    robots: data ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function PublicBusinessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: business } = await supabase.from("businesses").select("id,name,slug,category,description,address,phone,whatsapp,timezone,tagline,brand_color").eq("slug", slug).eq("status", "active").maybeSingle();
  if (!business) notFound();
  const { data: services } = await supabase.from("services").select("id,name,description,price,duration_minutes").eq("business_id", business.id).eq("active", true).order("name");
  const hasServices = (services?.length ?? 0) > 0;

  return <main className="min-h-screen bg-[#f7f8f4]">
    <header className="border-b border-[#e6ede4] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><Link href="/" className="text-sm font-semibold tracking-tight text-[#1c6045]">CitaFácilRD</Link><span className="rounded-full bg-[#f0f6ee] px-3 py-1.5 text-xs font-medium text-[#52745a]">Reserva directa</span></div></header>
    <section className="relative overflow-hidden bg-[#173f33] text-white"><div className="absolute inset-0 opacity-25" style={{ background: `radial-gradient(circle at 80% 10%, ${business.brand_color ?? "#a5ca80"}, transparent 34%)` }} /><div className="relative mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:py-20 lg:grid-cols-[1fr_auto] lg:items-end"><div><p className="text-sm font-semibold text-[#c6e4a3]">{business.category}</p><h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">{business.name}</h1><p className="mt-4 max-w-2xl text-lg leading-8 text-white/75">{business.tagline ?? business.description ?? "Elige el servicio y encuentra el horario que mejor te convenga."}</p><div className="mt-6 flex flex-wrap gap-4 text-sm text-white/75">{business.address && <span className="flex items-center gap-2"><MapPin size={16} />{business.address}</span>}{business.phone && <a href={`tel:${business.phone}`} className="flex items-center gap-2 hover:text-white"><Phone size={16} />{business.phone}</a>}</div></div>{hasServices && <ButtonLink href={`/${business.slug}/reservar`} className="rounded-full bg-[#d1ed9b] px-6 text-[#214a37] hover:bg-[#dcf4b1]">Reservar ahora <ArrowRight size={17} /></ButtonLink>}</div></section>
    <section className="mx-auto max-w-6xl px-5 py-12 sm:py-16"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow">Servicios</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#173d31]">Encuentra lo que necesitas</h2></div><p className="text-sm text-[#78867c]">Precios en pesos dominicanos</p></div>{hasServices ? <div className="mt-7 grid gap-4 md:grid-cols-2">{services!.map((service) => <Card key={service.id} className="rounded-2xl p-5"><div className="flex items-start justify-between gap-4"><div><h3 className="font-semibold text-[#224835]">{service.name}</h3><p className="mt-1 text-sm text-[#78867c]">{service.duration_minutes} minutos</p>{service.description && <p className="mt-3 text-sm leading-6 text-[#627268]">{service.description}</p>}</div><Sparkles size={19} className="shrink-0 text-[#71916f]" /></div><div className="mt-5 flex items-center justify-between border-t border-[#edf1ec] pt-4"><span className="text-lg font-semibold text-[#1a4b37]">{formatDop(service.price)}</span><Link href={`/${business.slug}/reservar?service=${service.id}`} className="text-sm font-semibold text-[#286846] hover:underline">Elegir servicio</Link></div></Card>)}</div> : <Card className="mt-7 rounded-2xl p-6 text-sm text-[#718077]">Este negocio está preparando su catálogo de servicios. Vuelve pronto.</Card>}</section>
    <footer className="border-t border-[#e4ebe2] bg-white px-5 py-6 text-center text-xs text-[#87928a]">Reservas en línea con CitaFácilRD · {business.timezone.replaceAll("_", " ")}</footer>
    {process.env.OPENAI_CHATBOT_BILLING_APPROVED === "true" && (process.env.OPENAI_CHATBOT_ENABLED === "true" || process.env.OPENAI_CHATBOT_ENABLED_PUBLIC === "true") && <PublicBusinessChatbot businessSlug={business.slug} businessName={business.name} />}
  </main>;
}
