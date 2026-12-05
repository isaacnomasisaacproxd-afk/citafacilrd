import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/read-json-body";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";

function privateJson(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0");
  headers.set("Pragma", "no-cache");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  return NextResponse.json(body, { ...init, headers });
}

const tokenSchema = z.string().length(64).regex(/^[a-f0-9]+$/i);

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request, "native_reservation_read", 30, 5 * 60);
  if (rateLimit) return rateLimit;

  const token = tokenSchema.safeParse(new URL(request.url).searchParams.get("token"));
  if (!token.success) return privateJson({ message: "Reserva no encontrada." }, { status: 404 });
  try {
    const admin = createAdminClient();
    const { data: appointment } = await admin.from("appointments").select("id,business_id,customer_id,service_id,employee_id,service_name,service_price,deposit_required,starts_at,ends_at,status").eq("access_token", token.data).maybeSingle();
    if (!appointment) return privateJson({ message: "Reserva no encontrada." }, { status: 404 });
    const [businessResult, customerResult, paymentResult] = await Promise.all([
      admin.from("businesses").select("name,slug,timezone,address").eq("id", appointment.business_id).maybeSingle(),
      admin.from("customers").select("name,phone").eq("id", appointment.customer_id).maybeSingle(),
      admin.from("payments").select("amount").eq("appointment_id", appointment.id).eq("status", "verified"),
    ]);
    const paidAmount = (paymentResult.data ?? []).reduce((sum, payment) => sum + Number(payment.amount), 0);
    const due = Math.max(0, (appointment.status === "pending_payment" ? Number(appointment.deposit_required) : Number(appointment.service_price)) - paidAmount);
    return privateJson({ appointment, business: businessResult.data, customer: customerResult.data, amountDue: due });
  } catch {
    return privateJson({ message: "Servicio de reservas no disponible." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request, "native_reservation_write", 10, 15 * 60);
  if (rateLimit) return rateLimit;

  const schema = z.discriminatedUnion("action", [
    z.object({ action: z.literal("cancel"), token: tokenSchema }),
    z.object({ action: z.literal("reschedule"), token: tokenSchema, newStart: z.iso.datetime({ offset: true }), employeeId: z.uuid() }),
  ]);
  const body = await readJsonBody(request, 16 * 1024);
  if (!body.ok) return privateJson({ message: "El cuerpo de la solicitud no es válido." }, { status: body.status });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return privateJson({ message: "Revisa los datos enviados." }, { status: 400 });
  try {
    const admin = createAdminClient();
    if (parsed.data.action === "cancel") {
      const { error } = await admin.rpc("customer_cancel_appointment", { p_token: parsed.data.token, p_reason: "Cancelada por el cliente desde la aplicación móvil." });
      if (error) return privateJson({ message: "No se pudo cancelar la cita." }, { status: 409 });
    } else {
      const { error } = await admin.rpc("customer_reschedule_appointment", { p_token: parsed.data.token, p_new_start: parsed.data.newStart, p_new_employee: parsed.data.employeeId });
      if (error) return privateJson({ message: "Ese horario ya no está disponible." }, { status: 409 });
    }
    return privateJson({ ok: true });
  } catch {
    return privateJson({ message: "Configura el secreto del servidor para gestionar la reserva." }, { status: 503 });
  }
}
