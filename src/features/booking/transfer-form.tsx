"use client";

import { useState } from "react";
import { ArrowUpFromLine, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TransferForm({ token, amountDue, instructions }: { token: string; amountDue: number; instructions: string | null }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setResult(""); setIsSuccess(false);
    const form = new FormData(event.currentTarget);
    const image = form.get("proof");
    if (!(image instanceof File) || image.size === 0) { setBusy(false); setResult("Adjunta una imagen del comprobante."); return; }
    const upload = new FormData();
    upload.set("token", token);
    upload.set("amount", String(form.get("amount") ?? ""));
    upload.set("reference", String(form.get("reference") ?? ""));
    upload.set("idempotencyKey", idempotencyKey);
    upload.set("file", image);
    try {
      const response = await fetch("/api/appointment-payment-proof", { method: "POST", body: upload });
      const saved = await response.json().catch(() => ({})) as { ok?: boolean; message?: string };
      if (!response.ok || !saved.ok) { setResult(saved.message ?? "No se pudo enviar la transferencia."); return; }
      setIsSuccess(true); setResult("Comprobante enviado. El negocio revisará el pago.");
      window.location.reload();
    } catch {
      setResult("No se pudo conectar. Reintenta el envío; la clave idempotente evitará duplicados.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="grid gap-4 border-t border-[#eaf0e8] pt-5">
    <div><h2 className="font-semibold text-[#294a37]">Enviar comprobante de transferencia</h2><p className="mt-1 text-sm text-[#718077]">El negocio verificará el pago antes de actualizar el estado de tu cita.</p></div>
    {instructions && <div className="whitespace-pre-line rounded-xl bg-[#f4f8f2] p-4 text-sm leading-6 text-[#52675a]"><p className="mb-1 font-semibold text-[#35573f]">Datos para transferir</p>{instructions}</div>}
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a]">Monto a reportar (DOP)<input name="amount" onChange={() => setIdempotencyKey(crypto.randomUUID())} type="number" min="0.01" max={amountDue} step="0.01" defaultValue={amountDue.toFixed(2)} required className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm font-normal"/></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a]">Referencia <span className="font-normal text-[#87928a]">(opcional si adjuntas comprobante)</span><input name="reference" onChange={() => setIdempotencyKey(crypto.randomUUID())} maxLength={100} placeholder="Últimos dígitos o código" className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm font-normal"/></label>
    <label className="grid gap-1.5 text-sm font-semibold text-[#345c4a]">Imagen del comprobante<input name="proof" onChange={() => setIdempotencyKey(crypto.randomUUID())} type="file" accept="image/png,image/jpeg" required className="min-h-11 rounded-xl border border-[#dce5dc] bg-white px-3 py-2 text-xs font-normal file:mr-3 file:rounded-full file:border-0 file:bg-[#edf4ea] file:px-3 file:py-1 file:font-semibold file:text-[#286846]"/><span className="text-xs font-normal text-[#87928a]">PNG o JPG · máximo 3 MB</span></label>
    {result && <p role={isSuccess ? "status" : "alert"} className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${isSuccess ? "bg-[#eff7ec] text-[#376c48]" : "bg-[#fff0ed] text-[#943d33]"}`}>{isSuccess && <CheckCircle2 size={16}/>} {result}</p>}
    <Button type="submit" disabled={busy} className="w-full rounded-full"><ArrowUpFromLine size={16}/>{busy ? "Enviando comprobante…" : "Enviar para revisión"}</Button>
  </form>;
}
