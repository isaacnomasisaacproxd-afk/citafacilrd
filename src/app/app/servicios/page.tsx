import { Clock3, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";
import { ServiceForm } from "@/features/dashboard/services/service-form";
import { ServiceToggle } from "@/features/dashboard/services/service-toggle";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { formatDop } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const { business, supabase } = await getCurrentBusiness();
  const { data: services } = await supabase.from("services").select("id,name,description,price,duration_minutes,prep_minutes,active").eq("business_id", business.id).order("created_at", { ascending: false });
  return <div className="grid gap-6"><div><p className="section-eyebrow">Catálogo</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Servicios</h1><p className="mt-2 text-sm text-[#3D6770]">Gestiona la oferta que los clientes pueden reservar.</p></div>
    <div className="grid gap-4 md:grid-cols-2">{services?.map((service) => <Card key={service.id} className="rounded-2xl p-5"><div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2"><Sparkles size={17} className="text-[#3D6770]"/><h2 className="font-semibold text-[#0F3D47]">{service.name}</h2></div><p className="mt-2 text-lg font-semibold text-[#0F3D47]">{formatDop(Number(service.price))}</p></div><AppointmentStatusBadge status={service.active ? "active" : "suspended"}/></div>{service.description && <p className="mt-3 text-sm leading-6 text-[#3D6770]">{service.description}</p>}<div className="mt-4 flex items-center justify-between border-t border-[#F5F8FA] pt-4"><span className="flex items-center gap-2 text-sm text-[#3D6770]"><Clock3 size={15}/>{service.duration_minutes} min{service.prep_minutes ? ` + ${service.prep_minutes} de preparación` : ""}</span><ServiceToggle businessId={business.id} serviceId={service.id} active={service.active}/></div></Card>)}</div>
    {!services?.length && <Card className="rounded-2xl p-8 text-center text-sm text-[#3D6770]">Todavía no tienes servicios. Agrega el primero para empezar a recibir reservas.</Card>}
    <ServiceForm businessId={business.id}/>
  </div>;
}
