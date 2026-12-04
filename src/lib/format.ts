export function formatDop(amount: number): string {
  return new Intl.NumberFormat("es-DO", {
    style: "currency",
    currency: "DOP",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatBusinessTime(instant: string, timezone: string): string {
  return new Intl.DateTimeFormat("es-DO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: isValidTimezone(timezone) ? timezone : "America/Santo_Domingo",
  }).format(new Date(instant));
}

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("es-DO", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}
