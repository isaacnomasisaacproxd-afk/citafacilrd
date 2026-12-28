import { z } from "zod";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";

const schema = z.object({ step: z.enum(["home", "directory", "business", "booking", "booked"]), slug: z.string().regex(/^[a-z0-9-]{1,80}$/i).optional() });

export async function POST(request: Request) {
  // Solo se cuentan avisos enviados desde esta misma web.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!origin || new URL(origin).host !== host || !parsed.success) return new Response(null, { status: 400 });
  const limited = await enforceApiRateLimit(request, "metrics", 120, 5 * 60);
  if (limited?.status === 429) return limited;
  try {
    await (createAdminClient() as unknown as LooseRpc).rpc("record_step", { p_step: parsed.data.step, p_slug: parsed.data.slug ?? null });
  } catch {
    // Medir nunca debe afectar al visitante.
  }
  return new Response(null, { status: 204 });
}
