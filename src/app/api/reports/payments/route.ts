import { NextResponse } from "next/server";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { KINDS, METHODS, STATUSES } from "@/features/payments-report/data";
import { requireBusinessManager } from "@/lib/auth/guards";
import type { LooseRpc } from "@/lib/billing/finalize";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Evita que un texto se ejecute como fórmula al abrirlo en Excel.
function cell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text) && typeof value !== "number") text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  try {
    const { supabase, business } = await getCurrentBusiness();
    await requireBusinessManager(business.id);
    const { data: plan, error: planError } = await (createAdminClient() as unknown as LooseRpc).rpc("business_plan", { p_business: business.id });
    if (planError) return NextResponse.json({ error: "No se pudo verificar el plan." }, { status: 503 });
    if ((plan as { features?: Record<string, unknown> } | null)?.features?.advanced_reports !== true) return NextResponse.json({ error: "La exportación está disponible en Premium." }, { status: 403 });

    const requested = Number(new URL(request.url).searchParams.get("period"));
    const days = [7, 30, 90].includes(requested) ? requested : 90;
    const { data, error } = await supabase.from("payments")
      .select("created_at,amount,kind,method,status,reference,appointments(service_name,customers(name))")
      .eq("business_id", business.id)
      .gte("created_at", new Date(Date.now() - days * 86400000).toISOString())
      .order("created_at", { ascending: true })
      .limit(10000);
    if (error) return NextResponse.json({ error: "No se pudo generar el archivo." }, { status: 500 });

    const date = new Intl.DateTimeFormat("es-DO", { timeZone: business.timezone, dateStyle: "short", timeStyle: "short" });
    const rows: unknown[][] = [["Fecha", "Cliente", "Servicio", "Tipo", "Método", "Estado", "Referencia", "Importe RD$"]];
    for (const payment of data ?? []) {
      const appointment = Array.isArray(payment.appointments) ? payment.appointments[0] : payment.appointments;
      const customer = Array.isArray(appointment?.customers) ? appointment?.customers[0] : appointment?.customers;
      const amount = Number(payment.amount);
      rows.push([date.format(new Date(payment.created_at)), customer?.name, appointment?.service_name, KINDS[payment.kind] ?? payment.kind, METHODS[payment.method] ?? payment.method, STATUSES[payment.status] ?? payment.status, payment.reference, payment.kind === "refund" ? -Math.abs(amount) : amount]);
    }
    // La marca inicial hace que Excel muestre bien los acentos.
    const csv = "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="citafacilrd-cobros-${days}-dias.csv"`, "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
