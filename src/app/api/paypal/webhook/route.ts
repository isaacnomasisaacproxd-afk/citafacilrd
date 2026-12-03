import { NextResponse, type NextRequest } from "next/server";
import { finalizePaypalCapture } from "@/lib/billing/finalize";
import { verifyPaypalWebhook, type PaypalCaptureData } from "@/lib/billing/paypal";

export const dynamic = "force-dynamic";

type PaypalEvent = { id?: string; event_type?: string; resource?: PaypalCaptureData };

export async function POST(request: NextRequest) {
  const raw = await request.text();
  let event: PaypalEvent;
  try {
    event = JSON.parse(raw) as PaypalEvent;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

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
