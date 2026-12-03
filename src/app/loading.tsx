export default function Loading() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8f4] px-6">
      <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-full border border-[#e1e9df] bg-white px-5 py-3 text-sm font-medium text-[#547365] shadow-sm">
        <span className="size-2 animate-pulse rounded-full bg-[#5c9b70]" />
        Cargando CitaFácilRD…
      </div>
    </main>
  );
}
