"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle, X } from "lucide-react";

export type QuickAnswer = { question: string; answer: string; href?: string; linkText?: string };

// Asistente de respuestas fijas: no usa servicios de pago ni envía datos.
export function QuickAssistant({ title, answers, className = "bottom-5" }: { title: string; answers: QuickAnswer[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<QuickAnswer[]>([]);
  return (
    <div className={`fixed right-4 z-40 text-[#0F3D47] ${className}`}>
      {open && (
        <section aria-label={title} className="mb-3 flex max-h-[min(520px,70dvh)] w-[min(350px,calc(100vw-32px))] flex-col overflow-hidden rounded-3xl border border-[#D5E3E6] bg-white shadow-2xl">
          <p className="bg-[#0F3D47] px-4 py-4 text-sm font-semibold text-white">{title}</p>
          <div className="space-y-2 overflow-y-auto bg-[#F5F8FA] p-4 text-sm" aria-live="polite">
            <p className="rounded-2xl bg-white px-3.5 py-2.5">¡Hola! Elige una pregunta.</p>
            {history.map((item, i) => (
              <div key={i} className="space-y-2">
                <p className="ml-auto w-fit max-w-[88%] rounded-2xl bg-[#0F3D47] px-3.5 py-2.5 text-white">{item.question}</p>
                <p className="max-w-[92%] whitespace-pre-line rounded-2xl bg-white px-3.5 py-2.5">{item.answer}{item.href && <> <Link href={item.href} className="font-semibold underline">{item.linkText ?? "Abrir"}</Link></>}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[#D5E3E6] p-3">
            {answers.map((item) => <button type="button" key={item.question} onClick={() => setHistory((h) => [...h.slice(-3), item])} className="rounded-full bg-[#F59E7B] px-3 py-1.5 text-xs font-semibold">{item.question}</button>)}
          </div>
        </section>
      )}
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? "Cerrar asistente" : "Abrir asistente"} className="ml-auto grid size-12 sm:size-14 place-items-center rounded-full bg-[#F59E7B] shadow-lg transition hover:scale-110">
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}
