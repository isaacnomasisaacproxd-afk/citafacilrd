"use client";

import { useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

// Abre WhatsApp con el mensaje escrito; el negocio decide enviarlo.
export function ReminderButton({ appointmentId, startsAt, phone, message }: { appointmentId: string; startsAt: string; phone: string; message: string }) {
  // Si la cita cambia de hora, vuelve a quedar pendiente.
  const key = `citafacil-recordado-${appointmentId}-${startsAt}`;
  const [clicked, setClicked] = useState(false);
  // En el servidor no hay almacenamiento: allí siempre aparece como pendiente.
  const saved = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(key) === "1"; } catch { return false; } }, () => false);
  const opened = clicked || saved;

  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;

  return (
    <a
      href={`https://wa.me/${digits.length === 10 ? "1" : ""}${digits}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noreferrer"
      onClick={() => { setClicked(true); try { localStorage.setItem(key, "1"); } catch {} }}
      className={`w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${opened ? "border border-[#D5E3E6] text-[#3D6770]" : "bg-[#F59E7B] text-[#0F3D47]"}`}
    >
      {opened ? "✓ Recordatorio abierto" : "Recordar por WhatsApp"}
    </a>
  );
}
