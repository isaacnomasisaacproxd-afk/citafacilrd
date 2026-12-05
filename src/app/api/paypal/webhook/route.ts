import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readBoundedJson, invalidJsonResponse } from "@/lib/security/request-body";
import { finalizePaypalCapture } from "@/lib/billing/finalize";
import { verifyPaypalWebhook, type PaypalCaptureData } from "@/lib/billing/paypal";

export const dynamic = "force-dynamic";

type PaypalEvent = { id: string; event_type: string; resource?: PaypalCaptureData };

const eventSchema = z.object({
  id: z.string().min(1).max(200),
  event_type: z.string().min(1).max(120),
  resource: z.record(z.string(), z.unknown()).optional(),
}).passthrough();

export async function POST(request: NextRequest) {
  const body = await readBoundedJson(request, 128 * 1024);
  if (!body.ok) return invalidJsonResponse(body.status);
  const parsed = eventSchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const event = parsed.data as PaypalEvent;

  let verified = false;
  try {
    verified = await verifyPaypalWebhook(request.headers, event);
  } catch (error) {
    console.error("paypal_webhook_verify_error", error instanceof Error ? error.message : "desconocido");
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  if (!verified) return NextResponse.json({ ok: false }, { status: 400 });

  if (event.event_type !== "PAYMENT.CAPTURE.COMPLETED" || !event.resource || !event.id) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const result = await finalizePaypalCapture(event.resource, event.id, event);
  if (!result.ok && result.reason === "servidor") return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: result.ok });
}
