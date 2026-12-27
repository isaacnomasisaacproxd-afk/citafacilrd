import { TrackStep } from "@/features/metrics/track-step";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock3, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { BookingForm } from "@/features/booking/booking-form";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reserva tu cita | CitaFácilRD" };

export default async function BookingPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ service?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const { data: business } = await supabase.from("businesses").select("id,name,slug,timezone").eq("slug", slug).eq("status", "active").maybeSingle();
  if (!business) notFound();
  const { data: services } = await supabase.from("services").select("id,name,description,price,duration_minutes").eq("business_id", business.id).eq("active", true).order("name");
  if (!services?.length) notFound();
  const requestedService = services.find((item) => item.id === query.service);
  const selectedServiceId = requestedService?.id ?? services[0].id;
  const { data: links } = await supabase.from("employee_services").select("employee_id").eq("business_id", business.id).eq("service_id", selectedServiceId);
  const employeeIds = links?.map((link) => link.employee_id) ?? [];
  const { data: employees } = employeeIds.length ? await supabase.from("employees").select("id,name").eq("business_id", business.id).eq("active", true).in("id", employeeIds).order("name") : { data: [] };

  return <main className="min-h-screen bg-[#F5F8FA] px-4 py-7 sm:px-6 sm:py-12">
    <div className="mx-auto max-w-5xl"><Link href={`/${business.slug}`} className="inline-flex items-center gap-2 text-sm font-medium text-[#3D6770] hover:text-[#0F3D47]"><ArrowLeft size={16} />Volver a {business.name}</Link>
      <div className="mt-7 grid gap-7 lg:grid-cols-[.8fr_1.2fr] lg:items-start">
        <div className="pt-3"><p className="section-eyebrow">Reserva en línea</p><h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#0F3D47]">Elige el mejor momento para ti</h1><p className="mt-4 text-base leading-7 text-[#3D6770]">Confirma tu servicio y profesional, selecciona un horario libre y completa tus datos.</p><div className="mt-7 grid gap-3 text-sm text-[#3D6770]"><p className="flex items-center gap-2"><Clock3 size={16} />Hora local de {business.timezone.replaceAll("_", " ")}</p><p className="flex items-center gap-2"><ShieldCheck size={16} />Tu información se comparte con el negocio para gestionar esta cita.</p></div></div>
        <Card className="rounded-[26px] p-5 sm:p-7"><div className="mb-6 border-b border-[#D5E3E6] pb-4"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[#3D6770]">{business.name}</p><h2 className="mt-1 text-xl font-semibold text-[#0F3D47]">Detalles de la cita</h2></div><TrackStep step="booking" slug={business.slug} /><BookingForm businessSlug={business.slug} timezone={business.timezone} services={services} employees={employees ?? []} initialServiceId={selectedServiceId} />{!employees?.length && <p className="mt-4 rounded-xl bg-[#F5F8FA] p-4 text-sm text-[#3D6770]">No hay profesionales disponibles para este servicio. Elige otro o contacta al negocio.</p>}</Card>
      </div>
    </div>
  </main>;
}
