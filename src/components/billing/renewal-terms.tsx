import Link from "next/link";

export function RenewalTerms({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="text-xs leading-5 text-[#3D6770]">
        Sin renovación automática: PayPal solo te cobra cuando pulsas el botón. Tu plan vence el día 29; para cancelar basta con no renovar (ese día vuelves al plan Gratis y no queda nada que cancelar en PayPal).{" "}
        <Link href="/planes#como-se-paga" className="font-semibold underline">Ver condiciones</Link>
      </p>
    );
  }
  return (
    <section aria-labelledby="condiciones-renovacion" className="rounded-2xl border border-[#D5E3E6] bg-white p-5">
      <h2 id="condiciones-renovacion" className="font-semibold">Condiciones de renovación y cancelación</h2>
      <ul className="mt-3 grid gap-2 text-sm leading-6 text-[#3D6770]">
        <li><strong className="text-[#0F3D47]">Pago por periodo, no suscripción automática.</strong> Cada pago activa tu plan por 1, 3, 6 o 12 meses. No guardamos tu tarjeta ni creamos un cobro recurrente en PayPal.</li>
        <li><strong className="text-[#0F3D47]">Vencimiento.</strong> Tu plan vence el día 29 a las 00:00 (hora de República Dominicana; en febrero, el último día del mes). Te avisamos desde el día 27.</li>
        <li><strong className="text-[#0F3D47]">Cómo renovar.</strong> Entra a Suscripción y paga el siguiente periodo. Si renuevas el mismo plan antes de que venza, el nuevo periodo se suma al actual. Si cambias de plan, el nuevo plan empieza al pagar y reemplaza al anterior.</li>
        <li><strong className="text-[#0F3D47]">Cómo cancelar.</strong> No tienes que hacer nada: si no renuevas, el día 29 tu negocio vuelve al plan Gratis y no se te cobra nada más.</li>
        <li><strong className="text-[#0F3D47]">Moneda.</strong> El cobro es en dólares (USD) y el monto que ves en PayPal es el mismo que ves aquí.</li>
      </ul>
    </section>
  );
}
