import Link from "next/link";
import { BarChart3, CalendarDays, CreditCard, ExternalLink, FileText, Headset, LayoutDashboard, Search, Settings2, Sparkles, Users, Watch, MessageSquareHeart } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { signOutAction } from "@/lib/actions/auth";

const navItems = [
  { href: "/app", label: "Resumen", icon: LayoutDashboard },
  { href: "/app/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/app/resenas", label: "Reseñas", icon: MessageSquareHeart },
  { href: "/app/estadisticas", label: "Estadísticas", icon: BarChart3 },
  { href: "/app/reportes", label: "Reportes", icon: FileText },
  { href: "/app/servicios", label: "Servicios", icon: Watch },
  { href: "/app/equipo", label: "Equipo", icon: Users },
  { href: "/app/horarios", label: "Horarios", icon: CalendarDays },
  { href: "/app/configuracion", label: "Configuración", icon: Settings2 },
  { href: "/app/pagos", label: "Pagos", icon: CreditCard },
  { href: "/app/suscripcion", label: "Suscripción", icon: Sparkles },
  { href: "/app/feedback", label: "Feedback", icon: MessageSquareHeart },
  { href: "/app/soporte", label: "Soporte", icon: Headset },
  { href: "/negocios", label: "Explorar negocios", icon: Search },
];

export function DashboardShell({ children, business }: { children: React.ReactNode; business: { id: string; name: string; slug: string; status: string } }) {
  return <div className="min-h-screen bg-[#F5F8FA] text-[#0F3D47]">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-[#D5E3E6] bg-white px-4 py-5 lg:flex">
      <Link href="/app" className="px-2"><BrandMark /></Link>
      <div className="mt-9 rounded-2xl border border-[#D5E3E6] bg-[#F5F8FA] p-3"><p className="truncate text-sm font-semibold">{business.name}</p><p className="mt-1 truncate text-xs text-[#3D6770]">/{business.slug}</p></div>
      <nav className="mt-6 grid gap-1" aria-label="Navegación principal">{navItems.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#3D6770] transition hover:bg-[#F5F8FA] hover:text-[#0F3D47]"><Icon size={17} strokeWidth={1.8} />{label}</Link>)}</nav>
      <div className="mt-auto grid gap-3 border-t border-[#D5E3E6] pt-4">
        {business.status === "active" && <Link href={`/${business.slug}`} target="_blank" className="flex items-center gap-2 px-3 py-2 text-sm text-[#3D6770] hover:text-[#0F3D47]">Ver página pública <ExternalLink size={14} /></Link>}
        <form action={signOutAction}><button className="w-full rounded-xl px-3 py-2 text-left text-sm text-[#3D6770] hover:bg-[#F5F8FA]">Cerrar sesión</button></form>
      </div>
    </aside>
    <div className="lg:pl-64">
      <header className="sticky top-0 z-10 border-b border-[#D5E3E6] bg-white/90 px-4 py-3 backdrop-blur sm:px-7 lg:hidden"><div className="flex items-center justify-between gap-3"><BrandMark /><div className="flex items-center gap-3"><Link href={`/${business.slug}`} className="text-xs font-medium text-[#0F3D47]">Página pública</Link><form action={signOutAction}><button type="submit" className="rounded-full border border-[#D5E3E6] px-3 py-1.5 text-xs font-semibold text-[#3D6770] hover:bg-[#F5F8FA]">Salir</button></form></div></div><nav className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Navegación">{navItems.map(({ href, label }) => <Link key={href} href={href} className="shrink-0 rounded-full border border-[#D5E3E6] px-3 py-1.5 text-xs text-[#3D6770]">{label}</Link>)}</nav></header>
      <main className="mx-auto min-h-screen max-w-7xl px-4 py-7 sm:px-7 sm:py-9">{children}</main>
    </div>
  </div>;
}
