import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readBoundedJson, invalidJsonResponse } from "@/lib/security/request-body";
import { finalizePaypalCapture } from "@/lib/billing/finalize";
import { verifyPaypalWebhook, type PaypalCaptureData } from "@/lib/billing/paypal";

export const dynamic = "force-dynamic";

type PaypalEvent = { id: string; event_type: string; resource?: unknown };

const eventSchema = z.object({
  id: z.string().min(1).max(200),
  event_type: z.string().min(1).max(120),
  resource: z.unknown().optional(),
}).passthrough();

export async function POST(request: NextRequest) {
  const body = await readBoundedJson(request, 256 * 1024);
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

  if (event.event_type !== "PAYMENT.CAPTURE.COMPLETED") {
    return NextResponse.json({ ok: true, ignored: true });
  }
  const captureSchema = z.object({
    id: z.string().min(1).max(255),
    status: z.string().max(80).optional(),
    custom_id: z.string().max(120).optional(),
    amount: z.object({ currency_code: z.string().length(3).optional(), value: z.string().max(32).regex(/^\\d+(?:\\.\\d{1,2})?$/).optional() }).passthrough().optional(),
  }).passthrough();
  const capture = captureSchema.safeParse(event.resource);
  if (!capture.success) return NextResponse.json({ ok: false }, { status: 400 });

  const result = await finalizePaypalCapture(capture.data as PaypalCaptureData, event.id, event);
  if (!result.ok && result.reason === "servidor") return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: result.ok });
}
