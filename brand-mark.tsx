import Link from "next/link";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="CitaFácilRD, inicio"
      className={`logo inline-flex items-baseline font-semibold leading-none tracking-[-0.065em] text-[#0F3D47] ${compact ? "text-xl" : "text-[27px]"}`}
    >
      citaf
      <span className="relative after:absolute after:-top-[0.08em] after:left-[0.24em] after:h-[0.34em] after:w-[0.16em] after:rotate-[42deg] after:rounded-full after:bg-[#F59E7B] after:content-['']">a</span>
      cil
      <small style={{ marginLeft: "0.45em" }} className="text-[11px] tracking-[0.08em] text-[#A84F2C]">RD</small>
    </Link>
  );
}
