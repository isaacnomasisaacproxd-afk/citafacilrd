import { NextResponse } from "next/server";
import { requireBusinessManager } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) return NextResponse.json({ message: "Pago no encontrado." }, { status: 404 });
  const supabase = await createClient();
  const { data: payment } = await supabase.from("payments").select("id,business_id,proof_path").eq("id", paymentId).maybeSingle();
  if (!payment?.proof_path) return NextResponse.json({ message: "El pago no tiene comprobante." }, { status: 404 });
  await requireBusinessManager(payment.business_id);

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from("payment-proofs").createSignedUrl(payment.proof_path, 90, { download: true });
  if (error || !data?.signedUrl) return NextResponse.json({ message: "No se pudo abrir el comprobante." }, { status: 503 });
  return NextResponse.redirect(data.signedUrl);
}
