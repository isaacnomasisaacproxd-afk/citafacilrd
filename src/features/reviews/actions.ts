"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusinessManager } from "@/lib/auth/guards";
import { reviewDb } from "./data";

export type ReviewState = { ok: boolean; message: string };
const fail = (message: string): ReviewState => ({ ok: false, message });

export async function submitReviewAction(token: string, _prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const parsed = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(500), author: z.string().trim().min(1).max(40) })
    .safeParse({ rating: formData.get("rating"), comment: formData.get("comment") ?? "", author: formData.get("author") });
  if (!/^[a-f0-9]{64}$/i.test(token) || !parsed.success) return fail("Elige las estrellas y escribe tu nombre.");
  const db = reviewDb();
  // El enlace privado demuestra que es su cita; el estado demuestra que asistió.
  const { data: appointment } = await db.from("appointments").select("id,business_id,status").eq("access_token", token).maybeSingle();
  if (appointment?.status !== "completed") return fail("Solo puedes opinar después de completar la cita.");
  const { error } = await db.from("business_reviews").insert({ business_id: appointment.business_id, appointment_id: appointment.id, author_name: parsed.data.author, rating: parsed.data.rating, comment: parsed.data.comment || null });
  if (error) return fail(error.code === "23505" ? "Ya dejaste tu reseña para esta cita." : "No se pudo guardar. Inténtalo de nuevo.");
  revalidatePath(`/reserva/${token}`);
  return { ok: true, message: "¡Gracias por tu reseña!" };
}

export async function replyReviewAction(businessId: string, reviewId: string, _prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const reply = z.string().trim().max(500).safeParse(formData.get("reply"));
  if (!z.uuid().safeParse(businessId).success || !z.uuid().safeParse(reviewId).success || !reply.success) return fail("Revisa tu respuesta.");
  try { await requireBusinessManager(businessId); } catch { return fail("No tienes permiso."); }
  const { error } = await reviewDb().from("business_reviews").update({ reply: reply.data || null }).eq("id", reviewId).eq("business_id", businessId);
  if (error) return fail("No se pudo guardar la respuesta.");
  revalidatePath("/app/resenas");
  return { ok: true, message: "Respuesta guardada." };
}
