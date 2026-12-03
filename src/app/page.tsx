import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { BUSINESS_CATEGORIES } from "@/lib/business-categories";

const steps = [
  {
    number: "01",
    title: "Comparte tu enlace",
    description:
      "Tu negocio tiene una página clara con sus servicios, profesionales y horarios disponibles.",
  },
  {
    number: "02",
    title: "Recibe reservas",
    description:
      "Tus clientes eligen el servicio y la hora que les conviene, desde cualquier dispositivo.",
  },
  {
    number: "03",
    title: "Organiza tu día",
    description:
      "Consulta la agenda, confirma pagos y mantén tus horarios al día desde un solo lugar.",
  },
];

const features = [
  {
    icon: CalendarDays,
    title: "Una agenda que sí se entiende",
    description: "Tus próximas citas, horarios y cambios en una vista sencilla.",
  },
  {
    icon: UsersRound,
    title: "Tu equipo, mejor coordinado",
    description: "Asigna servicios y horarios a cada profesional de tu negocio.",
  },
  {
    icon: ShieldCheck,
    title: "Cada negocio en su espacio",
    description: "La información de tu negocio se protege con permisos por cuenta.",
  },
];

function AppointmentPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:mr-0">
      <div className="preview-glow" aria-hidden="true" />
      <div className="preview-window relative overflow-hidden rounded-[28px] border border-white/80 bg-white shadow-[0_34px_90px_-35px_rgba(20,58,48,0.32)]">
        <div className="flex items-center justify-between border-b border-[#eaf0eb] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-[#eaf5ed] text-[#1c7258]">
              <CalendarCheck2 size={20} strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#173b31]">Agenda de muestra</p>
              <p className="mt-0.5 text-xs text-[#819089]">Horarios en la zona de tu negocio</p>
            </div>
          </div>
          <span className="rounded-full bg-[#f3f7f3] px-3 py-1.5 text-[11px] font-semibold text-[#507a65]">
            Vista previa
          </span>
        </div>

        <div className="grid grid-cols-[48px_1fr] px-5 py-5 sm:grid-cols-[64px_1fr] sm:px-7 sm:py-6">
          <div className="flex flex-col gap-[34px] pt-1 text-[11px] font-medium text-[#9aa7a0]">
            <span>9:00</span>
            <span>10:00</span>
            <span>11:00</span>
            <span>12:00</span>
          </div>
          <div className="relative space-y-3 border-l border-dashed border-[#dbe5dd] pl-4 sm:pl-5">
            <div className="rounded-2xl border border-[#e7efe8] bg-[#fbfdfb] p-3.5 sm:p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#183c31]">Corte clásico</p>
                  <p className="mt-1 text-xs text-[#718178]">María González · Luis</p>
                </div>
                <span className="whitespace-nowrap rounded-full bg-[#eaf5ed] px-2.5 py-1 text-[10px] font-semibold text-[#217152]">
                  Confirmada
                </span>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#829089]">
                <Clock3 size={13} /> 9:00 – 9:45
              </div>
            </div>
            <div className="rounded-2xl border border-[#edf0e4] bg-[#fcfcf6] p-3.5 sm:p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#183c31]">Color y secado</p>
                  <p className="mt-1 text-xs text-[#718178]">Ana Martínez · Carla</p>
                </div>
                <span className="whitespace-nowrap rounded-full bg-[#f4f2da] px-2.5 py-1 text-[10px] font-semibold text-[#817331]">
                  Anticipo pendiente
                </span>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#829089]">
                <Clock3 size={13} /> 10:00 – 11:30
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-[#d8e4da] bg-[#f8fbf7] px-4 py-3.5 text-xs text-[#829089]">
              <span className="grid size-7 place-items-center rounded-xl bg-white text-[#39745c] shadow-sm">
                <Check size={15} />
              </span>
              Próxima hora disponible: 12:00
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#eaf0eb] bg-[#fbfcfa] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-2 text-xs text-[#61746a]">
            <span className="size-2 rounded-full bg-[#70b581]" />
            Tu agenda, siempre al día
          </div>
          <span className="text-xs font-semibold text-[#1b7055]">DOP · Hora local</span>
        </div>
      </div>
      <div className="absolute -bottom-5 -left-5 hidden items-center gap-3 rounded-2xl border border-white/80 bg-white px-4 py-3 shadow-[0_16px_45px_-20px_rgba(20,58,48,0.28)] sm:flex">
        <span className="grid size-9 place-items-center rounded-xl bg-[#eaf5ed] text-[#237251]">
          <CheckCircle2 size={18} />
        </span>
        <div>
          <p className="text-xs font-semibold text-[#183c31]">Nueva reserva</p>
          <p className="mt-0.5 text-[11px] text-[#829089]">Confirmada en un instante</p>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8f4] text-[#173b31]">
      <header className="relative z-10 mx-auto flex w-full max-w-[1320px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <BrandMark />
        <nav aria-label="Navegación principal" className="hidden items-center gap-8 md:flex">
          <a className="text-sm font-medium text-[#5e7168] transition hover:text-[#176248]" href="#como-funciona">
            Cómo funciona
          </a>
          <a className="text-sm font-medium text-[#5e7168] transition hover:text-[#176248]" href="#beneficios">
            Para tu negocio
          </a>
          <Link className="text-sm font-medium text-[#5e7168] transition hover:text-[#176248]" href="/negocios">Buscar negocios</Link>
          <Link className="text-sm font-medium text-[#5e7168] transition hover:text-[#176248]" href="/planes">Planes</Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/negocios" className="px-2 py-2 text-sm font-semibold text-[#345c4a] transition hover:text-[#17704e] md:hidden">Negocios</Link>
          <Link href="/planes" className="px-2 py-2 text-sm font-semibold text-[#345c4a] transition hover:text-[#17704e] md:hidden">Planes</Link>
          <Link href="/login" className="hidden px-3 py-2 text-sm font-semibold text-[#345c4a] transition hover:text-[#17704e] sm:inline-flex">
            Iniciar sesión
          </Link>
          <Link href="/registro" className="button-primary !px-4 !py-2.5 !text-xs sm:!px-5 sm:!py-3 sm:!text-sm">
            Crear mi negocio <ArrowUpRight size={16} />
          </Link>
        </div>
      </header>

      <section className="hero-grid relative mx-auto grid w-full max-w-[1320px] items-center gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16 lg:grid-cols-[0.94fr_1.06fr] lg:gap-14 lg:px-12 lg:pb-32 lg:pt-20">
        <div className="relative z-10 max-w-[610px]">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#dce8dc] bg-white/70 px-3.5 py-2 text-xs font-semibold text-[#48735d] shadow-sm shadow-[#dce7d7]/40">
            <Sparkles size={14} className="text-[#6b9a50]" />
            Citas más fáciles, días más tranquilos
          </div>
          <h1 className="text-[clamp(3.25rem,7vw,5.75rem)] font-semibold leading-[0.98] tracking-[-0.065em] text-[#153c30]">
            Tu negocio,
            <br />
            <span className="font-serif font-medium italic tracking-[-0.055em] text-[#3a795c]">a tu ritmo.</span>
          </h1>
          <p className="mt-7 max-w-[520px] text-base leading-7 text-[#61746a] sm:text-lg sm:leading-8">
            Organiza tus citas, comparte tus horarios y dale a tus clientes una forma sencilla de reservar. Todo desde un solo lugar.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/registro" className="button-primary">
              Empieza con tu negocio <ArrowRight size={17} />
            </Link>
            <a href="#como-funciona" className="button-secondary">
              Conoce cómo funciona
            </a>
          </div>
          <p className="mt-5 text-sm text-[#61746a]">
            ¿Eres cliente? <Link href="/negocios" className="font-semibold text-[#216a4d] hover:underline">Busca un negocio y reserva tu cita</Link> o <Link href="/registro?tipo=cliente" className="font-semibold text-[#216a4d] hover:underline">crea tu cuenta de cliente</Link>.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#718178]">
            <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-[#4f906a]" /> Configuración sencilla</span>
            <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-[#4f906a]" /> Precios en DOP</span>
            <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-[#4f906a]" /> Hecho para RD</span>
          </div>
        </div>
        <AppointmentPreview />
      </section>

      <section className="border-y border-[#e6ebe3] bg-[#f1f4ed]">
        <div className="mx-auto grid w-full max-w-[1320px] gap-7 px-5 py-8 sm:grid-cols-3 sm:gap-4 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3 sm:justify-center">
            <span className="grid size-10 place-items-center rounded-2xl bg-white text-[#287252] shadow-sm"><CalendarDays size={19} /></span>
            <div><p className="text-sm font-semibold text-[#244d3b]">Agenda centralizada</p><p className="mt-0.5 text-xs text-[#7b8a81]">Todo tu día, de un vistazo</p></div>
          </div>
          <div className="flex items-center gap-3 sm:justify-center">
            <span className="grid size-10 place-items-center rounded-2xl bg-white text-[#287252] shadow-sm"><UsersRound size={19} /></span>
            <div><p className="text-sm font-semibold text-[#244d3b]">Equipo organizado</p><p className="mt-0.5 text-xs text-[#7b8a81]">Servicios y horarios claros</p></div>
          </div>
          <div className="flex items-center gap-3 sm:justify-center">
            <span className="grid size-10 place-items-center rounded-2xl bg-white text-[#287252] shadow-sm"><ShieldCheck size={19} /></span>
            <div><p className="text-sm font-semibold text-[#244d3b]">Reservas protegidas</p><p className="mt-0.5 text-xs text-[#7b8a81]">Permisos para cada negocio</p></div>
          </div>
        </div>
      </section>

      <section id="como-funciona" className="mx-auto w-full max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
          <div>
            <p className="section-eyebrow">Menos coordinación, más servicio</p>
            <h2 className="section-title mt-4">Una forma más simple de llevar tus citas.</h2>
            <p className="mt-5 max-w-[380px] text-sm leading-7 text-[#6c7d73] sm:text-base">
              CitaFácilRD conecta la agenda de tu negocio con la manera en que tus clientes prefieren reservar: rápida y desde su celular.
            </p>
            <Link href="/registro" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#216a4d] transition hover:gap-3">
              Configura tu negocio <ArrowRight size={16} />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {steps.map((step) => (
              <article key={step.number} className="step-card">
                <span className="font-mono text-xs font-semibold tracking-wider text-[#78a27d]">{step.number}</span>
                <h3 className="mt-8 text-lg font-semibold tracking-tight text-[#214838]">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#74847a]">{step.description}</p>
                <div className="mt-8 h-px w-full bg-gradient-to-r from-[#bed3bd] to-transparent" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="beneficios" className="bg-[#eaf0e7]">
        <div className="mx-auto grid w-full max-w-[1320px] gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20 lg:px-12">
          <div className="self-center">
            <p className="section-eyebrow">Pensado para el trabajo real</p>
            <h2 className="section-title mt-4">Todo más claro para ti y para tus clientes.</h2>
            <p className="mt-5 max-w-[460px] text-sm leading-7 text-[#6c7d73] sm:text-base">
              Desde la primera reserva hasta el cierre del día, mantén la información importante en orden y a la mano.
            </p>
            <div className="mt-7 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/60 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#dff0dd] text-[#3b7b57]"><Clock3 size={19} /></span>
              <p className="text-sm leading-6 text-[#527064]">Horarios mostrados según la zona horaria de tu negocio.</p>
            </div>
          </div>
          <div className="grid gap-3">
            {features.map(({ icon: Icon, title, description }, index) => (
              <article key={title} className="feature-row">
                <span className="feature-icon"><Icon size={20} strokeWidth={1.8} /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-[#214838] sm:text-base">{title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-[#73847a]">{description}</p>
                </div>
                <span className="hidden font-mono text-xs text-[#9db29e] sm:block">0{index + 1}</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1320px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="section-eyebrow">Un solo lugar, muchas especialidades</p><h2 className="section-title mt-3">Encuentra negocios por categoría.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-[#6c7d73]">Desde cuidado personal hasta salud y servicios profesionales, descubre los tipos de negocios que pueden recibir reservas en CitaFácilRD.</p></div>
          <Link href="/negocios" className="inline-flex items-center gap-2 text-sm font-semibold text-[#216a4d] hover:underline">Explorar todos <ArrowRight size={16}/></Link>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {BUSINESS_CATEGORIES.map((category) => <Link key={category.name} href={`/negocios?categoria=${encodeURIComponent(category.name)}`} className="group rounded-2xl border border-[#e3eae2] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#9cbea0] hover:shadow-md"><span className="grid size-10 place-items-center rounded-xl bg-[#eff5ed] text-xl" aria-hidden="true">{category.icon}</span><h3 className="mt-3 text-sm font-semibold text-[#244d3b] group-hover:text-[#176248]">{category.name}</h3><p className="mt-1 text-xs leading-5 text-[#78867c]">{category.description}</p></Link>)}
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <div className="cta-panel relative overflow-hidden rounded-[30px] px-6 py-12 text-center sm:px-12 sm:py-16">
          <div className="cta-orb" aria-hidden="true" />
          <span className="relative mx-auto grid size-12 place-items-center rounded-2xl border border-white/15 bg-white/10 text-[#d2efa0]"><Sparkles size={21} /></span>
          <p className="relative mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-[#b6d5b8]">Tu próxima cita empieza aquí</p>
          <h2 className="relative mx-auto mt-3 max-w-[650px] text-3xl font-semibold tracking-[-0.045em] text-white sm:text-5xl">Dale a tu negocio el espacio para crecer.</h2>
          <p className="relative mx-auto mt-4 max-w-[500px] text-sm leading-7 text-[#c2d5ca] sm:text-base">Prepara tu página, organiza tus servicios y comparte tu primer enlace de reservas.</p>
          <Link href="/registro" className="button-lime relative mt-7">
            Crear mi negocio <ArrowUpRight size={17} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-[#e5ebe3] bg-[#f2f4ef]">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <BrandMark compact />
          <p className="text-xs text-[#89958e]">CitaFácilRD · Reservas claras para negocios locales.</p>
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#577465] hover:text-[#176248]">Acceso para negocios <ArrowUpRight size={13} /></Link>
        </div>
      </footer>
    </main>
  );
}
