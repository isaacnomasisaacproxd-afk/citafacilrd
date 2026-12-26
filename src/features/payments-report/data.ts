export type PaymentRow = { amount: number; kind: string; method: string; status: string; created_at: string };

export const METHODS: Record<string, string> = { cash: "Efectivo", card_pos: "Tarjeta (POS)", bank_transfer: "Transferencia", payment_link: "Enlace de pago", azul: "Azul", cardnet: "CardNet", paypal: "PayPal" };
export const KINDS: Record<string, string> = { deposit: "Anticipo", balance: "Saldo", full: "Pago completo", refund: "Devolución" };
export const STATUSES: Record<string, string> = { pending: "Por verificar", verified: "Verificado", rejected: "Rechazado", refunded: "Devuelto" };

export const monthKey = (value: Date | string, timezone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit" }).format(new Date(value));

// Solo cuenta lo verificado; las devoluciones restan.
export function summarize(rows: PaymentRow[], timezone: string, now = new Date()) {
  const month = monthKey(now, timezone);
  let collected = 0;
  let waiting = 0;
  let waitingCount = 0;
  const byMethod: Record<string, number> = {};
  for (const row of rows) {
    const amount = Number(row.amount);
    if (row.status === "pending") { waiting += amount; waitingCount++; }
    if (row.status !== "verified" || monthKey(row.created_at, timezone) !== month) continue;
    const signed = row.kind === "refund" ? -Math.abs(amount) : amount;
    collected += signed;
    byMethod[row.method] = (byMethod[row.method] ?? 0) + signed;
  }
  return { collected, waiting, waitingCount, byMethod };
}
