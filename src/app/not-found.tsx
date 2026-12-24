import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F8FA] px-6 py-12">
      <section className="w-full max-w-md rounded-[28px] border border-[#D5E3E6] bg-white p-8 text-center shadow-[0_26px_70px_-42px_rgba(15,61,71,0.32)] sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#F5F8FA] text-[#3D6770]"><SearchX size={21} /></span>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#3D6770]">Página no encontrada</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#0F3D47]">Este enlace no está disponible.</h1>
        <p className="mt-3 text-sm leading-6 text-[#3D6770]">Verifica la dirección o regresa a la página principal de CitaFácilRD.</p>
        <Link href="/" className="button-primary mt-7"><ArrowLeft size={16} /> Volver al inicio</Link>
      </section>
    </main>
  );
}
