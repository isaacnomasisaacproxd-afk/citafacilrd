import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { buildReply } from "@/features/whatsapp/reply";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Verificación que hace Meta al registrar el webhook.
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (expected && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === expected) return new Response(q.get("hub.challenge") ?? "");
  return new Response("Forbidden", { status: 403 });
}

function signed(body: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`sha256=${createHmac("sha256", secret).update(body).digest("hex")}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

type Incoming = { id: string; from: string; type: string; text?: { body?: string } };
type Payload = { entry?: { changes?: { value?: { metadata?: { phone_number_id?: string }; messages?: Incoming[] } }[] }[] };

export async function POST(request: Request) {
  const body = await request.text();
  if (!signed(body, request.headers.get("x-hub-signature-256"))) return new Response("Forbidden", { status: 403 });
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) return new Response("ok");

  let payload: Payload;
  try { payload = JSON.parse(body); } catch { return new Response("Bad request", { status: 400 }); }

  // Las tablas de WhatsApp no están en los tipos generados.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any;

  for (const change of (payload.entry ?? []).flatMap((e) => e.changes ?? [])) {
    const phoneId = change.value?.metadata?.phone_number_id;
    if (!phoneId || !/^\d+$/.test(phoneId)) continue;
    for (const message of change.value?.messages ?? []) {
      if (message.type !== "text" || !message.text?.body) continue;
      const { data: link } = await db.from("business_whatsapp").select("business_id,auto_reply").eq("phone_number_id", phoneId).maybeSingle();
      if (!link?.auto_reply) continue;

      const sender = createHash("sha256").update(message.from).digest("hex");
      const since = new Date(Date.now() - 3_600_000).toISOString();
      const { count } = await db.from("whatsapp_messages").select("message_id", { count: "exact", head: true }).eq("business_id", link.business_id).eq("sender_hash", sender).gte("created_at", since);
      if ((count ?? 0) >= 15) continue;
      // La clave primaria descarta los reenvíos de Meta.
      const { error: repeated } = await db.from("whatsapp_messages").insert({ message_id: message.id, business_id: link.business_id, sender_hash: sender });
      if (repeated) continue;

      const [{ data: business }, { data: services }] = await Promise.all([
        db.from("businesses").select("name,slug,address,phone,maps_url,status").eq("id", link.business_id).maybeSingle(),
        db.from("services").select("name,price,duration_minutes").eq("business_id", link.business_id).eq("active", true).order("name").limit(20),
      ]);
      if (business?.status !== "active") continue;

      const reply = buildReply(message.text.body.slice(0, 500), {
        name: business.name,
        address: business.address,
        phone: business.phone,
        mapsUrl: business.maps_url,
        bookingUrl: `${(process.env.NEXT_PUBLIC_SITE_URL ?? "https://citafacilrd.com").replace(/\/$/, "")}/${business.slug}/reservar`,
        services: (services ?? []).map((s: { name: string; price: number; duration_minutes: number }) => ({ name: s.name, price: s.price, minutes: s.duration_minutes })),
      });

      const sent = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION ?? "v26.0"}/${phoneId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to: message.from, type: "text", text: { body: reply.slice(0, 4000) } }),
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (!sent?.ok) console.error("WhatsApp: no se pudo enviar la respuesta", sent?.status ?? "sin conexión");
    }
  }
  return new Response("ok");
}
