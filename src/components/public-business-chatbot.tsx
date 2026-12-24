"use client";

import { FormEvent, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";

type ChatMessage = { role: "user" | "assistant"; content: string };

export function PublicBusinessChatbot({ businessSlug, businessName }: { businessSlug: string; businessName: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: `¡Hola! Soy el asistente de ${businessName}. Puedo ayudarte con servicios, precios, profesionales y horarios.` },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || loading) return;

    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setDraft("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessSlug, messages: nextMessages.slice(-10) }),
      });
      const result: unknown = await response.json();
      const data = result as { answer?: string; message?: string };
      if (!response.ok || !data.answer) {
        setError(data.message ?? "No pudimos enviar tu mensaje. Inténtalo de nuevo.");
      } else {
        setMessages((current) => [...current, { role: "assistant", content: data.answer! }]);
      }
    } catch {
      setError("No pudimos conectar con el asistente. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <section aria-label={`Asistente de ${businessName}`} className="mb-3 flex h-[min(560px,calc(100dvh-120px))] w-[min(370px,calc(100vw-40px))] flex-col overflow-hidden rounded-3xl border border-[#D5E3E6] bg-white shadow-[0_24px_80px_-24px_rgba(15,61,71,0.4)]">
          <header className="flex items-center justify-between bg-[#0F3D47] px-4 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-white/10"><MessageCircle size={18} /></span>
              <div><p className="text-sm font-semibold">Asistente de reservas</p><p className="mt-0.5 text-xs text-white/70">{businessName}</p></div>
            </div>
            <button type="button" aria-label="Cerrar asistente" onClick={() => setOpen(false)} className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"><X size={18} /></button>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F5F8FA] p-4" aria-live="polite">
            {messages.map((message, index) => (
              <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                <p className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${message.role === "user" ? "rounded-br-md bg-[#0F3D47] text-white" : "rounded-bl-md border border-[#D5E3E6] bg-white text-[#0F3D47]"}`}>{message.content}</p>
              </div>
            ))}
            {loading && <p className="text-xs text-[#3D6770]">El asistente está escribiendo…</p>}
            {error && <p role="alert" className="rounded-xl bg-[#fff1ed] px-3 py-2 text-xs text-[#9a4535]">{error}</p>}
          </div>
          <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-[#D5E3E6] bg-white p-3">
            <label className="sr-only" htmlFor={`chat-input-${businessSlug}`}>Escribe tu pregunta</label>
            <input id={`chat-input-${businessSlug}`} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1200} placeholder="¿En qué te puedo ayudar?" disabled={loading} className="min-w-0 flex-1 rounded-full border border-[#D5E3E6] bg-[#F5F8FA] px-4 py-3 text-sm text-[#0F3D47] outline-none placeholder:text-[#7F9EA5] focus:border-[#7F9EA5] disabled:opacity-60" />
            <button type="submit" disabled={!draft.trim() || loading} aria-label="Enviar mensaje" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#0F3D47] text-white transition hover:bg-[#0F3D47] disabled:cursor-not-allowed disabled:opacity-40"><Send size={17} /></button>
          </form>
          <p className="border-t border-[#F5F8FA] px-4 py-2 text-center text-[10px] text-[#7F9EA5]">Tus mensajes se procesan con OpenAI. La reserva se completa en la página de citas.</p>
        </section>
      )}
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? "Cerrar asistente" : "Abrir asistente de reservas"} className="ml-auto flex items-center gap-2 rounded-full bg-[#0F3D47] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0F3D47]/20 transition hover:-translate-y-0.5 hover:bg-[#0F3D47]">
        {open ? <X size={18} /> : <MessageCircle size={18} />}
        {open ? "Cerrar" : "¿Necesitas ayuda?"}
      </button>
    </div>
  );
}
