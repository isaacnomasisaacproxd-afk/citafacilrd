"use client";

import { useEffect, useRef, useState } from "react";

const HOLD_MS = 1200;

// Mantener presionado evita cancelar una cita con un toque accidental.
export function HoldButton({ label, disabled, onConfirm }: { label: string; disabled?: boolean; onConfirm: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const stop = () => { window.clearTimeout(timer.current); timer.current = undefined; setHolding(false); };
  const start = () => {
    if (disabled || timer.current) return;
    setHolding(true);
    timer.current = window.setTimeout(() => { stop(); onConfirm(); }, HOLD_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const isKey = (key: string) => key === " " || key === "Enter";

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(event) => { if (event.button === 0) start(); }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => { if (isKey(event.key)) { event.preventDefault(); if (!event.repeat) start(); } }}
      onKeyUp={(event) => { if (isKey(event.key)) { event.preventDefault(); stop(); } }}
      // Lectores de pantalla activan con un clic sin puntero: se pide confirmación.
      onClick={(event) => { if (event.detail === 0 && !disabled && window.confirm("¿Deseas cancelar esta cita?")) onConfirm(); }}
      className="relative min-h-11 touch-manipulation select-none overflow-hidden rounded-xl border border-[#D5E3E6] bg-white px-4 text-sm font-semibold text-[#0F3D47] disabled:opacity-60"
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-[#F59E7B]" style={{ width: holding ? "100%" : "0%", transition: holding ? `width ${HOLD_MS}ms linear` : "width 180ms" }} />
      <span className="relative">{label}</span>
    </button>
  );
}
