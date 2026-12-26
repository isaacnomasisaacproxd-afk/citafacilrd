export default function Loading() {
  return (
    <div className="min-h-screen bg-[#F5F8FA] px-5 py-8">
      <p role="status" className="sr-only">Cargando CitaFácilRD…</p>
      <div aria-hidden="true" className="mx-auto grid max-w-[900px] gap-4">
        <div className="skeleton h-10 w-40" />
        <div className="skeleton h-44" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="skeleton h-36" /><div className="skeleton h-36" /><div className="skeleton h-36" />
        </div>
      </div>
    </div>
  );
}
