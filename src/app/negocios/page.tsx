import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Search } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { BUSINESS_CATEGORIES, BUSINESS_CATEGORY_NAMES } from "@/lib/business-categories";

export const metadata: Metadata = {
  title: "Buscar negocios",
  description: "Encuentra negocios en CitaFácilRD y reserva tu cita en línea.",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string; categoria?: string }>;

function cleanTerm(value: string | undefined, max = 60): string {
  return (value ?? "").replace(/[%,()*"'\\_:;<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function safeColor(value: string | null): string {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#2f7a57";
}

export default async function BusinessDirectoryPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const term = cleanTerm(params.q);
  const category = cleanTerm(params.categoria, 80);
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
  const { data: businesses } = await query;

  const { data: categoryRows } = await supabase.from("businesses").select("category").eq("status", "active").limit(300);
  const categories = Array.from(new Set([...BUSINESS_CATEGORY_NAMES, ...(categoryRows ?? []).map((row) => (row.category ?? "").trim()).filter(Boolean)])).sort((a, b) => a.localeCompare(b, "es"));
  const list = businesses ?? [];

  return (
    <main className="min-h-screen bg-[#f7f8f4] text-[#173b31]">
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 py-5 sm:px-8">
        <BrandMark />
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/planes" className="hidden px-3 py-2 text-sm font-semibold text-[#345c4a] hover:text-[#17704e] sm:inline-flex">Planes</Link>
          {user ? (
            <ButtonLink href="/cuenta">Mi cuenta</ButtonLink>
          ) : (
            <>
              <Link href="/login" className="px-3 py-2 text-sm font-semibold text-[#345c4a] hover:text-[#17704e]">Iniciar sesión</Link>
              <ButtonLink href="/registro?tipo=cliente">Registrarme</ButtonLink>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1200px] px-5 pb-4 pt-6 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6a876c]">Explorar</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight">Encuentra dónde reservar tu próxima cita</h1>
        <form action="/negocios" method="get" className="mt-6 flex max-w-2xl flex-col gap-3 sm:flex-row" role="search">
          {category && <input type="hidden" name="categoria" value={category} />}
          <label className="relative flex-1">
            <span className="sr-only">Buscar negocios</span>
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7d8f84]" />
            <input name="q" defaultValue={term} maxLength={60} placeholder="Nombre, tipo de servicio o dirección" className="min-h-12 w-full rounded-xl border border-[#d8e3d9] bg-white pl-10 pr-3 text-sm text-[#173b31]" />
          </label>
          <button type="submit" className="button-primary min-h-12 justify-center">Buscar</button>
        </form>
        <nav className="mt-5 flex flex-wrap gap-2" aria-label="Categorías">
          <Link href={term ? `/negocios?q=${encodeURIComponent(term)}` : "/negocios"} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${!category ? "border-[#2f7a57] bg-[#eef6ee] text-[#1e6045]" : "border-[#dce5dc] bg-white text-[#51695b]"}`}>Todos</Link>
          {categories.map((item) => (
            <Link key={item} href={`/negocios?categoria=${encodeURIComponent(item)}${term ? `&q=${encodeURIComponent(term)}` : ""}`} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${category === item ? "border-[#2f7a57] bg-[#eef6ee] text-[#1e6045]" : "border-[#dce5dc] bg-white text-[#51695b]"}`}>{item}</Link>
          ))}
        </nav>
        {!term && !category && (
          <div className="mt-9">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6a876c]">Explora por especialidad</p><h2 className="mt-1 text-xl font-semibold tracking-tight">¿Qué tipo de negocio buscas?</h2></div>
              <p className="text-xs text-[#78867c]">Categorías disponibles para negocios de RD</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {BUSINESS_CATEGORIES.map((item) => (
                <Link key={item.name} href={`/negocios?categoria=${encodeURIComponent(item.name)}`} className="group rounded-2xl border border-[#e3eae2] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#9cbea0] hover:shadow-md">
                  <span className="grid size-11 place-items-center rounded-xl bg-[#eff5ed] text-2xl" aria-hidden="true">{item.icon}</span>
                  <h3 className="mt-3 text-sm font-semibold text-[#244d3b] group-hover:text-[#176248]">{item.name}</h3>
                  <p className="mt-1 text-xs leading-5 text-[#78867c]">{item.description}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-5 pb-16 pt-4 sm:px-8" aria-live="polite">
        <p className="mb-4 text-sm text-[#78867c]">{list.length === 0 ? "Sin resultados" : list.length === 1 ? "1 negocio" : `${list.length} negocios`}{term ? ` para “${term}”` : ""}</p>
        {list.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#d5e0d6] bg-white/60 px-6 py-12 text-center">
            <p className="font-semibold">{category ? `Todavía no hay negocios registrados en ${category}.` : "No encontramos negocios con esa búsqueda."}</p>
            <p className="mt-1.5 text-sm text-[#78867c]">{category ? "Puedes explorar otra categoría o registrar tu negocio para aparecer aquí." : "Prueba con otra palabra o quita los filtros."}</p>
            <ButtonLink href="/negocios" variant="secondary" className="mt-5">Ver todos los negocios</ButtonLink>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((business) => (
              <article key={business.id} className="flex flex-col rounded-3xl border border-[#e3eae2] bg-white p-5 shadow-[0_16px_40px_-32px_rgba(24,63,47,.32)]">
                <div className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-lg font-semibold text-white" style={{ backgroundColor: safeColor(business.brand_color) }} aria-hidden="true">{business.name.trim().charAt(0).toUpperCase()}</span>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">{business.name}</h2>
                    {business.category && <p className="truncate text-xs font-medium text-[#6a876c]">{business.category}</p>}
                  </div>
                </div>
                {(business.tagline || business.description) && <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#5b7063]">{business.tagline || business.description}</p>}
                {business.address && <p className="mt-3 flex items-start gap-1.5 text-xs text-[#78867c]"><MapPin size={14} className="mt-0.5 shrink-0" /><span className="line-clamp-2">{business.address}</span></p>}
                <ButtonLink href={`/${business.slug}`} className="mt-5 w-full">Ver servicios y reservar</ButtonLink>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
