"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { saveLocationAction } from "./actions";
import { CITIES } from "./cities";

const field = "h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 text-base font-normal";

export function LocationForm({ businessId, city, sector }: { businessId: string; city?: string; sector?: string | null }) {
  const [state, action, pending] = useActionState(saveLocationAction.bind(null, businessId), { message: "" });
  return (
    <form action={action} className="grid gap-4 rounded-2xl border border-[#D5E3E6] bg-white p-5 sm:grid-cols-2">
      <div className="sm:col-span-2"><h2 className="text-2xl">Ubicación en el directorio</h2><p className="text-sm text-[#3D6770]">{city ? "Los clientes pueden encontrarte por ciudad y sector." : "Completa estos datos para que te encuentren por ciudad y sector."}</p></div>
      <label className="grid gap-1.5 text-sm font-semibold">Ciudad o municipio
        <select name="city" required defaultValue={city ?? ""} className={field}><option value="" disabled>Elige una</option>{CITIES.map((item) => <option key={item}>{item}</option>)}</select>
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">Sector
        <input name="sector" defaultValue={sector ?? ""} maxLength={40} placeholder="Ej.: Naco" className={field} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar ubicación"}</Button><span role="status" className="text-sm">{state.message}</span></div>
    </form>
  );
}
