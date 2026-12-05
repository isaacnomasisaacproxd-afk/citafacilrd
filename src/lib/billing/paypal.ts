import "server-only";

function baseUrl(): string {
  const environment = (process.env.PAYPAL_ENV || "live").trim().toLowerCase();
  if (environment === "sandbox") return "https://api-m.sandbox.paypal.com";
  if (environment === "live") return "https://api-m.paypal.com";
  throw new Error("paypal_entorno_invalido");
}

export function paypalConfigured(): boolean {
  return Boolean(process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim());
}

export type PaypalCaptureData = {
  id?: string;
  status?: string;
  custom_id?: string;
  amount?: { currency_code?: string; value?: string };
  seller_receivable_breakdown?: {
    paypal_fee?: { currency_code?: string; value?: string };
    net_amount?: { currency_code?: string; value?: string };
  };
};

export type PaypalOrder = {
  id?: string;
  status?: string;
  purchase_units?: Array<{ custom_id?: string; payments?: { captures?: PaypalCaptureData[] } }>;
  links?: Array<{ href: string; rel: string }>;
};

function failure(prefix: string, status: number, text: string): Error {
  let detail = "";
  try {
    const body = JSON.parse(text) as { name?: string; error?: string; debug_id?: string; details?: Array<{ issue?: string; field?: string }> };
    detail = [body.details?.[0]?.issue ?? body.error ?? body.name, body.details?.[0]?.field, body.debug_id].filter(Boolean).join("|");
  } catch {
    detail = "";
  }
  return new Error(`${prefix}_${status}${detail ? `:${detail}` : ""}`);
}

async function getAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const secret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !secret) throw new Error("paypal_no_configurado");
  const basic = Buffer.from(`${clientId}:${secret}`).toString("base64");
  const res = await fetch(`${baseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) throw failure("paypal_auth", res.status, await res.text());
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("paypal_auth_sin_token");
  return json.access_token;
}

export async function createPaypalOrder(input: {
  amountUsd: string;
  description: string;
  customId: string;
  returnUrl: string;
  cancelUrl: string;
  requestId: string;
}): Promise<{ orderId: string; approveUrl: string }> {
  const token = await getAccessToken();
  const res = await fetch(`${baseUrl()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": input.requestId,
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: "membresia",
          custom_id: input.customId,
          description: input.description.slice(0, 120),
          amount: { currency_code: "USD", value: input.amountUsd },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "CitaFacilRD",
            user_action: "PAY_NOW",
            shipping_preference: "NO_SHIPPING",
            return_url: input.returnUrl,
            cancel_url: input.cancelUrl,
          },
        },
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw failure("paypal_orden", res.status, await res.text());
  const order = (await res.json()) as PaypalOrder;
  const link = order.links?.find((item) => item.rel === "payer-action") ?? order.links?.find((item) => item.rel === "approve");
  if (!order.id || !link?.href) throw new Error("paypal_orden_sin_enlace");
  return { orderId: order.id, approveUrl: link.href };
}

export async function getPaypalOrder(orderId: string): Promise<PaypalOrder> {
  if (!/^[A-Za-z0-9]{8,40}$/.test(orderId)) throw new Error("paypal_order_id_invalido");
  const token = await getAccessToken();
  const res = await fetch(`${baseUrl()}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw failure("paypal_consulta", res.status, await res.text());
  return (await res.json()) as PaypalOrder;
}

export async function capturePaypalOrder(orderId: string): Promise<PaypalOrder> {
  const token = await getAccessToken();
  const res = await fetch(`${baseUrl()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": `capture-${orderId}`,
    },
    body: "{}",
    cache: "no-store",
  });
  if (res.ok) return (await res.json()) as PaypalOrder;
  const detail = await res.text();
  if (res.status === 422 && detail.includes("ORDER_ALREADY_CAPTURED")) return getPaypalOrder(orderId);
  throw failure("paypal_captura", res.status, detail);
}

export async function verifyPaypalWebhook(headers: Headers, event: unknown): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) throw new Error("paypal_webhook_no_configurado");
  const token = await getAccessToken();
  const res = await fetch(`${baseUrl()}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      auth_algo: headers.get("paypal-auth-algo"),
      cert_url: headers.get("paypal-cert-url"),
      transmission_id: headers.get("paypal-transmission-id"),
      transmission_sig: headers.get("paypal-transmission-sig"),
      transmission_time: headers.get("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw failure("paypal_verificacion", res.status, await res.text());
  const json = (await res.json()) as { verification_status?: string };
  return json.verification_status === "SUCCESS";
}
