import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LegalFooter } from "@/components/legal-footer";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CitaFácilRD · Reservas claras para negocios locales",
    template: "%s · CitaFácilRD",
  },
  description:
    "Organiza las citas de tu negocio y permite que tus clientes reserven en línea con CitaFácilRD.",
  applicationName: "CitaFácilRD",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "CitaFácilRD · Citas más fáciles, días más tranquilos",
    description: "Agenda, reservas y servicios de tu negocio en un solo lugar.",
    siteName: "CitaFácilRD",
    locale: "es_DO",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es-DO">
      <body>
        {children}
        <LegalFooter />
      </body>
    </html>
  );
}
