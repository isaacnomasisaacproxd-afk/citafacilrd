import Link from "next/link";
import { CalendarDays } from "lucide-react";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" aria-label="CitaFácilRD, inicio" className="inline-flex items-center gap-2.5">
      <span className="grid size-10 place-items-center rounded-[15px] bg-[#155b46] text-[#d3edaa] shadow-[0_7px_18px_-9px_rgba(21,91,70,0.7)]">
        <CalendarDays size={19} strokeWidth={1.8} />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-bold tracking-[-0.04em] text-[#173b31]">CitaFácil</span>
        {!compact && <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-[#5d866a]">República Dominicana</span>}
      </span>
    </Link>
  );
}
