import { NextResponse } from "next/server";
import { z } from "zod";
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

const maxBookingBodyBytes = 16 * 1024;

async function readBookingJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413 | 415 }> {
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/json") return { ok: false, status: 415 };
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > maxBookingBodyBytes) return { ok: false, status: 413 };
  if (!request.body) return { ok: false, status: 400 };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBookingBodyBytes) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(bytes)) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}

const bookingSchema = z.object({
  businessSlug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  serviceId: z.uuid(),
  employeeId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
  idempotencyKey: z.uuid(),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(40),
  customerEmail: z.email().max(254).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request, "public_booking", 10, 15 * 60);
  if (rateLimit) return rateLimit;

  const body = await readBookingJson(request);
  if (!body.ok) {
    const message = body.status === 413
      ? "La solicitud supera el tamaño permitido."
      : body.status === 415
        ? "Envía los datos de la reserva en formato JSON."
        : "El cuerpo de la solicitud no es válido.";
    return privateJson({ message }, { status: body.status });
  }
  const parsed = bookingSchema.safeParse(body.value);
  if (!parsed.success) return privateJson({ message: "Revisa tus datos e inténtalo de nuevo." }, { status: 400 });

  try {
    const admin = createAdminClient();
    const { data: business } = await admin.from("businesses").select("id,name,status").eq("slug", parsed.data.businessSlug).eq("status", "active").maybeSingle();
    if (!business) return privateJson({ message: "Este negocio no está disponible para reservas." }, { status: 404 });

    const { data: previous, error: lookupError } = await admin.from("appointments").select("access_token,service_id,employee_id,starts_at,customer_id,status").eq("business_id", business.id).eq("idempotency_key", parsed.data.idempotencyKey).maybeSingle();
    if (lookupError) return privateJson({ message: "No pudimos validar el intento de reserva. Inténtalo de nuevo." }, { status: 503 });
    if (previous) {
      const { data: previousCustomer } = await admin.from("customers").select("name,phone,email").eq("id", previous.customer_id).eq("business_id", business.id).maybeSingle();
      const sameRequest = previous.service_id === parsed.data.serviceId
        && previous.employee_id === parsed.data.employeeId
        && new Date(previous.starts_at).getTime() === new Date(parsed.data.startsAt).getTime()
        && previousCustomer?.name === parsed.data.customerName
        && previousCustomer?.phone === parsed.data.customerPhone
        && (previousCustomer?.email ?? "") === (parsed.data.customerEmail || "");
      if (!sameRequest) return privateJson({ message: "Este intento ya fue usado. Elige nuevamente el horario." }, { status: 409 });
      return privateJson({ token: previous.access_token, startsAt: previous.starts_at, businessName: business.name, status: previous.status }, { status: 200 });
    }

    const { data: appointment, error } = await admin.rpc("create_appointment", {
      p_business_id: business.id,
      p_service_id: parsed.data.serviceId,
      p_employee_id: parsed.data.employeeId,
      p_starts_at: parsed.data.startsAt,
      p_customer_name: parsed.data.customerName,
      p_customer_phone: parsed.data.customerPhone,
      p_customer_email: parsed.data.customerEmail || "",
      p_idempotency_key: parsed.data.idempotencyKey,
    });

    if (error || !appointment) {
      const message = error?.message.toLowerCase() ?? "";
      if (message.includes("slot") || message.includes("horario") || message.includes("disponible")) return privateJson({ message: "Ese horario acaba de ocuparse. Elige otro y vuelve a intentarlo." }, { status: 409 });
      return privateJson({ message: "No pudimos completar la reserva. Verifica tus datos e inténtalo otra vez." }, { status: 422 });
    }

    return privateJson({ token: appointment.access_token, startsAt: appointment.starts_at, endsAt: appointment.ends_at, businessName: business.name, status: appointment.status }, { status: 201 });
  } catch {
    return privateJson({ message: "El servicio de reservas aún no está configurado. Inténtalo más tarde." }, { status: 503 });
  }
}
