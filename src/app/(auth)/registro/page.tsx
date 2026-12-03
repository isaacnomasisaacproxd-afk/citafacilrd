import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  return (
    <AuthShell eyebrow="Comienza con lo esencial" title="Crea tu cuenta." description="Como cliente reservas citas en cualquier negocio. Si tienes un negocio, recibes reservas y organizas tu agenda.">
      <RegisterForm defaultType={tipo === "cliente" ? "cliente" : "negocio"} />
    </AuthShell>
  );
}
