import "server-only";

import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type ApiRateLimitScope = "public_booking" | "public_chatbot" | "native_reservation_read" | "native_reservation_write" | "payment_proof" | "native_manager" | "native_onboarding" | "metrics" | "business_media";

/**
 * Distributed rate limit backed by Supabase. The client address is HMACed before
 * storage so the database never needs to retain raw IP addresses.
 * Fails closed if the secret or the database-side migration is missing.
 */
export async function enforceApiRateLimit(
  request: Request,
  scope: ApiRateLimitScope,
  limit: number,
  windowSeconds: number,
): Promise<NextResponse | null> {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) {
    return NextResponse.json(
      { message: "El servicio está temporalmente no disponible." },
      { status: 503, headers: rateLimitHeaders() },
    );
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = request.headers.get("x-real-ip")?.trim() || forwarded || "unknown";
  const keyHash = createHmac("sha256", secret).update(`${scope}:${address}`).digest("hex");

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("consume_api_rate_limit", {
      p_scope: scope,
      p_key_hash: keyHash,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });

    if (error || data !== true) {
      const blocked = !error && data === false;
      return NextResponse.json(
        { message: blocked ? "Has realizado demasiadas solicitudes. Espera un momento e inténtalo de nuevo." : "El servicio está temporalmente no disponible." },
        { status: blocked ? 429 : 503, headers: rateLimitHeaders(blocked ? Math.ceil(windowSeconds / 60) : undefined) },
      );
    }
    return null;
  } catch {
    return NextResponse.json(
      { message: "El servicio está temporalmente no disponible." },
      { status: 503, headers: rateLimitHeaders() },
    );
  }
}

function rateLimitHeaders(retryAfterMinutes?: number) {
  const headers = new Headers({
    "Cache-Control": "private, no-store, max-age=0",
    Pragma: "no-cache",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });
  if (retryAfterMinutes) headers.set("Retry-After", String(retryAfterMinutes * 60));
  return headers;
}
