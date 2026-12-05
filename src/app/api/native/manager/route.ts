import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/read-json-body";
import { authorizeNativeManager } from "@/lib/native-api-auth";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("appointment_status"), businessId: z.uuid(), appointmentId: z.uuid(), status: z.enum(["confirmed", "cancelled", "completed", "no_show"]) }),
  z.object({ action: z.literal("verify_payment"), businessId: z.uuid(), paymentId: z.uuid(), approve: z.boolean() }),
]);

export async function POST(request: Request) {
  const body = await readJsonBody(request, 16 * 1024);
  if (!body.ok) return NextResponse.json({ message: "El cuerpo de la solicitud no es válido." }, { status: body.status });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ message: "La solicitud no es válida." }, { status: 400 });
  const access = await authorizeNativeManager(request, parsed.data.businessId);
  if ("response" in access) return access.response;
  const actor = access.user.id;
  const result = parsed.data.action === "appointment_status"
    ? await access.admin.rpc("change_appointment_status", { p_actor: actor, p_appointment: parsed.data.appointmentId, p_to: parsed.data.status })
    : await access.admin.rpc("verify_payment", { p_actor: actor, p_payment: parsed.data.paymentId, p_approve: parsed.data.approve });
  if (result.error) return NextResponse.json({ message: "No se pudo guardar el cambio. Actualiza la pantalla e inténtalo otra vez." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
