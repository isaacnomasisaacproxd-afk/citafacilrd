export default function Loading() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#F5F8FA] px-6">
      <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-full border border-[#D5E3E6] bg-white px-5 py-3 text-sm font-medium text-[#3D6770] shadow-sm">
        <span className="size-2 animate-pulse rounded-full bg-[#3D6770]" />
        Cargando CitaFácilRD…
      </div>
    </div>
  );
}
