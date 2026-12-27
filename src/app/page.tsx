import { TrackStep } from "@/features/metrics/track-step";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { HomeEffects } from "@/components/home/home-effects";
import { QuickAssistant } from "@/components/quick-assistant";
import { createClient } from "@/lib/supabase/server";
import "@/components/home/home.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";

const benefits = [
  { who: "n", title: "Comparte tu enlace", text: "Tu página muestra servicios, profesionales y horarios disponibles.", color: "#3a8a96", card: "Tu enlace", rows: [["Corte clásico", "45 min"], ["Color y secado", "90 min"], ["Compartir enlace", "↗"]] },
  { who: "c", title: "Reserva desde el celular", text: "Tus clientes eligen el servicio y la hora que les conviene.", color: "#F59E7B", card: "Elige tu hora", rows: [["9:00", "Ocupada"], ["10:00", "Ocupada"], ["12:00", "Disponible"]] },
  { who: "n", title: "Organiza tu día", text: "Consulta la agenda, confirma pagos y mantén tus horarios al día.", color: "#8fb9c1", card: "Agenda de muestra", rows: [["María, 9:00", "Confirmada"], ["Ana, 10:00", "Anticipo"], ["12:00", "Libre"]] },
  { who: "n", title: "Coordina tu equipo", text: "Asigna servicios y horarios a cada profesional.", color: "#c9775a", card: "Tu equipo", rows: [["Luis", "Corte"], ["Carla", "Color"], ["Asignar horario", "+"]] },
];

async function getBusinesses() {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("businesses")
      .select("id,name,slug,category,address")
      .eq("status", "active")
      .order("name")
      .limit(3);
    return data ?? [];
  } catch {
    return [];
  }
}

const vars = (values: Record<string, string>) => values as React.CSSProperties;
const words = "Salones · Barberías · Spas · Uñas · Estética · ".repeat(6);

async function Businesses() {
  const businesses = await getBusinesses();
  return (
    <>
            {businesses.map((business) => (
              <Link key={business.id} className="biz" href={`/${business.slug}`}>
                <b>{business.name}</b>
                {[business.category, business.address].filter(Boolean).join(", ")}
                <br />
                <em>Ver servicios y reservar</em>
              </Link>
            ))}
            {businesses.length === 0 && <Link className="biz" href="/negocios"><b>Directorio de negocios</b><em>Ver quién recibe reservas</em></Link>}
    </>
  );
}

export default function Home() {
  return (
    <>
    <div className="hm">
      <div className="bar" id="bar" aria-hidden="true" />
      <header className="top">
        <BrandMark />
        <nav aria-label="Navegación principal">
          <a href="#como">Funciones</a>
          <Link href="/planes">Planes</Link>
          <Link href="/negocios">Negocios</Link>
        </nav>
        <Link className="go" href="/login">Iniciar sesión</Link>
      </header>

      <main>
        <section className="hx">
          <canvas id="gl" aria-hidden="true" />
          <div className="orb" aria-hidden="true">
            <i style={vars({ "--n": "0", "--c": "#17606f", "--d": "14s" })} />
            <i style={vars({ "--n": "40px", "--c": "#F59E7B", "--d": "9s" })} />
            <i style={vars({ "--n": "85px", "--c": "#F5F8FA", "--d": "6s" })} />
          </div>
          <div>
            <h1><span>Tu agenda llena.</span><span>Tu día en calma.</span></h1>
            <p>Organiza tus citas, comparte tus horarios y deja que tus clientes reserven en línea desde el celular.</p>
            <form className="find" action="/negocios" method="get" role="search">
              <input name="q" type="search" maxLength={60} aria-label="Buscar negocio" placeholder="Nombre, servicio o dirección" />
              <button className="btn" type="submit">Buscar negocio</button>
            </form>
            <p style={{ margin: "18px 0 0", fontSize: 15 }}>
              ¿Tienes un negocio? <Link href="/para-negocios" style={{ color: "#F59E7B" }}>Mira cómo te ayudamos</Link>
            </p>
          </div>
        </section>

        <section className="time">
          <div>
            <h2>Cada cita,<br />a su hora.</h2>
            <output id="now" aria-live="off" />
            <p>Hora de Santo Domingo</p>
          </div>
          <div className="clk" id="clk" role="img" aria-label="Reloj con la hora de Santo Domingo">
            {Array.from({ length: 10 }, (_, i) => <i key={i} className="rim" style={vars({ "--z": `${-(i + 1) * 3}px` })} />)}
            <i className="face" />
            <i className="ticks" />
            <i className="hand" id="hh" style={vars({ "--w": "10px", "--l": "25%", "--c": "#0F3D47", "--z": "20px" })} />
            <i className="hand" id="mm" style={vars({ "--w": "6px", "--l": "36%", "--c": "#17606f", "--z": "32px" })} />
            <i className="hand" id="ss" style={vars({ "--w": "3px", "--l": "40%", "--c": "#F59E7B", "--z": "44px" })} />
            <i className="pin" />
            <i className="glass" />
          </div>
        </section>

        <section className="facts">
          <h2 style={{ fontSize: 34, lineHeight: 1.05 }}>Hecho para negocios de aquí</h2>
          <div><b>En línea</b>Reservas desde el celular</div>
          <div><b>DOP</b>Precios en pesos dominicanos</div>
          <div><b>Hora local</b>Horarios según tu negocio</div>
        </section>

        <section className="sheet">
          <div>
            <h2>Encuentra dónde reservar tu próxima cita</h2>
            <p style={{ marginTop: 18 }}><Link href="/negocios" style={{ color: "#F59E7B" }}>Buscar negocios</Link></p>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <Suspense fallback={<div className="biz" aria-hidden="true">Cargando negocios…</div>}>
              <Businesses />
            </Suspense>
          </div>
        </section>

        <div className="mq" aria-hidden="true"><div>{words}</div></div>

        <div className="why">
          <nav className="f" id="como" aria-label="Filtrar funciones">
            <button type="button" data-f="all" aria-pressed="true">Todo,</button>
            <button type="button" data-f="c" aria-pressed="false">Para clientes,</button>
            <button type="button" data-f="n" aria-pressed="false">Para tu negocio</button>
          </nav>
          <div className="bens">
            {benefits.map((b, i) => (
              <article key={b.title} className="tile hin" tabIndex={-1} data-i={i} data-f={b.who} style={{ viewTransitionName: `t${i}` }}>
                <div className="pic" style={vars({ "--c": b.color, "--gx": i % 2 ? "30%" : "70%" })} aria-hidden="true">
                  <div className="card">
                    <b>{b.card}</b>
                    {b.rows.map(([left, right]) => <span key={left}>{left}<em>{right}</em></span>)}
                  </div>
                </div>
                <div className="row">
                  <small>{b.who === "c" ? "Para clientes" : "Para tu negocio"}</small>
                  <h3>{b.title}</h3>
                  <p>{b.text}</p>
                  <button type="button" className="cta">Ver más<i aria-hidden="true">↗</i></button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <section className="rv">
          <h2 className="t">Pruébalo: reserva en segundos</h2>
          <div className="demo">
            <div className="panel">
              Elige un servicio
              <div className="opts" data-k="s">
                <button type="button" aria-pressed="true">Corte clásico</button>
                <button type="button" aria-pressed="false">Color y secado</button>
              </div>
              Elige una hora
              <div className="opts" data-k="h">
                <button type="button" aria-pressed="true">9:00</button>
                <button type="button" aria-pressed="false">10:00</button>
                <button type="button" aria-pressed="false">12:00</button>
              </div>
              <button type="button" className="btn" id="ok">Confirmar demo</button>
            </div>
            <div className="panel ticket" aria-live="polite">
              <span id="ts">Corte clásico</span>
              <strong id="th">9:00</strong>
              <span id="te">Demostración: no se crea ninguna cita.</span>
            </div>
          </div>
        </section>

        <section className="rv">
          <h2 className="t">Así funciona</h2>
          <ol className="steps">
            <li><b>Comparte tu enlace</b>Publica tus servicios y horarios.</li>
            <li><b>Recibe reservas</b>Tus clientes eligen desde cualquier dispositivo.</li>
            <li><b>Organiza tu día</b>Consulta la agenda y confirma pagos.</li>
          </ol>
        </section>
      </main>

      <dialog id="dlg" aria-labelledby="dt">
        <h2 id="dt">Función</h2>
        <p id="dp" />
        <Link className="btn" href="/registro">Crear mi negocio</Link>
        <button type="button" id="x">Cerrar</button>
      </dialog>
      <div className="dock" id="dock">
        <a href="#">Inicio</a>
        <a href="#como">Funciones</a>
        <Link href="/negocios">Explorar</Link>
        <Link href="/planes">Precios</Link>
        <Link href="/registro">Registrarme</Link>
      </div>
      <HomeEffects />
      <TrackStep step="home" />
    </div>
      <QuickAssistant
        title="Asistente de CitaFácilRD"
        className="bottom-24"
        answers={[
          { question: "Quiero reservar", answer: "Busca el negocio, elige el servicio y la hora.", href: "/negocios", linkText: "Buscar negocios" },
          { question: "Tengo un negocio", answer: "Crea tu cuenta, añade tus servicios y horarios y comparte tu enlace.", href: "/registro", linkText: "Registrarme" },
          { question: "¿Cuánto cuesta?", answer: "Puedes empezar gratis y cambiar de plan cuando quieras.", href: "/planes", linkText: "Ver planes" },
        ]}
      />
    </>
  );
}
