export type Step = "home" | "directory" | "business" | "booking" | "booked";

// Cuenta cada paso una vez por visita. No usa cookies ni identifica a nadie.
export function recordStep(step: Step, slug?: string) {
  try {
    const key = `citafacil-paso-${step}-${slug ?? ""}`;
    if (step !== "booked") {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    }
    void fetch("/api/metrics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step, slug }), keepalive: true }).catch(() => {});
  } catch {}
}
