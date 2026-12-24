import type { HTMLAttributes } from "react";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-[#F5F8FA] text-[#3D6770]",
  success: "bg-[#F5F8FA] text-[#0F3D47]",
  warning: "bg-[#f7f0d9] text-[#836b25]",
  danger: "bg-[#fae9e6] text-[#a2463b]",
  info: "bg-[#e8f0f6] text-[#386583]",
};

export function StatusBadge({ tone = "neutral", className = "", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${toneClasses[tone]} ${className}`} {...props} />;
}

const statusStyles: Record<string, { label: string; tone: Tone }> = {
  pending_payment: { label: "Pendiente de pago", tone: "warning" },
  confirmed: { label: "Confirmada", tone: "success" },
  cancelled: { label: "Cancelada", tone: "danger" },
  completed: { label: "Completada", tone: "info" },
  no_show: { label: "No asistió", tone: "neutral" },
  expired: { label: "Expirada", tone: "neutral" },
  pending: { label: "Pendiente", tone: "warning" },
  active: { label: "Activa", tone: "success" },
  suspended: { label: "Suspendida", tone: "danger" },
  rejected: { label: "Rechazada", tone: "danger" },
  paid: { label: "Pagado", tone: "success" },
  verified: { label: "Verificado", tone: "success" },
  submitted: { label: "Por verificar", tone: "warning" },
  failed: { label: "Fallido", tone: "danger" },
};

export function AppointmentStatusBadge({ status }: { status: string }) {
  const display = statusStyles[status] ?? { label: status.replaceAll("_", " "), tone: "neutral" as const };
  return <StatusBadge tone={display.tone}>{display.label}</StatusBadge>;
}
