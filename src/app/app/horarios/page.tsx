import { Clock3 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmployeeHoursForm, TimeOffForm } from "@/features/dashboard/team/hours-form";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { formatBusinessTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function WorkingHoursPage() {
  const { business, supabase } = await getCurrentBusiness();
  const [{ data: employees }, { data: timeOff }] = await Promise.all([
    supabase.from("employees").select("id,name,active").eq("business_id", business.id).eq("active", true).order("name"),
    supabase.from("time_off").select("id,employee_id,starts_at,ends_at,reason").eq("business_id", business.id).gte("ends_at", new Date().toISOString()).order("starts_at").limit(50),
  ]);
  const schedules = await Promise.all((employees ?? []).map(async (employee) => {
    const { data } = await supabase.from("working_hours").select("weekday,start_time,end_time").eq("employee_id", employee.id).order("weekday").order("start_time");
    return [employee.id, data ?? []] as const;
  }));
  const scheduleByEmployee = new Map(schedules);
  const nameByEmployee = new Map((employees ?? []).map((employee) => [employee.id, employee.name]));
  return <div className="grid gap-6"><div><p className="section-eyebrow">Disponibilidad</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Horarios y ausencias</h1><p className="mt-2 text-sm text-[#3D6770]">Define cuándo puede reservar cada profesional en {business.timezone.replaceAll("_", " ")}.</p></div>
    <div className="grid gap-4 xl:grid-cols-2">{employees?.map((employee) => <EmployeeHoursForm key={employee.id} businessId={business.id} employeeId={employee.id} employeeName={employee.name} segments={scheduleByEmployee.get(employee.id) ?? []}/>)}</div>
    {!employees?.length && <Card className="rounded-2xl p-6 text-sm text-[#3D6770]">Agrega un profesional activo en la sección Equipo para configurar horarios.</Card>}
    <TimeOffForm businessId={business.id} timezone={business.timezone} employees={employees ?? []}/>
    <Card className="overflow-hidden rounded-2xl"><div className="flex items-center gap-3 border-b border-[#F5F8FA] px-5 py-4"><Clock3 size={19} className="text-[#3D6770]"/><div><h2 className="font-semibold">Próximas ausencias</h2><p className="mt-1 text-xs text-[#3D6770]">Bloqueos existentes de este negocio</p></div></div>{timeOff?.length ? <div className="divide-y divide-[#F5F8FA]">{timeOff.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-medium text-[#0F3D47]">{item.reason || "Horario bloqueado"}</p><p className="mt-1 text-xs text-[#4D737C]">{item.employee_id ? nameByEmployee.get(item.employee_id) ?? "Profesional" : "Todo el negocio"}</p></div><p className="text-sm text-[#3D6770]">{formatBusinessTime(item.starts_at,business.timezone)} — {formatBusinessTime(item.ends_at,business.timezone)}</p></div>)}</div> : <p className="px-5 py-8 text-sm text-[#3D6770]">No hay ausencias próximas.</p>}</Card>
  </div>;
}
