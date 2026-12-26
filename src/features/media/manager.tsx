/* eslint-disable @next/next/no-img-element */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Media } from "./data";

const slots = [
  { kind: "logo", title: "Logo", hint: "Cuadrado", size: 512 },
  { kind: "cover", title: "Portada", hint: "Horizontal", size: 1600 },
  { kind: "gallery", title: "Galería", hint: "Hasta 6 fotos de tu trabajo o local", size: 1200 },
] as const;

// Reduce la foto en el teléfono antes de subirla: ahorra datos y quita la ubicación de la cámara.
async function shrink(file: File, max: number) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail()), "image/webp", 0.82));
}

export function MediaManager({ businessId, media }: { businessId: string; media: Media[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(init: RequestInit) {
    const response = await fetch("/api/business-media", init).catch(() => null);
    const result = await response?.json().catch(() => null);
    setMessage(result?.message ?? "No se pudo completar. Revisa tu conexión.");
    router.refresh();
  }

  async function upload(file: File, kind: string, size: number) {
    setBusy(true);
    setMessage("Subiendo foto…");
    try {
      const form = new FormData();
      form.set("businessId", businessId);
      form.set("kind", kind);
      form.set("file", await shrink(file, size), "foto");
      await send({ method: "POST", body: form });
    } catch {
      setMessage("No se pudo leer esa imagen. Prueba con una foto JPG o PNG.");
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-5 rounded-2xl border border-[#D5E3E6] bg-white p-5">
      <div><h2 className="text-2xl">Fotos de tu negocio</h2><p className="text-sm text-[#3D6770]">Aparecen en tu página y en el directorio. Sube solo fotos tuyas o con permiso.</p></div>
      {slots.map((slot) => (
        <div key={slot.kind}>
          <p className="mb-2 text-sm font-semibold">{slot.title} <span className="font-normal text-[#4D737C]">{slot.hint}</span></p>
          <div className="flex flex-wrap items-center gap-3">
            {media.filter((item) => item.kind === slot.kind).map((item) => (
              <figure key={item.id} className="relative">
                <img src={item.url} alt={slot.title} className="h-24 w-24 rounded-xl object-cover" />
                <button type="button" disabled={busy} onClick={() => { if (window.confirm("¿Quitar esta foto?")) void send({ method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId, id: item.id }) }); }} className="mt-1 text-xs font-semibold underline">Quitar</button>
              </figure>
            ))}
            <label className="grid h-24 w-24 cursor-pointer place-items-center rounded-xl border border-dashed border-[#0F3D47] text-center text-xs font-semibold transition hover:bg-[#F5F8FA] focus-within:ring-2 focus-within:ring-[#F59E7B]">
              {slot.kind !== "gallery" && media.some((item) => item.kind === slot.kind) ? "Cambiar" : "Añadir foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file, slot.kind, slot.size); }} />
            </label>
          </div>
        </div>
      ))}
      <p role="status" className="text-sm">{message}</p>
    </div>
  );
}
