import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

export const metadata: Metadata = {
  title: "Derechos de autor (DMCA)",
  description: "Cómo informar sobre contenido que infringe derechos de autor en CitaFácilRD.",
};

export const dynamic = "force-dynamic";

const NOTICE_ELEMENTS = [
  "Tu firma física o electrónica (o la de la persona autorizada para actuar en nombre del titular de los derechos).",
  "La identificación de la obra protegida que consideras infringida.",
  "La identificación del material que infringe y datos suficientes para ubicarlo, por ejemplo el enlace (URL) de la página donde aparece.",
  "Tu nombre, dirección postal, teléfono y correo electrónico.",
  "Una declaración de que de buena fe crees que el uso del material no está autorizado por el titular, su representante o la ley.",
  "Una declaración de que la información del aviso es exacta y, bajo pena de perjurio, de que estás autorizado para actuar en nombre del titular de los derechos.",
];

const COUNTER_ELEMENTS = [
  "Tu firma física o electrónica.",
  "La identificación del material que fue retirado o deshabilitado y el lugar donde aparecía antes de retirarse.",
  "Una declaración, bajo pena de perjurio, de que de buena fe crees que el material se retiró por error o por una identificación equivocada.",
  "Tu nombre, dirección y teléfono, y tu consentimiento a la jurisdicción del tribunal federal competente y a aceptar notificaciones de quien presentó el aviso original.",
];

export default function DmcaPage() {
  const name = process.env.DMCA_AGENT_NAME?.trim();
  const email = process.env.DMCA_AGENT_EMAIL?.trim();
  const address = process.env.DMCA_AGENT_ADDRESS?.trim();
  const phone = process.env.DMCA_AGENT_PHONE?.trim();
  const registration = process.env.DMCA_REGISTRATION_NUMBER?.trim();
  const configured = Boolean(name && email && address);

  return (
    <main className="min-h-screen bg-[#F5F8FA] text-[#0F3D47]">
      <header className="mx-auto flex w-full max-w-[860px] items-center justify-between px-5 py-5 sm:px-8">
        <BrandMark />
        <Link href="/" className="text-sm font-semibold text-[#0F3D47] hover:text-[#0F3D47]">Volver al inicio</Link>
      </header>

      <article className="mx-auto grid w-full max-w-[860px] gap-8 px-5 pb-16 pt-6 sm:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#3D6770]">Derechos de autor</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Política DMCA</h1>
          <p className="mt-3 text-base leading-7 text-[#3D6770]">
            En CitaFácilRD respetamos los derechos de propiedad intelectual. Los negocios publican en la plataforma contenido propio, como logotipos, fotos, descripciones y nombres de servicios. Si crees que algún contenido publicado en CitaFácilRD infringe tus derechos de autor, puedes avisarnos con el procedimiento de la Ley de Derechos de Autor del Milenio Digital de Estados Unidos (DMCA, 17 U.S.C. § 512).
          </p>
          <p className="mt-2 text-xs text-[#4D737C]">Última actualización: 2 de diciembre de 2026.</p>
        </div>

        <section aria-labelledby="agente" className="rounded-2xl border border-[#D5E3E6] bg-white p-5">
          <h2 id="agente" className="text-lg font-semibold">Agente designado para recibir avisos</h2>
          {configured ? (
            <dl className="mt-3 grid gap-2 text-sm text-[#0F3D47]">
              <div><dt className="font-semibold">Nombre o departamento</dt><dd>{name}</dd></div>
              <div><dt className="font-semibold">Correo electrónico</dt><dd><a className="underline" href={`mailto:${email}`}>{email}</a></dd></div>
              <div><dt className="font-semibold">Dirección postal</dt><dd className="whitespace-pre-line">{address}</dd></div>
              {phone && <div><dt className="font-semibold">Teléfono</dt><dd>{phone}</dd></div>}
              {registration && <div><dt className="font-semibold">Número de designación en la Oficina de Derechos de Autor de EE. UU.</dt><dd>{registration}</dd></div>}
            </dl>
          ) : (
            <p className="mt-3 rounded-xl bg-[#fdf2e3] px-4 py-3 text-sm text-[#7a4b0c]">Los datos del agente designado todavía no han sido publicados. Mientras tanto, no es posible recibir avisos por este medio.</p>
          )}
        </section>

        <section aria-labelledby="aviso">
          <h2 id="aviso" className="text-lg font-semibold">Cómo enviar un aviso de infracción</h2>
          <p className="mt-2 text-sm leading-6 text-[#3D6770]">Envía un mensaje por escrito al agente designado que incluya todo lo siguiente:</p>
          <ol className="mt-3 grid list-decimal gap-2 pl-5 text-sm leading-6 text-[#0F3D47]">
            {NOTICE_ELEMENTS.map((item) => <li key={item}>{item}</li>)}
          </ol>
          <p className="mt-3 text-sm leading-6 text-[#3D6770]">Si el aviso está completo, retiraremos o deshabilitaremos el acceso al material señalado y avisaremos a la persona que lo publicó. Los avisos incompletos pueden no ser atendidos.</p>
        </section>

        <section aria-labelledby="contra">
          <h2 id="contra" className="text-lg font-semibold">Contranotificación</h2>
          <p className="mt-2 text-sm leading-6 text-[#3D6770]">Si crees que retiramos material por error, puedes enviar una contranotificación al mismo agente con lo siguiente:</p>
          <ol className="mt-3 grid list-decimal gap-2 pl-5 text-sm leading-6 text-[#0F3D47]">
            {COUNTER_ELEMENTS.map((item) => <li key={item}>{item}</li>)}
          </ol>
          <p className="mt-3 text-sm leading-6 text-[#3D6770]">Enviaremos la contranotificación a quien presentó el aviso original. Si esa persona no informa que inició una acción judicial, el material podrá restablecerse entre 10 y 14 días hábiles después de recibir la contranotificación.</p>
        </section>

        <section aria-labelledby="reincidentes">
          <h2 id="reincidentes" className="text-lg font-semibold">Infractores reincidentes</h2>
          <p className="mt-2 text-sm leading-6 text-[#3D6770]">Podemos suspender o cerrar las cuentas de los negocios que infrinjan derechos de autor de forma repetida.</p>
        </section>

        <section aria-labelledby="falsos">
          <h2 id="falsos" className="text-lg font-semibold">Avisos falsos</h2>
          <p className="mt-2 text-sm leading-6 text-[#3D6770]">Quien declare falsamente que un material infringe derechos de autor, o que fue retirado por error, puede ser responsable de los daños y perjuicios según la ley.</p>
        </section>
      </article>
    </main>
  );
}
