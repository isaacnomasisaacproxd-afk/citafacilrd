import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateNativeRequest } from "@/lib/native-api-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { readBoundedJson, invalidJsonResponse } from "@/lib/security/request-body";

const schema = z.object({
  name: z.string().trim().min(2).max(120), slug: z.string().trim().toLowerCase().min(3).max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category: z.string().trim().min(2).max(80), phone: z.string().trim().max(40), address: z.string().trim().max(240),
  employeeName: z.string().trim().min(2).max(120), serviceName: z.string().trim().min(2).max(120),
  price: z.number().finite().min(0).max(9999999), duration: z.number().int().min(5).max(720),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
}).refine((data) => data.endTime > data.startTime, { path: ["endTime"], message: "La hora de cierre debe ser posterior." });

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request, "native_onboarding", 5, 60 * 60);
  if (rateLimit) return rateLimit;
  const authenticated = await authenticateNativeRequest(request);
  if (!authenticated) return NextResponse.json({ message: "Inicia sesión para continuar." }, { status: 401 });
  const body = await readBoundedJson(request, 16 * 1024);
  if (!body.ok) return invalidJsonResponse(body.status);
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Revisa los datos del negocio." }, { status: 400 });

  try {
    const data = parsed.data;
    const admin = createAdminClient();
    const { data: businessId, error } = await admin.rpc("onboard_business", {
      p_user_id: authenticated.user.id,
      p_data: {
        slug: data.slug, name: data.name, category: data.category, phone: data.phone || null, address: data.address || null,
        timezone: "America/Santo_Domingo",
        employees: [{ name: data.employeeName, hours: data.weekdays.map((weekday) => ({ weekday, start_time: data.startTime, end_time: data.endTime })), services: [{ name: data.serviceName, price: data.price, duration_minutes: data.duration }] }],
      },
    });
    if (error || !businessId) return NextResponse.json({ message: error?.message.includes("slug_en_uso") ? "Ese enlace ya está ocupado." : "No se pudo crear el negocio. Revisa los datos." }, { status: 422 });
    return NextResponse.json({ businessId }, { status: 201 });
  } catch {
    return NextResponse.json({ message: "Configura el secreto del servidor para completar el registro." }, { status: 503 });
  }
}
