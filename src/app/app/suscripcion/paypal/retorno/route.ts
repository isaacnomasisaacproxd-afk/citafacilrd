import { NextResponse, type NextRequest } from "next/server";
import { AuthorizationError, getCurrentUser, requireBusinessManager } from "@/lib/auth/guards";
import { finalizePaypalCapture, parseCustomId } from "@/lib/billing/finalize";
import { capturePaypalOrder, getPaypalOrder } from "@/lib/billing/paypal";

export const dynamic = "force-dynamic";

function back(request: NextRequest, params: Record<string, string>) {
  const target = new URL("/app/suscripcion", process.env.NEXT_PUBLIC_SITE_URL || request.url);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  return NextResponse.redirect(target);
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_SITE_URL || request.url));

  const orderId = request.nextUrl.searchParams.get("token") ?? "";
  if (!/^[A-Za-z0-9]{8,40}$/.test(orderId)) return back(request, { error: "datos" });

  try {
    // Inspect the order and authorize its business owner before performing capture.
    const pendingOrder = await getPaypalOrder(orderId);
    const pendingUnit = pendingOrder.purchase_units?.[0];
    const parsed = parseCustomId(pendingUnit?.custom_id);
    if (!parsed) return back(request, { error: "datos", ref: orderId });
    await requireBusinessManager(parsed.businessId);

    const order = await capturePaypalOrder(orderId);
    const unit = order.purchase_units?.[0];
    const capture = unit?.payments?.captures?.[0];
    if (!capture) return back(request, { pago: "pendiente" });
    const customId = capture.custom_id ?? unit?.custom_id;
    if (customId !== pendingUnit?.custom_id) return back(request, { error: "datos", ref: orderId });

    const result = await finalizePaypalCapture({ ...capture, custom_id: customId }, `return:${capture.id ?? orderId}`, order);
    if (result.ok) return back(request, { pago: "ok" });
    if (result.reason === "incompleto") return back(request, { pago: "pendiente" });
    return back(request, { error: result.reason === "servidor" ? "activacion" : result.reason, ref: orderId });
  } catch (error) {
    if (error instanceof AuthorizationError) return back(request, { error: "permiso" });
    console.error("paypal_return_error", orderId, error instanceof Error ? error.message : "desconocido");
    return back(request, { error: "paypal", ref: orderId });
  }
}
