"use client";

import { useState } from "react";

const chip = "rounded-full border border-[#0F3D47] px-4 py-2 text-sm font-semibold text-[#0F3D47]";

// El enlace de la cita es privado: el cliente decide dónde guardarlo.
export function SaveLink() {
  const [status, setStatus] = useState("");
  return (
    <div className="mt-4 rounded-2xl bg-[#F5F8FA] p-4">
      <p className="mb-3 text-sm font-semibold text-[#0F3D47]">Guarda este enlace para ver o cancelar tu cita</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip} onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); setStatus("Enlace copiado"); } catch { setStatus("No se pudo copiar. Guarda esta página en tus marcadores."); } }}>Copiar enlace</button>
        <button type="button" className={chip} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Mi cita (enlace privado): ${window.location.href}`)}`, "_blank", "noopener")}>Guardar en mi WhatsApp</button>
      </div>
      <p role="status" className="mt-2 text-xs text-[#3D6770]">{status}</p>
    </div>
  );
}
