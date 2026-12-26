import { NextResponse } from "next/server";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LooseRpc } from "@/lib/billing/finalize";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (["=", "+", "-", "@", "\t", "\r"].some((prefix) => text.startsWith(prefix))) text = "'" + text;
  return `"${text.replaceAll('"', '""')}"`;
}

function localDateKey(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? "01";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addDays(key: string, days: number) {
  const date = new Date(`${key}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  try {
    const { supabase, business } = await getCurrentBusiness();
    const admin = createAdminClient() as unknown as LooseRpc;
    const { data: planData, error: planError } = await admin.rpc("business_plan", { p_business: business.id });
    if (planError || !planData || typeof planData !== "object") {
      return NextResponse.json({ error: "No se pudo verificar el plan." }, { status: 503 });
    }
    const plan = planData as { features?: Record<string, unknown> };
    if (plan.features?.advanced_reports !== true) {
      return NextResponse.json({ error: "La exportación de reportes está disponible en Premium." }, { status: 403 });
    }

    const requested = Number(new URL(request.url).searchParams.get("period"));
    const days = [7, 30, 90].includes(requested) ? requested : 90;
    const now = new Date();
    const start = addDays(localDateKey(now, business.timezone), -(days - 1));
    // Include a full UTC day of padding so local midnight is covered for every supported timezone.
    const from = new Date(new Date(`${start}T00:00:00.000Z`).getTime() - 86400000);
    const { data, error } = await supabase
      .from("appointments")
      .select("starts_at,service_name,service_price,status")
      .eq("business_id", business.id)
      .gte("starts_at", from.toISOString())
      .lte("starts_at", now.toISOString())
      .order("starts_at", { ascending: true })
      .limit(10000);
    if (error) return NextResponse.json({ error: "No se pudo generar el reporte." }, { status: 500 });

    const inWindow = (data ?? []).filter((item) => localDateKey(new Date(item.starts_at), business.timezone) >= start);
    const rows = [
      ["Fecha", "Servicio", "Importe", "Estado"],
      ...inWindow.map((item) => [
        new Intl.DateTimeFormat("es-DO", { timeZone: business.timezone, dateStyle: "short", timeStyle: "medium" }).format(new Date(item.starts_at)),
        item.service_name,
        Number(item.service_price ?? 0).toFixed(2),
        ({ pending_payment: "Pendiente de pago", confirmed: "Confirmada", completed: "Completada", cancelled: "Cancelada", no_show: "No asistió" } as Record<string, string>)[item.status] ?? item.status,
      ]),
    ];
    const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="citafacilrd-reporte-${days}-dias.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
