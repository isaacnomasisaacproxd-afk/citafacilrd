"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lightbulb, Store } from "lucide-react";
import { onboardBusinessAction } from "@/lib/actions/onboarding";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

const weekdays = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function makeSlug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\//g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function OnboardingForm() {
  const [state, action, pending] = useActionState(onboardBusinessAction, { status: "idle" as const, message: "" });
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);

  useEffect(() => {
    if (state.redirectTo) router.push(state.redirectTo);
  }, [router, state.redirectTo]);

  function updateBusinessName(value: string) {
    setBusinessName(value);
    if (!slugEdited) setSlug(makeSlug(value));
  }

  function updateSlug(value: string) {
    setSlugEdited(true);
    setSlug(makeSlug(value));
  }

  return (
    <form action={action} className="grid gap-7">
      <section className="grid gap-4">
        <div className="flex items-center gap-3 border-b border-[#eaf0e8] pb-3">
          <span className="grid size-9 place-items-center rounded-xl bg-[#eaf3e8] text-[#286846]"><Store size={18} /></span>
          <div><h2 className="font-semibold text-[#193e32]">Tu negocio</h2><p className="text-sm text-[#77857c]">Esta será tu página para compartir.</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="businessName" label="Nombre del negocio" placeholder="Ej. Studio Alma" required value={businessName} onChange={(event) => updateBusinessName(event.target.value)} />
          <div className="grid gap-1.5">
            <TextField
              name="slug"
              label="Enlace personalizado"
              placeholder="studio-alma"
              hint="Solo letras, números y guiones. Sin espacios ni barras (/)."
              required
              maxLength={60}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={slug}
              onChange={(event) => updateSlug(event.target.value)}
            />
            <p className="text-xs text-[#52745a]">Tu enlace quedará así:</p>
            <p className="break-all rounded-lg bg-[#eff5ec] px-3 py-2 text-sm font-semibold text-[#286846]">citafacilrd.com/{slug || "tu-enlace"}</p>
            <div className="flex items-start gap-2 rounded-xl bg-[#f5f7f2] p-3 text-xs leading-5 text-[#69796d]">
              <Lightbulb size={15} className="mt-0.5 shrink-0 text-[#71916f]" />
              <span>Lo creamos automáticamente con el nombre del negocio. Si el enlace ya está ocupado, añade tu sector o ciudad, por ejemplo: studio-alma-santiago.</span>
            </div>
          </div>
          <TextField name="category" label="Tipo de servicio" placeholder="Salón de belleza" required />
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
