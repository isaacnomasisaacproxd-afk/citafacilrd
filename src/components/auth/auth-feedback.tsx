export function AuthFeedback({ status, message }: { status: "success" | "error" | "idle"; message: string }) {
  if (status === "idle" || !message) return null;

  return (
    <div
      role={status === "error" ? "alert" : "status"}
      aria-live={status === "error" ? "assertive" : "polite"}
      className={`rounded-xl border px-3.5 py-3 text-sm leading-5 ${status === "error" ? "border-[#f0d0cb] bg-[#fff5f3] text-[#9e453a]" : "border-[#d7e9d8] bg-[#f2faf1] text-[#326b4c]"}`}
    >
      {message}
    </div>
  );
}
