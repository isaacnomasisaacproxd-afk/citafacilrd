import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/read-json-body";
import { finalizePaypalCapture } from "@/lib/billing/finalize";
import { verifyPaypalWebhook, type PaypalCaptureData } from "@/lib/billing/paypal";

export const dynamic = "force-dynamic";

const paypalEventSchema = z.object({
  id: z.string().min(1).max(255),
  event_type: z.string().min(1).max(120),
  resource: z.object({
    id: z.string().max(255).optional(),
    status: z.string().max(80).optional(),
    custom_id: z.string().max(120).optional(),
    amount: z.object({
      currency_code: z.string().length(3).optional(),
      value: z.string().max(32).regex(/^\\d+(?:\\.\\d{1,2})?$/).optional(),
    }).passthrough().optional(),
  }).passthrough().optional(),
}).passthrough();

export async function POST(request: Request) {
  const body = await readJsonBody(request, 256 * 1024);
  if (!body.ok) {
    return NextResponse.json({ ok: false }, { status: body.status });
  }
  const parsed = paypalEventSchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const event = parsed.data;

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
