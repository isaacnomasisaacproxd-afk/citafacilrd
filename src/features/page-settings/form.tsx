"use client";

import { useActionState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { savePageSettingsAction } from "./actions";
import type { PageSettings } from "./data";

const box = "rounded-2xl border border-[#D5E3E6] bg-white p-5";

export function PageSettingsCard({ businessId, slug, allowed, ready, settings }: { businessId: string; slug: string; allowed: boolean; ready?: boolean; settings: PageSettings | null }) {
  const [state, action, pending] = useActionState(savePageSettingsAction.bind(null, businessId), { status: "idle" as const, message: "" });

  if (!allowed) {
    return <div className={box}><h2 className="text-2xl">Personaliza tu página pública</h2><p className="mt-1 text-sm text-[#3D6770]">Portada, color, aviso destacado, texto del botón e Instagram. Disponible en los planes Pro y Premium.</p><ButtonLink href="/app/suscripcion" className="mt-4">Ver planes</ButtonLink></div>;
  }
  if (!ready) {
    return <div className={box}><p className="text-sm text-[#3D6770]">La personalización se está preparando. Vuelve a intentarlo más tarde.</p></div>;
  }

  return (
    <form action={action} className={`${box} grid gap-4 sm:grid-cols-2`}>
      <div className="sm:col-span-2"><h2 className="text-2xl">Personaliza tu página pública</h2><a href={`/${slug}`} target="_blank" rel="noreferrer" className="text-sm font-semibold underline">Ver mi página</a></div>
      <label className="grid gap-1.5 text-sm font-semibold">Estilo de portada
        <select name="cover_style" defaultValue={settings?.cover_style ?? "clasico"} className="h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 font-normal">
          <option value="clasico">Clásico</option><option value="aurora">Aurora (con movimiento)</option><option value="claro">Claro</option>
        </select>
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">Color de los botones
        <input type="color" name="accent" defaultValue={settings?.accent ?? "#F59E7B"} className="h-11 w-full rounded-xl border border-[#D5E3E6] bg-white p-1" />
      </label>
      <TextField name="announcement" label="Aviso destacado" defaultValue={settings?.announcement ?? ""} maxLength={160} />
      <TextField name="button_label" label="Texto del botón de reserva" defaultValue={settings?.button_label ?? ""} maxLength={30} />
      <TextField name="instagram" label="Usuario de Instagram" defaultValue={settings?.instagram ?? ""} maxLength={31} />
      {state.message && <p role={state.status === "error" ? "alert" : "status"} className="text-sm sm:col-span-2">{state.message}</p>}
      <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar diseño"}</Button></div>
    </form>
  );
}
