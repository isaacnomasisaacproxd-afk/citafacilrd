import { createAdminClient } from "@/lib/supabase/admin";

const steps = [["business", "Vieron tu página"], ["booking", "Abrieron la reserva"], ["booked", "Reservaron"]] as const;

export async function FunnelCard({ businessId, from, days }: { businessId: string; from: string; days: number }) {
  // La tabla no está en los tipos generados.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (createAdminClient() as any).from("funnel_daily").select("step,total").eq("business_id", businessId).gte("day", from).limit(1000);
  if (error) return null;
  const totals: Record<string, number> = {};
  for (const row of (data ?? []) as { step: string; total: number }[]) totals[row.step] = (totals[row.step] ?? 0) + row.total;
  const top = Math.max(1, ...steps.map(([key]) => totals[key] ?? 0));

  return (
    <div className="rounded-2xl border border-[#D5E3E6] bg-white p-5">
      <h2 className="text-2xl">De la visita a la reserva</h2>
      <p className="text-xs text-[#3D6770]">Últimos {days} días. Se cuentan visitas, no personas, desde que se activó la medición.</p>
      <ul className="mt-4 grid gap-3">
        {steps.map(([key, label]) => (
          <li key={key}>
            <p className="flex justify-between gap-3 text-sm"><span>{label}</span><b>{totals[key] ?? 0}</b></p>
            <div className="mt-1 h-2 rounded-full bg-[#D5E3E6]"><div className="h-2 rounded-full bg-[#F59E7B]" style={{ width: `${((totals[key] ?? 0) / top) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
