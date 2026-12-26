import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Search } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { signOutAction } from "@/lib/actions/auth";
import { requireUser } from "@/lib/auth/guards";
import { isValidTimezone } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTimeMs } from "@/lib/time";

export const metadata: Metadata = { title: "Mi cuenta" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  pending_payment: "Pago pendiente",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  completed: "Completada",
  no_show: "No asistió",
  expired: "Vencida",
};

type Row = { id: string; business_id: string; service_name: string; starts_at: string; status: string; access_token: string; service_id: string | null };
type BusinessInfo = { name: string; slug: string; timezone: string };

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export default async function AccountPage() {
  await requireUser();
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) redirect("/login");

  const email = (user.email ?? "").toLowerCase();
  const fullName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
  const { data: memberships } = await supabase.from("business_members").select("business_id").eq("user_id", user.id).in("role", ["owner", "admin"]).limit(1);
  const hasBusiness = (memberships?.length ?? 0) > 0;

  let rows: Row[] = [];
  const businesses = new Map<string, BusinessInfo>();
  try {
    const admin = createAdminClient();
    const customerIds = new Set<string>();
    const byUser = await admin.from("customers").select("id").eq("user_id", user.id);
    (byUser.data ?? []).forEach((item) => customerIds.add(item.id));
    if (email && user.email_confirmed_at) {
      const byEmail = await admin.from("customers").select("id").ilike("email", escapeLike(email));
      (byEmail.data ?? []).forEach((item) => customerIds.add(item.id));
    }
    if (customerIds.size > 0) {
      const { data } = await admin
        .from("appointments")
        .select("id,business_id,service_id,service_name,starts_at,status,access_token")
        .in("customer_id", Array.from(customerIds))
        .order("starts_at", { ascending: false })
        .limit(60);
      rows = (data ?? []) as Row[];
      const businessIds = Array.from(new Set(rows.map((row) => row.business_id)));
      if (businessIds.length > 0) {
        const { data: found } = await admin.from("businesses").select("id,name,slug,timezone").in("id", businessIds);
        (found ?? []).forEach((item) => businesses.set(item.id, { name: item.name, slug: item.slug, timezone: item.timezone }));
      }
    }
  } catch {
    rows = [];
  }

  const slugs: string[] = Array.isArray(user.user_metadata?.favorites) ? user.user_metadata.favorites.filter((item: unknown) => typeof item === "string").slice(0, 20) : [];
  const { data: favorites } = slugs.length ? await supabase.from("businesses").select("name,slug,category").in("slug", slugs).eq("status", "active").order("name") : { data: [] };

  const now = getCurrentTimeMs();
  const active = (row: Row) => row.status === "pending_payment" || row.status === "confirmed";
  const upcoming = rows.filter((row) => active(row) && new Date(row.starts_at).getTime() >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = rows.filter((row) => !upcoming.includes(row));

  const renderRow = (row: Row) => {
    const info = businesses.get(row.business_id);
    const zone = info && isValidTimezone(info.timezone) ? info.timezone : "America/Santo_Domingo";
    const when = new Intl.DateTimeFormat("es-DO", { dateStyle: "full", timeStyle: "short", timeZone: zone }).format(new Date(row.starts_at));
    return (
      <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="truncate font-semibold text-[#0F3D47]">{row.service_name}{info ? <> · <Link href={`/${info.slug}`} className="text-[#0F3D47] hover:underline">{info.name}</Link></> : null}</p>
          <p className="mt-0.5 text-sm text-[#3D6770]">{when}</p>
          <p className="mt-0.5 text-xs font-semibold text-[#3D6770]">{STATUS[row.status] ?? row.status}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {info && !(active(row) && new Date(row.starts_at).getTime() >= now) && <ButtonLink href={`/${info.slug}/reservar${row.service_id ? `?service=${row.service_id}` : ""}`}>Reservar de nuevo</ButtonLink>}
          <ButtonLink href={`/reserva/${row.access_token}`} variant="secondary">Ver o gestionar</ButtonLink>
        </div>
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-[#F5F8FA] text-[#0F3D47]">
      <header className="mx-auto flex w-full max-w-[900px] items-center justify-between px-5 py-5 sm:px-8">
        <BrandMark />
        <div className="flex items-center gap-2 sm:gap-3">
          {hasBusiness && <Link href="/app" className="px-3 py-2 text-sm font-semibold text-[#0F3D47] hover:text-[#0F3D47]">Mi negocio</Link>}
          <form action={signOutAction}><button className="rounded-xl px-3 py-2 text-sm text-[#3D6770] hover:bg-white">Cerrar sesión</button></form>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[900px] gap-6 px-5 pb-16 pt-4 sm:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3D6770]">Mi cuenta</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Hola{fullName ? `, ${fullName.split(" ")[0]}` : ""}</h1>
          <p className="mt-1 text-sm text-[#3D6770]">{email}</p>
        </div>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-[#F5F8FA] text-[#0F3D47]"><Search size={20} /></span>
            <div>
              <p className="font-semibold">¿Dónde quieres reservar?</p>
              <p className="text-sm text-[#3D6770]">Busca negocios por nombre, servicio o dirección.</p>
            </div>
          </div>
          <ButtonLink href="/negocios">Buscar negocios</ButtonLink>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#F5F8FA] px-5 py-4"><CalendarDays size={18} className="text-[#0F3D47]" /><h2 className="font-semibold">Próximas citas</h2></div>
          {upcoming.length > 0 ? (
            <div className="divide-y divide-[#F5F8FA]">{upcoming.map(renderRow)}</div>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-[#3D6770]">No tienes citas próximas. Busca un negocio para reservar.</p>
          )}
        </Card>

        {favorites && favorites.length > 0 && (
          <Card className="overflow-hidden">
            <div className="border-b border-[#F5F8FA] px-5 py-4"><h2 className="font-semibold">Mis favoritos</h2></div>
            <div className="divide-y divide-[#F5F8FA]">{favorites.map((item) => <div key={item.slug} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><p className="font-semibold"><Link href={`/${item.slug}`} className="hover:underline">{item.name}</Link>{item.category && <span className="font-normal text-[#3D6770]"> · {item.category}</span>}</p><ButtonLink href={`/${item.slug}`}>Reservar</ButtonLink></div>)}</div>
          </Card>
        )}

        {past.length > 0 && (
          <Card className="overflow-hidden">
            <div className="border-b border-[#F5F8FA] px-5 py-4"><h2 className="font-semibold">Historial</h2></div>
            <div className="divide-y divide-[#F5F8FA]">{past.map(renderRow)}</div>
          </Card>
        )}

        <p className="text-xs text-[#4D737C]">Aquí aparecen las citas reservadas con el correo {email || "de tu cuenta"}. Usa ese mismo correo al reservar.</p>
      </div>
    </main>
  );
}
