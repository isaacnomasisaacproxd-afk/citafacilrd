"use client";

import { Heart } from "lucide-react";
import { useState, useTransition } from "react";
import { toggleFavoriteAction } from "./actions";

export function FavoriteButton({ slug, initial }: { slug: string; initial: boolean }) {
  const [favorite, setFavorite] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        aria-pressed={favorite}
        disabled={pending}
        onClick={() => start(async () => { const result = await toggleFavoriteAction(slug).catch(() => null); if (result?.ok) { setFavorite(result.favorite); setError(""); } else setError("No se pudo guardar."); })}
        className="flex items-center gap-2 rounded-full border border-current px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5 disabled:opacity-60"
      >
        <Heart size={16} className={favorite ? "fill-[#F59E7B] text-[#F59E7B]" : ""} />
        {favorite ? "En favoritos" : "Guardar"}
      </button>
      <span role="status" className="text-xs">{error}</span>
    </span>
  );
}
