import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type Review = { id: string; business_id: string; appointment_id: string; author_name: string; rating: number; comment: string | null; reply: string | null; created_at: string };

// La tabla no está en los tipos generados.
export function reviewDb() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createAdminClient() as any;
}

// Sin la migración, devuelve null y las páginas funcionan sin reseñas.
export async function getReviews(businessIds: string[]): Promise<Review[] | null> {
  if (!businessIds.length) return [];
  try {
    const { data, error } = await reviewDb().from("business_reviews").select("id,business_id,appointment_id,author_name,rating,comment,reply,created_at").in("business_id", businessIds).eq("hidden", false).order("created_at", { ascending: false }).limit(1000);
    return error ? null : ((data ?? []) as Review[]);
  } catch {
    return null;
  }
}

export function average(reviews: Review[]) {
  return reviews.length ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : null;
}

export const stars = (rating: number) => "★★★★★".slice(0, rating) + "☆☆☆☆☆".slice(0, 5 - rating);
