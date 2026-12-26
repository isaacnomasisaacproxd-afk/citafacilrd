"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { replyReviewAction, submitReviewAction } from "./actions";

const field = "w-full rounded-xl border border-[#D5E3E6] bg-white px-3 py-2 text-sm text-[#0F3D47]";

export function ReviewForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(submitReviewAction.bind(null, token), { ok: false, message: "" });
  if (state.ok) return <p role="status" className="mt-5 rounded-2xl bg-[#F5F8FA] p-4 text-sm font-semibold">{state.message}</p>;
  return (
    <form action={action} className="mt-5 grid gap-3 border-t border-[#D5E3E6] pt-5">
      <h2 className="text-2xl">¿Cómo te fue?</h2>
      {/* Orden inverso: permite iluminar las estrellas anteriores solo con CSS. */}
      <fieldset className="star-picker">
        <legend className="sr-only">Calificación</legend>
        {[5, 4, 3, 2, 1].map((n) => (
          <span key={n} className="contents">
            <input id={`star-${n}`} type="radio" name="rating" value={n} required className="sr-only" />
            <label htmlFor={`star-${n}`}>★<span className="sr-only">{n} de 5</span></label>
          </span>
        ))}
      </fieldset>
      <input name="author" required maxLength={40} aria-label="Tu nombre" placeholder="Tu nombre (se muestra en público)" className={field} />
      <textarea name="comment" maxLength={500} rows={3} aria-label="Comentario" placeholder="Cuenta tu experiencia (opcional)" className={field} />
      {state.message && <p role="alert" className="text-sm">{state.message}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Enviando…" : "Publicar reseña"}</Button>
    </form>
  );
}

export function ReplyForm({ businessId, reviewId, reply }: { businessId: string; reviewId: string; reply: string | null }) {
  const [state, action, pending] = useActionState(replyReviewAction.bind(null, businessId, reviewId), { ok: false, message: "" });
  return (
    <form action={action} className="mt-3 grid gap-2">
      <textarea name="reply" defaultValue={reply ?? ""} maxLength={500} rows={2} aria-label="Tu respuesta" placeholder="Responde en público" className={field} />
      <div className="flex items-center gap-3"><Button type="submit" variant="secondary" disabled={pending}>{pending ? "Guardando…" : "Guardar respuesta"}</Button><span role="status" className="text-xs">{state.message}</span></div>
    </form>
  );
}
