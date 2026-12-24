export function AuthFeedback({ status, message }: { status: "success" | "error" | "idle"; message: string }) {
  if (status === "idle" || !message) return null;

  return (
    <div
      role={status === "error" ? "alert" : "status"}
      aria-live={status === "error" ? "assertive" : "polite"}
      className={`rounded-xl border px-3.5 py-3 text-sm leading-5 ${status === "error" ? "border-[#f0d0cb] bg-[#fff5f3] text-[#9e453a]" : "border-[#D5E3E6] bg-[#F5F8FA] text-[#0F3D47]"}`}
    >
      {message}
    </div>
  );
}
