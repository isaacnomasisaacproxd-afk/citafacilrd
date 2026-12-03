import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";

const tokenSchema = z.string().length(64).regex(/^[a-f0-9]+$/i);
const allowedTypes = new Map([["image/jpeg", "jpg"], ["image/png", "png"]]);
const maxFileBytes = 3 * 1024 * 1024;
const maxRequestBytes = maxFileBytes + 128 * 1024;

function privateJson(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0");
  headers.set("Pragma", "no-cache");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  return NextResponse.json(body, { ...init, headers });
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request, "payment_proof", 8, 60 * 60);
  if (rateLimit) return rateLimit;

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > maxRequestBytes) return privateJson({ message: "El comprobante supera el límite de 3 MB." }, { status: 413 });
  if (!request.body) return privateJson({ message: "No se recibió el archivo." }, { status: 400 });
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let requestBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      requestBytes += value.byteLength;
      if (requestBytes > maxRequestBytes) {
        await reader.cancel();
        return privateJson({ message: "El comprobante supera el límite de 3 MB." }, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    return privateJson({ message: "No se pudo recibir el archivo." }, { status: 400 });
  }

  const body = new Uint8Array(requestBytes);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  const safeRequest = new Request(request.url, { method: "POST", headers: request.headers, body });
  const form = await safeRequest.formData().catch(() => null);
  const token = tokenSchema.safeParse(form?.get("token"));
  const fields = z.object({ amount: z.coerce.number().positive().max(99999999), reference: z.string().trim().max(100), idempotencyKey: z.uuid() }).safeParse({ amount: form?.get("amount"), reference: form?.get("reference") ?? "", idempotencyKey: form?.get("idempotencyKey") });
  const file = form?.get("file");
  if (!token.success || !fields.success || !(file instanceof File)) return privateJson({ message: "Revisa los datos y adjunta un comprobante válido." }, { status: 400 });

  const extension = allowedTypes.get(file.type);
  if (!extension || file.size < 1 || file.size > maxFileBytes) return privateJson({ message: "Sube una imagen PNG o JPG de hasta 3 MB." }, { status: 400 });
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  if (!(extension === "jpg" ? isJpeg : isPng)) return privateJson({ message: "El contenido no coincide con el formato de imagen." }, { status: 400 });

  try {
    const admin = createAdminClient();
    const { data: appointment } = await admin.from("appointments").select("id,business_id,status").eq("access_token", token.data).maybeSingle();
    if (!appointment || !["pending_payment", "confirmed"].includes(appointment.status)) return privateJson({ message: "Esta reserva no acepta comprobantes." }, { status: 404 });
    const { data: settings } = await admin.from("business_settings").select("accepts_transfer").eq("business_id", appointment.business_id).maybeSingle();
    if (!settings?.accepts_transfer) return privateJson({ message: "El negocio no acepta transferencias." }, { status: 422 });

    const folder = `${appointment.business_id}/${appointment.id}`;
    const [{ data: payments, error: paymentsError }, { data: existingFiles, error: filesError }, { count: pendingPayments, error: pendingError }] = await Promise.all([
      admin.from("payments").select("proof_path,created_at").eq("appointment_id", appointment.id),
      admin.storage.from("payment-proofs").list(folder, { limit: 1000 }),
      admin.from("payments").select("id", { count: "exact", head: true }).eq("appointment_id", appointment.id).eq("status", "pending"),
    ]);
    if (paymentsError || filesError || pendingError) return privateJson({ message: "No pudimos validar el límite de comprobantes." }, { status: 503 });
    const referencedPaths = new Set((payments ?? []).map((payment) => payment.proof_path).filter((path): path is string => Boolean(path)));
    const unreferenced = (existingFiles ?? []).filter((entry) => entry.id && !referencedPaths.has(`${folder}/${entry.name}`));
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const stale = unreferenced.filter((entry) => entry.created_at && Date.parse(entry.created_at) < oneDayAgo);
    let staleRemoved = new Set<string>();
    if (stale.length) {
      const { error } = await admin.storage.from("payment-proofs").remove(stale.map((entry) => `${folder}/${entry.name}`));
      if (!error) staleRemoved = new Set(stale.map((entry) => entry.name));
    }
    const currentOrphans = unreferenced.filter((entry) => !staleRemoved.has(entry.name));
    if (currentOrphans.length >= 10) return privateJson({ message: "Este enlace alcanzó el límite temporal de cargas de comprobantes." }, { status: 429 });
    const lastHour = Date.now() - 60 * 60 * 1000;
    const recentPayments = (payments ?? []).filter((payment) => Date.parse(payment.created_at) >= lastHour).length;
    if (recentPayments >= 10) return privateJson({ message: "Este enlace alcanzó el límite temporal de reportes de pago." }, { status: 429 });
    if ((pendingPayments ?? 0) >= 5) return privateJson({ message: "El negocio ya tiene cinco pagos pendientes por revisar." }, { status: 429 });

    const path = `${folder}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await admin.storage.from("payment-proofs").upload(path, await file.arrayBuffer(), { contentType: file.type, cacheControl: "60", upsert: false });
    if (uploadError) return privateJson({ message: "No pudimos guardar la imagen. Inténtalo otra vez." }, { status: 503 });

    const { data: payment, error: paymentError } = await admin.rpc("submit_transfer_reference", {
      p_token: token.data,
      p_amount: fields.data.amount,
      p_reference: fields.data.reference,
      p_proof_path: path,
      p_idempotency_key: fields.data.idempotencyKey,
    });
    if (paymentError) {
      // Keep the object for reconciliation: a transport error can be ambiguous about commit status.
      return privateJson({ message: paymentError.message.includes("pago_excede_precio") ? "El monto supera el balance pendiente." : "No se pudo registrar la transferencia." }, { status: 409 });
    }
    if (payment?.proof_path !== path) await admin.storage.from("payment-proofs").remove([path]);
    revalidatePath(`/reserva/${token.data}`);
    return privateJson({ ok: true }, { status: 201 });
  } catch {
    return privateJson({ message: "El servicio de comprobantes no está configurado." }, { status: 503 });
  }
}
