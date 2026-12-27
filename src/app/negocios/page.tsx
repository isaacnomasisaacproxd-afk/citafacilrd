/* eslint-disable @next/next/no-img-element */
import { TrackStep } from "@/features/metrics/track-step";
import { getLocations } from "@/features/location/data";
import { average, getReviews } from "@/features/reviews/data";
import { getMedia } from "@/features/media/data";
import { Tutorial } from "@/components/tutorial";
import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Search } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Buscar negocios",
  description: "Encuentra negocios en CitaFácilRD y reserva tu cita en línea.",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string; categoria?: string; ciudad?: string; sector?: string }>;

function cleanTerm(value: string | undefined, max = 60): string {
  return (value ?? "").replace(/[%,()*"'\\_:;<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function safeColor(value: string | null): string {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#0F3D47";
}

export default async function BusinessDirectoryPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const term = cleanTerm(params.q);
  const category = cleanTerm(params.categoria, 80);
  const locations = (await getLocations()) ?? [];
  const cities = Array.from(new Set(locations.map((item) => item.city))).sort((a, b) => a.localeCompare(b, "es"));
  const city = cities.includes(params.ciudad ?? "") ? params.ciudad! : "";
  const sectors = Array.from(new Set(locations.filter((item) => item.city === city && item.sector).map((item) => item.sector!))).sort((a, b) => a.localeCompare(b, "es"));
  const sector = sectors.includes(params.sector ?? "") ? params.sector! : "";
  const where = (id: string) => locations.find((item) => item.business_id === id);
  // Enlace que cambia una categoría sin perder la búsqueda ni la zona.
  const withCategory = (value: string) => `/negocios?${new URLSearchParams(Object.entries({ q: term, categoria: value, ciudad: city, sector }).filter(([, v]) => v))}`;
  const user = await getCurrentUser();
  const supabase = await createClient();

  let query = supabase
    .from("businesses")
    .select("id,name,slug,category,tagline,description,address,brand_color")
    .eq("status", "active")
    .order("name")
    .limit(40);
  if (term) {
    const pattern = `%${term}%`;
    query = query.or(`name.ilike.${pattern},category.ilike.${pattern},tagline.ilike.${pattern},address.ilike.${pattern},description.ilike.${pattern}`);
  }
  if (category) query = query.eq("category", category);
  if (city) query = query.in("id", locations.filter((item) => item.city === city && (!sector || item.sector === sector)).map((item) => item.business_id));
  const { data: businesses } = await query;

  const { data: categoryRows } = await supabase.from("businesses").select("category").eq("status", "active").limit(300);
  const categories = Array.from(new Set((categoryRows ?? []).map((row) => (row.category ?? "").trim()).filter(Boolean))).sort().slice(0, 12);
  const media = await getMedia((businesses ?? []).map((business) => business.id));
  const reviews = (await getReviews((businesses ?? []).map((business) => business.id))) ?? [];
  const rating = (id: string) => reviews.filter((r) => r.business_id === id);
  const photo = (id: string, kind: string) => media.find((item) => item.business_id === id && item.kind === kind)?.url;
  // Primero los negocios con fotos; el resto conserva el orden por nombre.
  const list = [...(businesses ?? [])].sort((a, b) => Number(media.some((item) => item.business_id === b.id)) - Number(media.some((item) => item.business_id === a.id)));

  return (
    <main className="min-h-screen bg-[#F5F8FA] text-[#0F3D47]">
      <div className="band">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 py-5 sm:px-8">
        <BrandMark />
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/planes" className="hidden px-3 py-2 text-sm font-semibold text-[#0F3D47] hover:text-[#0F3D47] sm:inline-flex">Planes</Link>
          {user ? (
            <ButtonLink href="/cuenta">Mi cuenta</ButtonLink>
          ) : (
            <>
              <Link href="/login" className="whitespace-nowrap px-2 py-2 text-sm font-semibold text-[#0F3D47] hover:text-[#0F3D47]">Iniciar sesión</Link>
              <ButtonLink href="/registro?tipo=cliente">Registrarme</ButtonLink>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1200px] px-5 pb-4 pt-6 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3D6770]">Explorar</p>
        <h1 className="mt-3 max-w-2xl text-5xl leading-none [font-family:Georgia,serif]">Encuentra dónde reservar tu próxima cita</h1>
        <form action="/negocios" method="get" className="mt-6 flex max-w-3xl flex-col gap-3 sm:flex-row sm:flex-wrap" role="search">
          {category && <input type="hidden" name="categoria" value={category} />}
          <label className="relative min-w-60 flex-1">
            <span className="sr-only">Buscar negocios</span>
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3D6770]" />
            <input name="q" defaultValue={term} maxLength={60} placeholder="Nombre, tipo de servicio o dirección" className="min-h-12 w-full rounded-xl border border-[#D5E3E6] bg-white pl-10 pr-3 text-sm text-[#0F3D47]" />
          </label>
          {cities.length > 0 && <select name="ciudad" defaultValue={city} aria-label="Ciudad" className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm text-[#0F3D47]"><option value="">Todas las ciudades</option>{cities.map((item) => <option key={item}>{item}</option>)}</select>}
          {sectors.length > 0 && <select key={city} name="sector" defaultValue={sector} aria-label="Sector" className="min-h-12 rounded-xl border border-[#D5E3E6] bg-white px-3 text-sm text-[#0F3D47]"><option value="">Todos los sectores</option>{sectors.map((item) => <option key={item}>{item}</option>)}</select>}
          <button type="submit" className="button-primary min-h-12 justify-center !bg-[#F59E7B] !text-[#0F3D47]">Buscar</button>
        </form>
        {categories.length > 0 && (
          <nav className="mt-4 flex flex-wrap gap-2" aria-label="Categorías">
            <Link href={withCategory("")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${!category ? "border-[#0F3D47] bg-[#0F3D47] text-[#F5F8FA]" : "border-[#D5E3E6] bg-white text-[#3D6770]"}`}>Todos</Link>
            {categories.map((item) => (
              <Link key={item} href={withCategory(item)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${category === item ? "border-[#0F3D47] bg-[#0F3D47] text-[#F5F8FA]" : "border-[#D5E3E6] bg-white text-[#3D6770]"}`}>{item}</Link>
            ))}
          </nav>
        )}
      </section>

      </div>

      <section className="mx-auto w-full max-w-[1200px] px-5 pb-16 pt-8 sm:px-8" aria-live="polite">
        <p className="mb-4 text-sm text-[#3D6770]">{list.length === 0 ? "Sin resultados" : list.length === 1 ? "1 negocio" : `${list.length} negocios`}{term ? ` para “${term}”` : ""}</p>
        {(term || category || city) && <p className="-mt-2 mb-4"><Link href="/negocios" className="text-sm font-semibold underline">Limpiar búsqueda</Link></p>}
        {list.length === 0 ? (
          <div className="empty-state rounded-3xl border border-dashed border-[#D5E3E6] bg-white/60 px-6 py-12 text-center">
            <p className="font-semibold">No encontramos negocios con esa búsqueda.</p>
            <p className="mt-1.5 text-sm text-[#3D6770]">Prueba con otra palabra o quita los filtros.</p>
            <ButtonLink href="/negocios" variant="secondary" className="mt-5">Ver todos los negocios</ButtonLink>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((business) => (
              <article key={business.id} className="flex flex-col rounded-3xl border border-[#0F3D47]/10 bg-white p-5 transition duration-300 hover:-translate-y-1.5 hover:border-[#F59E7B] motion-reduce:transform-none shadow-[0_16px_40px_-32px_rgba(15,61,71,.32)]">
                {photo(business.id, "cover") && <img src={photo(business.id, "cover")} alt="" loading="lazy" className="-mx-5 -mt-5 mb-4 h-36 w-[calc(100%+2.5rem)] max-w-none rounded-t-3xl object-cover" />}
                <div className="flex items-center gap-3">
                  {photo(business.id, "logo") ? <img src={photo(business.id, "logo")} alt="" loading="lazy" className="size-12 shrink-0 rounded-2xl object-cover" /> : <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-lg font-semibold text-white" style={{ backgroundColor: safeColor(business.brand_color) }} aria-hidden="true">{business.name.trim().charAt(0).toUpperCase()}</span>}
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">{business.name}</h2>
                    {business.category && <p className="truncate text-xs font-medium text-[#3D6770]">{business.category}</p>}
                  </div>
                </div>
                {rating(business.id).length > 0 && <p className="mt-3 text-sm font-semibold"><span className="text-[#c9653f]">★</span> {average(rating(business.id))} <span className="font-normal text-[#4D737C]">({rating(business.id).length})</span></p>}
                {(business.tagline || business.description) && <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#3D6770]">{business.tagline || business.description}</p>}
                {where(business.id) && <p className="mt-3 text-xs font-semibold text-[#0F3D47]">{[where(business.id)!.sector, where(business.id)!.city].filter(Boolean).join(", ")}</p>}
                {business.address && <p className="mt-3 flex items-start gap-1.5 text-xs text-[#3D6770]"><MapPin size={14} className="mt-0.5 shrink-0" /><span className="line-clamp-2">{business.address}</span></p>}
                <ButtonLink href={`/${business.slug}`} className="mt-5 w-full">Ver servicios y reservar</ButtonLink>
              </article>
            ))}
          </div>
        )}
      </section>
      <Tutorial audience="cliente" />
      <TrackStep step="directory" />
    </main>
  );
}
