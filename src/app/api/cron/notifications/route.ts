import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type QueuedNotification = {
  id: string;
  business_id: string;
  recipient: string | null;
  type: string;
  payload: Record<string, unknown> | null;
  attempts: number;
};

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
}

function emailContent(item: QueuedNotification): { subject: string; html: string } {
  const payload = item.payload ?? {};
  const customer = escapeHtml(payload.customer_name || "Cliente");
  const business = escapeHtml(payload.business_name || "tu negocio");
  const service = escapeHtml(payload.service_name || "tu servicio");
  const when = escapeHtml(payload.starts_at || "");
  const paymentUrl = typeof payload.payment_url === "string" && /^https:\/\//.test(payload.payment_url) ? payload.payment_url : "";
  const type = item.type;
  const subject = type.startsWith("reminder_")
    ? `Recordatorio de tu cita en ${business}`
    : type === "booking_confirmed" ? `Tu cita en ${business} está confirmada`
    : type === "booking_pending" ? `Recibimos tu solicitud de reserva en ${business}`
    : type === "cancelled" ? `Tu cita en ${business} fue cancelada`
    : type === "payment_confirmed" ? `Pago confirmado en ${business}`
    : type === "rescheduled" ? `Tu cita en ${business} fue actualizada`
    : `Información de tu cita en ${business}`;
  const intro = type === "reminder_24h" ? "Te recordamos que tienes una cita próximamente."
    : type === "reminder_2h" ? "Tu cita está programada para dentro de aproximadamente dos horas."
    : type === "booking_confirmed" ? "¡Tu reserva está confirmada! Te esperamos."
    : type === "cancelled" ? "Te informamos que tu cita fue cancelada."
    : type === "payment_confirmed" ? "Hemos confirmado el pago relacionado con tu cita."
    : type === "rescheduled" ? "La fecha u hora de tu cita fue actualizada."
    : type === "booking_pending" ? "Hemos recibido tu solicitud de reserva. Te avisaremos cuando quede confirmada."
    : "Aquí tienes una actualización sobre tu reserva.";
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#173b31"><h2>CitaFácil RD</h2><p>Hola ${customer},</p><p>${intro}</p><div style="padding:16px;background:#f3f7f1;border-radius:12px"><p><strong>Negocio:</strong> ${business}</p><p><strong>Servicio:</strong> ${service}</p>${when ? `<p><strong>Fecha:</strong> ${when}</p>` : ""}${paymentUrl ? `<p><a href="${escapeHtml(paymentUrl)}">Completar pago</a></p>` : ""}</div><p>Gracias por utilizar CitaFácil RD.</p></div>`;
  return { subject, html };
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    return NextResponse.json({ error: "Configura RESEND_API_KEY y RESEND_FROM_EMAIL." }, { status: 503 });
  }

  const admin = createAdminClient();
  const loose = admin as unknown as LooseRpc;
  const { data, error } = await loose.rpc("claim_notifications", { p_limit: 25 });
  if (error) return NextResponse.json({ error: "No se pudieron reclamar las notificaciones." }, { status: 500 });

  const queue = Array.isArray(data) ? data as QueuedNotification[] : [];
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const item of queue) {
    if (!item.id || !item.recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.recipient)) {
      await admin.from("notifications").update({ status: "skipped", error: "destinatario_invalido", locked_until: null }).eq("id", item.id);
      skipped++;
      continue;
    }

    // El plan efectivo se consulta en servidor: los recordatorios no se envían en planes sin esa función.
    if (item.type === "reminder_24h" || item.type === "reminder_2h") {
      const businessId = item.business_id;
      if (businessId) {
        const { data: plan } = await loose.rpc("business_plan", { p_business: businessId });
        const features = plan && typeof plan === "object" ? (plan as { features?: Record<string, unknown> }).features : null;
        if (features?.reminders !== true) {
          await admin.from("notifications").update({ status: "skipped", error: "funcion_no_incluida_en_plan", locked_until: null }).eq("id", item.id);
          skipped++;
          continue;
        }
      }
    }

    const content = emailContent(item);
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `citafacil-notification-${item.id}`,
        },
        body: JSON.stringify({ from, to: [item.recipient], subject: content.subject, html: content.html }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`resend_${response.status}`);
      const providerResult = await response.json() as { id?: string };
      await admin.from("notifications").update({
        status: "sent",
        sent_at: new Date().toISOString(),
        locked_until: null,
        provider_message_id: providerResult.id ?? null,
        error: null,
      }).eq("id", item.id);
      sent++;
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 240) : "envio_fallido";
      await admin.from("notifications").update({
        status: item.attempts >= 5 ? "failed" : "queued",
        error: message,
        locked_until: null,
      }).eq("id", item.id);
      failed++;
    }
  }

  return NextResponse.json({ processed: queue.length, sent, failed, skipped });
}

// Supabase pg_cron dispatches this worker with POST; keep GET for manual/host cron triggers.
export async function POST(request: Request) {
  return GET(request);
}
