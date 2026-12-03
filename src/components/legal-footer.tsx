import Link from "next/link";

export function LegalFooter() {
  return (
    <footer className="legal-footer border-t border-[#e5ebe3] bg-[#f2f4ef] px-5 py-5 text-xs text-[#78867c]">
      <style>{`@media (min-width:1024px){body:has(aside.fixed) .legal-footer{padding-left:17rem}}`}</style>
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p>© {new Date().getFullYear()} CitaFácilRD</p>
        <nav aria-label="Enlaces legales" className="flex flex-wrap gap-x-5 gap-y-1 font-semibold text-[#577465]">
          <Link href="/planes" className="hover:text-[#176248]">Planes y precios</Link>
          <Link href="/negocios" className="hover:text-[#176248]">Buscar negocios</Link>
          <Link href="/dmca" className="hover:text-[#176248]">Derechos de autor (DMCA)</Link>
        </nav>
      </div>
    </footer>
  );
}
