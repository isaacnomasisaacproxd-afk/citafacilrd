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

export async function GET() {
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

    const now = new Date();
    const from = new Date(now);
    from.setDate(from.getDate() - 89);
    from.setHours(0, 0, 0, 0);
    const { data, error } = await supabase
      .from("appointments")
      .select("starts_at,service_name,service_price,status")
      .eq("business_id", business.id)
      .gte("starts_at", from.toISOString())
      .lte("starts_at", now.toISOString())
      .order("starts_at", { ascending: true })
      .limit(10000);
    if (error) return NextResponse.json({ error: "No se pudo generar el reporte." }, { status: 500 });

    const rows = [
      ["Fecha", "Servicio", "Importe", "Estado"],
      ...(data ?? []).map((item) => [
        new Intl.DateTimeFormat("sv-SE", { timeZone: business.timezone, dateStyle: "short", timeStyle: "medium" }).format(new Date(item.starts_at)),
        item.service_name,
        Number(item.service_price ?? 0).toFixed(2),
        item.status,
      ]),
    ];
    const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="citafacilrd-reporte-90-dias.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
