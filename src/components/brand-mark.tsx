import Link from "next/link";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" aria-label="CitaFácilRD, inicio" className="inline-flex items-center gap-2.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-[15px] bg-[#155b46] shadow-[0_7px_18px_-9px_rgba(21,91,70,0.7)]">
        <svg aria-hidden="true" viewBox="0 0 48 48" className="size-8" fill="none">
          <rect x="7" y="11" width="34" height="31" rx="7" fill="#fff" />
          <path d="M7 18a7 7 0 0 1 7-7h20a7 7 0 0 1 7 7v5H7v-5Z" fill="#d1ed9b" />
          <path d="M16 6v9M32 6v9" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <path d="m15.5 29 6 6 12-13" stroke="#155b46" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[16px] font-extrabold tracking-[-0.055em] text-[#173b31]">
          Cita<span className="text-[#27845b]">Fácil</span><span className="ml-1 text-[10px] font-bold tracking-normal text-[#5d866a]">RD</span>
        </span>
        {!compact && <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#5d866a]">República Dominicana</span>}
      </span>
    </Link>
  );
}
