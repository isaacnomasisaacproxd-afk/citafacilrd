"use client";

import { useState } from "react";

const chip = "rounded-full border border-current px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5";

export function ShareLink({ path, name }: { path: string; name: string }) {
  const [copied, setCopied] = useState("");
  const url = () => `${window.location.origin}${path}`;
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={chip} onClick={async () => { try { await navigator.clipboard.writeText(url()); setCopied("Enlace copiado"); } catch { setCopied(url()); } }}>Copiar enlace</button>
      <button type="button" className={chip} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Reserva en ${name}: ${url()}`)}`, "_blank", "noopener")}>Compartir por WhatsApp</button>
      <span role="status" className="self-center text-xs">{copied}</span>
    </div>
  );
}
