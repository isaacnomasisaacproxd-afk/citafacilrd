import { UserRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AppointmentStatusBadge } from "@/components/ui/status-badge";
import { EmployeeCreateForm, EmployeeServiceSelector } from "@/features/dashboard/team/team-controls";
import { getCurrentBusiness } from "@/features/dashboard/business-context";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const { business, supabase } = await getCurrentBusiness();
  const [{ data: employees }, { data: services }] = await Promise.all([
    supabase.from("employees").select("id,name,active,created_at").eq("business_id", business.id).order("created_at"),
    supabase.from("services").select("id,name").eq("business_id", business.id).eq("active", true).order("name"),
  ]);
  const employeeLinks = await Promise.all((employees ?? []).map(async (employee) => {
    const { data } = await supabase.from("employee_services").select("service_id").eq("business_id", business.id).eq("employee_id", employee.id);
    return [employee.id, data?.map((link) => link.service_id) ?? []] as const;
  }));
  const assigned = new Map(employeeLinks);
  return <div className="grid gap-6"><div><p className="section-eyebrow">Equipo</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Profesionales</h1><p className="mt-2 text-sm text-[#78867c]">Asigna servicios para controlar qué horarios puede reservar cada persona.</p></div>
    <div className="grid gap-4 md:grid-cols-2">{employees?.map((employee) => <Card key={employee.id} className="rounded-2xl p-5"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-[#edf4ea] text-[#4a7652]"><UserRound size={18}/></span><div><h2 className="font-semibold text-[#294a37]">{employee.name}</h2><p className="mt-1 text-xs text-[#87928a]">Miembro del equipo</p></div></div><AppointmentStatusBadge status={employee.active ? "active" : "suspended"}/></div><EmployeeServiceSelector businessId={business.id} employeeId={employee.id} serviceOptions={services ?? []} selected={assigned.get(employee.id) ?? []} active={employee.active}/></Card>)}</div>
    {!employees?.length && <Card className="rounded-2xl p-8 text-center"><UserRound className="mx-auto text-[#8da38f]" size={26}/><p className="mt-3 font-medium">Agrega a tu primer profesional</p><p className="mt-1 text-sm text-[#849087]">Cada profesional tendrá su propio horario de atención.</p></Card>}
    <EmployeeCreateForm businessId={business.id}/>
  </div>;
}
