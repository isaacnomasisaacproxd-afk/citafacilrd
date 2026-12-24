"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application route error", error.digest ?? error.name);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F8FA] px-6 py-12">
      <section className="w-full max-w-md rounded-[28px] border border-[#D5E3E6] bg-white p-8 text-center shadow-[0_26px_70px_-42px_rgba(15,61,71,0.32)] sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f9eee7] text-[#aa6042]"><AlertCircle size={21} /></span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#0F3D47]">Algo no salió bien</h1>
        <p className="mt-2 text-sm leading-6 text-[#3D6770]">No pudimos completar esta acción. Inténtalo de nuevo o vuelve al inicio.</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" onClick={reset} className="button-primary">Intentar de nuevo</button>
          <Link href="/" className="button-secondary">Volver al inicio <ArrowRight size={15} /></Link>
        </div>
      </section>
    </main>
  );
}
