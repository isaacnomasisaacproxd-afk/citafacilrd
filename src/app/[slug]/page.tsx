/* eslint-disable @next/next/no-img-element */
import { TrackStep } from "@/features/metrics/track-step";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin, Phone, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PublicBusinessChatbot } from "@/components/public-business-chatbot";
import { QuickAssistant } from "@/components/quick-assistant";
import { BrandMark } from "@/components/brand-mark";
import { ShareLink } from "@/components/share-link";
import { FavoriteButton } from "@/features/favorites/button";
import { getMedia } from "@/features/media/data";
import { average, getReviews, stars } from "@/features/reviews/data";
import { getPageSettings } from "@/features/page-settings/data";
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
  const { data: business } = await supabase.from("businesses").select("id,name,slug,category,description,address,phone,whatsapp,timezone,tagline,brand_color,maps_url").eq("slug", slug).eq("status", "active").maybeSingle();
  if (!business) notFound();
  const { data: services } = await supabase.from("services").select("id,name,description,price,duration_minutes").eq("business_id", business.id).eq("active", true).order("name");
  const hasServices = (services?.length ?? 0) > 0;
  const { settings } = await getPageSettings(business.id);
  const media = await getMedia([business.id]);
  const logo = media.find((item) => item.kind === "logo")?.url;
  const cover = media.find((item) => item.kind === "cover")?.url;
  const gallery = media.filter((item) => item.kind === "gallery");
  const reviews = (await getReviews([business.id])) ?? [];
  const { data: session } = await supabase.auth.getUser();
  const favorites: unknown = session.user?.user_metadata?.favorites;
  const light = settings?.cover_style === "claro";
  const accent = settings?.accent ?? "#F59E7B";
  // Texto legible sobre cualquier color elegido.
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16));
  const accentText = r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#06222a" : "#ffffff";
  const whatsapp = (business.whatsapp ?? "").replace(/\D/g, "");
  const aiEnabled = process.env.OPENAI_CHATBOT_BILLING_APPROVED === "true" && (process.env.OPENAI_CHATBOT_ENABLED === "true" || process.env.OPENAI_CHATBOT_ENABLED_PUBLIC === "true");
  const answers = [
    { question: "Servicios y precios", answer: hasServices ? services!.map((s) => `${s.name}: ${formatDop(s.price)}, ${s.duration_minutes} min`).join("\n") : "El catálogo todavía se está preparando." },
    { question: "¿Cómo reservo?", answer: "Elige un servicio, el día y la hora, y deja tus datos.", href: hasServices ? `/${business.slug}/reservar` : undefined, linkText: "Reservar" },
    { question: "¿Dónde están?", answer: business.address ?? "El negocio no ha publicado su dirección." },
    { question: "Contacto", answer: business.phone ?? business.whatsapp ?? "El negocio no ha publicado un teléfono." },
  ];
  // Datos para buscadores. Se escapa "<" para que un texto no pueda cerrar la etiqueta.
  const structured = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: business.name,
    url: `https://citafacilrd.com/${business.slug}`,
    address: business.address ? { "@type": "PostalAddress", streetAddress: business.address, addressCountry: "DO" } : undefined,
    telephone: business.phone ?? undefined,
    makesOffer: (services ?? []).map((s) => ({ "@type": "Offer", price: s.price, priceCurrency: "DOP", itemOffered: { "@type": "Service", name: s.name } })),
  }).replace(/</g, "\\u003c");
  const pill = "rounded-full border border-current px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5";

  return <main className="pb-24 sm:pb-0 min-h-screen bg-[#F5F8FA]">
    <TrackStep step="business" slug={business.slug} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structured }} />
    <header className="border-b border-[#D5E3E6] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><BrandMark compact /><span className="rounded-full bg-[#F5F8FA] px-3 py-1.5 text-xs font-medium text-[#3D6770]">Reserva directa</span></div></header>
    {settings?.announcement && <p className="px-5 py-3 text-center text-sm font-semibold" style={{ background: accent, color: accentText }}>{settings.announcement}</p>}
    {cover && <img src={cover} alt={`Portada de ${business.name}`} className="h-48 w-full object-cover sm:h-80" />}
    <section className={`relative overflow-hidden ${light ? "bg-[#d5e3e6] text-[#0F3D47] [&_h1]:text-[#0F3D47] [&_p]:!text-[#0F3D47] [&_span]:text-[#0F3D47] [&_a]:text-[#0F3D47]" : "bg-[#0F3D47] text-white"} ${settings?.cover_style === "aurora" ? "cover-aurora" : ""}`}><div className="absolute inset-0 opacity-25" style={{ background: `radial-gradient(circle at 80% 10%, ${business.brand_color ?? "#7F9EA5"}, transparent 34%)` }} /><div className="relative mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:py-20 lg:grid-cols-[1fr_auto] lg:items-end"><div><p className="text-sm font-semibold text-[#F59E7B]">{business.category}</p>{logo && <img src={logo} alt={`Logo de ${business.name}`} className="mb-4 size-20 rounded-2xl border-4 border-white object-cover shadow-lg" />}<h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">{business.name}</h1><p className="mt-4 max-w-2xl text-lg leading-8 text-white/75">{business.tagline ?? business.description ?? "Elige el servicio y encuentra el horario que mejor te convenga."}</p><div className="mt-6 flex flex-wrap gap-4 text-sm text-white/75">{business.address && <span className="flex items-center gap-2"><MapPin size={16} />{business.address}</span>}{business.phone && <a href={`tel:${business.phone}`} className="flex items-center gap-2 hover:text-white"><Phone size={16} />{business.phone}</a>}</div></div>{hasServices && <ButtonLink href={`/${business.slug}/reservar`} className="rounded-full px-6" style={{ background: accent, color: accentText }}>{settings?.button_label ?? "Reservar ahora"} <ArrowRight size={17} /></ButtonLink>}</div></section>
    <div className="mx-auto flex max-w-6xl flex-wrap gap-2 px-5 pt-6 text-[#0F3D47]">
      {whatsapp.length >= 10 && <a className={pill} href={`https://wa.me/${whatsapp.length === 10 ? "1" : ""}${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a>}
      {business.maps_url?.startsWith("https://") && <a className={pill} href={business.maps_url} target="_blank" rel="noreferrer">Cómo llegar</a>}
      {settings?.instagram && <a className={pill} href={`https://instagram.com/${settings.instagram}`} target="_blank" rel="noreferrer">Instagram</a>}
      <ShareLink path={`/${business.slug}`} name={business.name} />
      {session.user ? <FavoriteButton slug={business.slug} initial={Array.isArray(favorites) && favorites.includes(business.slug)} /> : <Link href="/login" className={pill}>Entra para guardar</Link>}
    </div>
    {gallery.length > 0 && <section aria-label="Galería" className="mx-auto max-w-6xl px-5 pt-8"><div className="flex snap-x gap-3 overflow-x-auto pb-3">{gallery.map((item, i) => <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="shrink-0 snap-start"><img src={item.url} alt={`Foto ${i + 1} de ${business.name}`} loading="lazy" className="h-48 w-64 rounded-2xl object-cover transition hover:scale-[1.03]" /></a>)}</div></section>}
    <section className="mx-auto max-w-6xl px-5 py-12 sm:py-16"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow">Servicios</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#0F3D47]">Encuentra lo que necesitas</h2></div><p className="text-sm text-[#3D6770]">Precios en pesos dominicanos</p></div>{hasServices ? <div className="mt-7 grid gap-4 md:grid-cols-2">{services!.map((service) => <Card key={service.id} className="rounded-2xl p-5"><div className="flex items-start justify-between gap-4"><div><h3 className="font-semibold text-[#0F3D47]">{service.name}</h3><p className="mt-1 text-sm text-[#3D6770]">{service.duration_minutes} minutos</p>{service.description && <p className="mt-3 text-sm leading-6 text-[#3D6770]">{service.description}</p>}</div><Sparkles size={19} className="shrink-0 text-[#3D6770]" /></div><div className="mt-5 flex items-center justify-between border-t border-[#F5F8FA] pt-4"><span className="text-lg font-semibold text-[#0F3D47]">{formatDop(service.price)}</span><Link href={`/${business.slug}/reservar?service=${service.id}`} className="text-sm font-semibold text-[#0F3D47] hover:underline">Elegir servicio</Link></div></Card>)}</div> : <Card className="mt-7 rounded-2xl p-6 text-sm text-[#3D6770]">Este negocio está preparando su catálogo de servicios. Vuelve pronto.</Card>}</section>
    {reviews.length > 0 && <section aria-labelledby="opiniones" className="mx-auto max-w-6xl px-5 py-12 text-[#0F3D47]">
      <h2 id="opiniones" className="text-4xl">Opiniones <span className="text-2xl">★ {average(reviews)} ({reviews.length})</span></h2>
      <p className="mt-1 text-sm text-[#3D6770]">De clientes con una cita completada.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">{reviews.slice(0, 6).map((r) => <article key={r.id} className="rounded-2xl border border-[#D5E3E6] bg-white p-5">
        <p className="text-[#c9653f]" aria-label={`${r.rating} de 5`}>{stars(r.rating)}</p><p className="text-sm font-semibold">{r.author_name}</p>
        {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
        {r.reply && <p className="mt-3 border-l-4 border-[#F59E7B] pl-3 text-sm text-[#3D6770]"><b>{business.name}:</b> {r.reply}</p>}
      </article>)}</div>
    </section>}
    <footer className="border-t border-[#D5E3E6] bg-white px-5 py-6 text-center text-xs text-[#4D737C]">Reservas en línea con CitaFácilRD · {business.timezone.replaceAll("_", " ")}</footer>
    {aiEnabled ? <PublicBusinessChatbot businessSlug={business.slug} businessName={business.name} /> : <QuickAssistant className="bottom-4" title={`Asistente de ${business.name}`} answers={answers} />}
    {hasServices && <nav aria-label="Acciones rápidas" className="float-bar fixed bottom-4 left-4 right-24 z-30 flex gap-2 rounded-full border border-[#D5E3E6] bg-white/90 p-1.5 shadow-xl backdrop-blur sm:hidden">
      <Link href={`/${business.slug}/reservar`} className="flex-1 rounded-full px-4 py-2.5 text-center text-sm font-semibold" style={{ background: accent, color: accentText }}>{settings?.button_label ?? "Reservar"}</Link>
      {whatsapp.length >= 10 && <a href={`https://wa.me/${whatsapp.length === 10 ? "1" : ""}${whatsapp}`} target="_blank" rel="noreferrer" className="rounded-full border border-[#0F3D47] px-4 py-2.5 text-sm font-semibold text-[#0F3D47]">WhatsApp</a>}
    </nav>}
  </main>;
}
