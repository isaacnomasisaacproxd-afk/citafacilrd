import Link from "next/link";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" aria-label="CitaFácilRD, inicio" className="inline-flex items-center">
      <img
        src="/brand/citafacilrd-logo.svg"
        alt="CitaFácilRD"
        width={300}
        height={60}
        className={compact ? "h-10 w-auto" : "h-12 w-auto sm:h-14"}
        fetchPriority="high"
      />
    </Link>
  );
}
