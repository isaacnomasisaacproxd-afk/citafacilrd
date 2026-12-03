"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Store } from "lucide-react";
import { onboardBusinessAction } from "@/lib/actions/onboarding";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { BUSINESS_CATEGORIES } from "@/lib/business-categories";

const weekdays = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export function OnboardingForm() {
  const [state, action, pending] = useActionState(onboardBusinessAction, { status: "idle" as const, message: "" });
  const router = useRouter();

  useEffect(() => {
    if (state.redirectTo) router.push(state.redirectTo);
  }, [router, state.redirectTo]);

  return (
    <form action={action} className="grid gap-7">
      <section className="grid gap-4">
        <div className="flex items-center gap-3 border-b border-[#eaf0e8] pb-3">
          <span className="grid size-9 place-items-center rounded-xl bg-[#eaf3e8] text-[#286846]"><Store size={18} /></span>
          <div><h2 className="font-semibold text-[#193e32]">Tu negocio</h2><p className="text-sm text-[#77857c]">Esta será tu página para compartir.</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="businessName" label="Nombre del negocio" placeholder="Ej. Studio Alma" required />
          <TextField name="slug" label="Enlace personalizado" placeholder="studio-alma" hint="citafacilrd.com/tu-enlace" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" />
          <div className="grid gap-1.5">
            <TextField name="category" label="Tipo de servicio" placeholder="Selecciona o escribe una categoría" list="business-category-options" required />
            <datalist id="business-category-options">
              {BUSINESS_CATEGORIES.map((category) => <option key={category.name} value={category.name} />)}
            </datalist>
            <p className="text-xs leading-5 text-[#7e8c83]">Elige una categoría para que tus clientes puedan encontrar tu negocio.</p>
          </div>
          <TextField name="phone" label="Teléfono" placeholder="809 555 0123" type="tel" />
          <TextField name="address" label="Dirección" placeholder="Sector, municipio" className="sm:col-span-2" />
        </div>
      </section>

      <section className="grid gap-4">
        <div className="flex items-center gap-3 border-b border-[#eaf0e8] pb-3">
          <span className="grid size-9 place-items-center rounded-xl bg-[#eaf3e8] text-[#286846]"><Check size={18} /></span>
          <div><h2 className="font-semibold text-[#193e32]">Primera oferta</h2><p className="text-sm text-[#77857c]">Puedes personalizar todo después.</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="employeeName" label="Profesional" placeholder="Tu nombre o del equipo" required />
          <TextField name="serviceName" label="Servicio inicial" placeholder="Corte y estilizado" required />
          <TextField name="servicePrice" label="Precio (DOP)" type="number" min="0" step="0.01" placeholder="1500" required />
          <TextField name="durationMinutes" label="Duración (minutos)" type="number" min="5" max="720" step="5" defaultValue="60" required />
        </div>
      </section>

      <section className="grid gap-4">
        <div><h2 className="font-semibold text-[#193e32]">Días y horario de atención</h2><p className="mt-1 text-sm text-[#77857c]">Hora local: Santo Domingo.</p></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {weekdays.map((day, index) => <label key={day} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#e2eae1] bg-white px-3 text-sm text-[#466152] has-checked:border-[#6b9a75] has-checked:bg-[#f0f7ed]">
            <input className="accent-[#286846]" type="checkbox" name="days" value={index} defaultChecked={index >= 1 && index <= 5} />{day}
          </label>)}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="startTime" label="Apertura" type="time" defaultValue="09:00" required />
          <TextField name="endTime" label="Cierre" type="time" defaultValue="17:00" required />
        </div>
      </section>

      {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${state.status === "error" ? "bg-[#fff0ed] text-[#943d33]" : "bg-[#eff7ec] text-[#376c48]"}`}>{state.message}</p>}
      <Button type="submit" disabled={pending} className="min-h-12 w-full rounded-full">{pending ? "Preparando tu espacio…" : "Crear mi negocio"}<ArrowRight size={17} /></Button>
      <p className="text-center text-xs leading-5 text-[#849087]">Al continuar, aceptas los términos de servicio. Los negocios nuevos pueden requerir aprobación antes de recibir reservas.</p>
    </form>
  );
}
