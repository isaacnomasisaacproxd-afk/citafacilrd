import Link from "next/link";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="CitaFácilRD, inicio"
      className={compact ? "inline-flex items-center text-xl font-extrabold tracking-tight" : "inline-flex items-center text-2xl font-extrabold tracking-tight sm:text-3xl"}
    >
      <span className="text-[#173b31]">Cita</span>
      <span className="text-[#22a447]">Fácil</span>
      <span className="text-[#173b31]">RD</span>
    </Link>
  );
}
