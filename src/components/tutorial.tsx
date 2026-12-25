"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const tours = {
  negocio: [
    { title: "Bienvenido a tu panel", text: "En cinco pasos tu negocio queda listo para recibir reservas." },
    { title: "1. Añade tus servicios", text: "Escribe el nombre, el precio y la duración de cada uno.", href: "/app/servicios", action: "Ir a servicios" },
    { title: "2. Añade tu equipo", text: "Registra a cada profesional y asígnale sus servicios.", href: "/app/equipo", action: "Ir a equipo" },
    { title: "3. Define los horarios", text: "Indica los días y horas en que atiende cada persona.", href: "/app/horarios", action: "Ir a horarios" },
    { title: "4. Completa tu página", text: "Pon dirección, teléfono, WhatsApp y color. Con Pro o Premium puedes personalizar más.", href: "/app/configuracion", action: "Ir a configuración" },
    { title: "5. Comparte tu enlace", text: "Cópialo desde el inicio del panel y envíalo a tus clientes.", href: "/app", action: "Ir al inicio" },
  ],
  cliente: [
    { title: "Reservar es fácil", text: "Te explicamos cómo en tres pasos." },
    { title: "1. Busca el negocio", text: "Usa el nombre, el tipo de servicio o la dirección." },
    { title: "2. Elige servicio y hora", text: "Toca el negocio, selecciona el servicio y un horario disponible." },
    { title: "3. Guarda tu cita", text: "Conserva el enlace privado: allí puedes verla, añadirla a tu calendario o cancelarla." },
  ],
};

export function Tutorial({ audience }: { audience: keyof typeof tours }) {
  const steps = tours[audience];
  const key = `citafacil-tutorial-${audience}`;
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(key)) dialog.current?.showModal();
    } catch {}
  }, [key]);

  const remember = () => { try { localStorage.setItem(key, "visto"); } catch {} };
  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <>
      <button type="button" onClick={() => { setStep(0); dialog.current?.showModal(); }} className="fixed bottom-4 left-4 z-30 rounded-full border border-[#D5E3E6] bg-white px-4 py-2 text-xs font-semibold text-[#0F3D47] shadow-lg">
        ¿Cómo funciona?
      </button>
      <dialog ref={dialog} onClose={remember} aria-labelledby={`${key}-title`} className="m-auto w-[min(440px,92vw)] rounded-3xl bg-white p-7 text-[#0F3D47] shadow-2xl backdrop:bg-[#06222a]/60 backdrop:backdrop-blur-sm">
        <div className="mb-5 flex gap-1.5" aria-label={`Paso ${step + 1} de ${steps.length}`}>
          {steps.map((s, i) => <span key={s.title} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-[#F59E7B]" : "bg-[#D5E3E6]"}`} />)}
        </div>
        <h2 id={`${key}-title`} className="text-3xl">{current.title}</h2>
        <p className="mt-3 text-sm leading-6 text-[#3D6770]">{current.text}</p>
        {"href" in current && current.href && <Link href={current.href} onClick={() => dialog.current?.close()} className="mt-3 inline-block text-sm font-semibold underline">{current.action}</Link>}
        <div className="mt-7 flex items-center justify-between gap-3">
          <button type="button" onClick={() => dialog.current?.close()} className="text-sm text-[#3D6770]">Saltar</button>
          <div className="flex gap-2">
            {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="rounded-xl border border-[#D5E3E6] px-4 py-2 text-sm font-semibold">Atrás</button>}
            <button type="button" onClick={() => (last ? dialog.current?.close() : setStep(step + 1))} className="rounded-xl bg-[#F59E7B] px-5 py-2 text-sm font-semibold">{last ? "Entendido" : "Siguiente"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
