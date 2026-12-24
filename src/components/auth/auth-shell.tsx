import type { ReactNode } from "react";
import { CalendarClock, Check, ShieldCheck, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#F5F8FA] lg:grid lg:grid-cols-[1fr_0.92fr]">
      <section className="auth-dark relative hidden min-h-screen overflow-hidden bg-[#0F3D47] px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute -right-48 -top-44 size-[34rem] rounded-full border border-white/10 shadow-[0_0_0_70px_rgba(255,255,255,.025),0_0_0_145px_rgba(255,255,255,.018)]" />
        <div className="relative z-10"><BrandMark /></div>
        <div className="relative z-10 max-w-[530px] pb-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-2 text-xs font-medium text-[#D5E3E6]">
            <Sparkles size={14} className="text-[#F59E7B]" /> Tu negocio merece una agenda clara
          </span>
          <h1 className="mt-7 text-5xl font-semibold leading-[1.05] tracking-[-0.06em] text-white xl:text-6xl">Más tiempo para lo que haces mejor.</h1>
          <p className="mt-5 max-w-[420px] text-base leading-7 text-[#D5E3E6]">Organiza tus servicios, horarios y reservas en una experiencia sencilla para ti y tus clientes.</p>
          <div className="mt-9 grid max-w-[420px] gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
              <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-[#F59E7B]"><CalendarClock size={18} /></span>
              <div><p className="text-sm font-semibold text-white">Agenda ordenada</p><p className="mt-0.5 text-xs text-[#7F9EA5]">Citas, horarios y equipo en un mismo lugar.</p></div>
              <Check size={16} className="ml-auto text-[#F59E7B]" />
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
              <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-[#F59E7B]"><ShieldCheck size={18} /></span>
              <div><p className="text-sm font-semibold text-white">Acceso protegido</p><p className="mt-0.5 text-xs text-[#7F9EA5]">Permisos separados por negocio.</p></div>
              <Check size={16} className="ml-auto text-[#F59E7B]" />
            </div>
          </div>
        </div>
        <p className="relative z-10 text-xs text-[#7F9EA5]">CitaFácilRD · República Dominicana</p>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-6 sm:px-8 lg:px-12 lg:py-10 xl:px-16">
        <div className="band -mx-5 -mt-6 px-5 pt-6 sm:-mx-8 sm:px-8 lg:hidden">
          <BrandMark />
          <p className="mt-7 max-w-[260px] text-3xl leading-none [font-family:'Instrument_Serif',Georgia,serif]">Más tiempo para lo que haces mejor.</p>
        </div>
        <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center py-10 lg:py-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3D6770]">{eyebrow}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-[#0F3D47] sm:text-4xl">{title}</h2>
          <p className="mt-3 text-sm leading-6 text-[#3D6770]">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
        <p className="mt-auto text-center text-xs text-[#7F9EA5] lg:text-left">Tus datos se mantienen protegidos y separados por negocio.</p>
      </section>
    </main>
  );
}
