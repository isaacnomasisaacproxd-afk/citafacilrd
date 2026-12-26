import { MessageSquareHeart, Lightbulb, Bug, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";
import { submitAppFeedbackAction } from "@/lib/actions/feedback";

export const dynamic = "force-dynamic";
type Feedback = { id: string; category: string; rating: number | null; message: string; status: string; created_at: string };

const categories = [
  { value: "idea", label: "Idea o mejora", icon: Lightbulb },
  { value: "bug", label: "Reportar un error", icon: Bug },
  { value: "experience", label: "Mi experiencia", icon: Star },
  { value: "other", label: "Otro comentario", icon: MessageSquareHeart },
];

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ enviado?: string; error?: string }> }) {
  const params = await searchParams;
  const { business } = await getCurrentBusiness();
  const admin = createAdminClient() as unknown as LooseRpc;
  const { data } = await admin.rpc("list_app_feedback", { p_business_id: business.id });
  const feedback = (Array.isArray(data) ? data : []) as Feedback[];
  return <div className="grid gap-6">
    <header><p className="section-eyebrow">Tu opinión importa</p><h1 className="mt-2 text-3xl font-semibold">Panel de feedback</h1><p className="mt-2 text-sm text-[#3D6770]">Comparte ideas, reporta errores y ayúdanos a mejorar CitaFácil RD.</p></header>
    {params.enviado === "1" && <p role="status" className="rounded-xl bg-[#D5E3E6] px-4 py-3 text-sm text-[#0F3D47]">¡Gracias! Recibimos tu feedback.</p>}
    {params.error && <p role="alert" className="rounded-xl bg-[#fdf2e3] px-4 py-3 text-sm text-[#7a4b0c]">{params.error === "datos" ? "Revisa los campos: el comentario debe tener entre 10 y 2,000 caracteres." : "No pudimos guardar tu comentario. Inténtalo de nuevo."}</p>}
    <Card className="p-5 sm:p-6">
      <h2 className="font-semibold">Enviar comentarios</h2>
      <form action={submitAppFeedbackAction} className="mt-4 grid gap-4">
        <input type="hidden" name="businessId" value={business.id}/>
        <label className="grid gap-1 text-sm font-medium">¿Qué deseas compartir?
          <select name="category" required className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 font-normal">{categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm font-medium">¿Cómo calificarías tu experiencia? <span className="font-normal text-[#4D737C]">Opcional</span>
          <select name="rating" defaultValue="" className="min-h-11 rounded-xl border border-[#D5E3E6] bg-white px-3 font-normal"><option value="">Sin calificación</option><option value="5">5 — Excelente</option><option value="4">4 — Muy buena</option><option value="3">3 — Buena</option><option value="2">2 — Puede mejorar</option><option value="1">1 — Mala</option></select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Tu comentario
          <textarea name="message" required minLength={10} maxLength={2000} rows={5} placeholder="Cuéntanos qué funciona bien o qué deberíamos mejorar..." className="rounded-xl border border-[#D5E3E6] p-3 font-normal"/>
        </label>
        <button className="min-h-11 rounded-xl bg-[#0F3D47] px-5 text-sm font-semibold text-white">Enviar feedback</button>
      </form>
    </Card>
    <Card className="p-5 sm:p-6"><h2 className="font-semibold">Comentarios enviados</h2><div className="mt-3 divide-y divide-[#F5F8FA]">{feedback.length ? feedback.map(item => <article key={item.id} className="py-4"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{categories.find(c => c.value === item.category)?.label ?? "Comentario"}</span><span className="text-xs text-[#3D6770]">{item.status === "new" ? "Recibido" : item.status === "reviewing" ? "En revisión" : item.status === "resolved" ? "Resuelto" : "Cerrado"}</span></div>{item.rating && <p className="mt-1 text-sm text-[#9a7629]">{"★".repeat(item.rating)}{"☆".repeat(5-item.rating)}</p>}<p className="mt-2 whitespace-pre-wrap text-sm text-[#3D6770]">{item.message}</p><p className="mt-2 text-xs text-[#4D737C]">{new Intl.DateTimeFormat("es-DO",{dateStyle:"medium"}).format(new Date(item.created_at))}</p></article>) : <p className="py-7 text-center text-sm text-[#3D6770]">Todavía no hay comentarios enviados.</p>}</div></Card>
  </div>;
}
