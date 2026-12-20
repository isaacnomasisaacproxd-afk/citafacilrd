export type PlanInput = {
  id: string;
  code: string;
  name: string;
  price_dop: number | null;
  price_usd: number | null;
  max_employees: number | null;
  max_appointments_month: number | null;
  features: unknown;
};

export type Plan = {
  id: string;
  code: string;
  name: string;
  priceDop: number | null;
  priceUsd: number | null;
  maxEmployees: number | null;
  maxAppointments: number | null;
  features: Record<string, boolean | number>;
};

export const MONTH_OPTIONS = [1, 3, 6, 12] as const;

export function toPlan(row: PlanInput): Plan {
  const features: Record<string, boolean | number> = {};
  if (typeof row.features === "object" && row.features !== null && !Array.isArray(row.features)) {
    for (const [key, value] of Object.entries(row.features as Record<string, unknown>)) {
      if (typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) {
        features[key] = value;
      }
    }
  }
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    priceDop: row.price_dop === null ? null : Number(row.price_dop),
    priceUsd: row.price_usd === null ? null : Number(row.price_usd),
    maxEmployees: row.max_employees,
    maxAppointments: row.max_appointments_month,
    features,
  };
}

export function sortPlans(plans: Plan[]): Plan[] {
  return [...plans].sort((a, b) => (a.priceUsd ?? 0) - (b.priceUsd ?? 0));
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(amount);
}

export function totalUsd(plan: Plan, months: number): number {
  return Math.round((plan.priceUsd ?? 0) * months * 100) / 100;
}

export function totalDop(plan: Plan, months: number): number {
  return Math.round((plan.priceDop ?? 0) * months * 100) / 100;
}

const FEATURE_LABELS: Array<[string, string]> = [
  ["deposits", "Depósitos y comprobantes de pago"],
  ["reminders", "Recordatorios a tus clientes"],
  ["stats", "Estadísticas del negocio"],
  ["page_customization", "Página pública personalizable"],
  ["advanced_reports", "Reportes avanzados"],
  ["priority_support", "Soporte prioritario"],
  ["chatbot", "Chatbot con inteligencia artificial para atender consultas de clientes"],
];

export function planHighlights(plan: Plan): string[] {
  const items: string[] = [];
  items.push(
    plan.maxEmployees === null
      ? "Profesionales ilimitados"
      : plan.maxEmployees === 1
        ? "1 profesional"
        : `Hasta ${plan.maxEmployees} profesionales`,
  );
  items.push(plan.maxAppointments === null ? "Citas ilimitadas cada mes" : `Hasta ${plan.maxAppointments} citas al mes`);
  for (const [key, label] of FEATURE_LABELS) {
    if (plan.features[key] === true) items.push(label);
  }

  const chatbotLimit = plan.features.chatbot_monthly_messages;
  if (plan.features.chatbot === true && typeof chatbotLimit === "number" && chatbotLimit > 0) {
    items.push(`Hasta ${chatbotLimit.toLocaleString("es-DO")} mensajes del chatbot al mes`);
  }

  return items;
}
