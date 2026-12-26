import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LegalFooter } from "@/components/legal-footer";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://citafacilrd.com"),
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  twitter: {
    card: "summary_large_image",
    title: "CitaFácilRD · Citas más fáciles, días más tranquilos",
    description: "Agenda, reservas y servicios de tu negocio en un solo lugar.",
  },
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Instrument+Serif&family=Geist+Mono&display=swap" />
      </head>
      <body>
        {children}
        <LegalFooter />
      </body>
    </html>
  );
}
