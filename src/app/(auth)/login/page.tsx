import type { Metadata } from "next";
import { AuthFeedback } from "@/components/auth/auth-feedback";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { safeRedirectPath } from "@/lib/auth/redirects";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; auth?: string }>;
}) {
  const params = await searchParams;
  const authError = params.auth === "callback_error" || params.auth === "expired_link";

  return (
    <AuthShell eyebrow="Bienvenido de vuelta" title="Inicia sesión." description="Reserva tus citas o administra tu negocio con CitaFácilRD.">
      <div className="grid gap-5">
        {authError && <AuthFeedback status="error" message={params.auth === "expired_link" ? "Este enlace ya no está disponible. Solicita uno nuevo." : "No pudimos validar el enlace. Inténtalo de nuevo."} />}
        <LoginForm nextPath={params.next ? safeRedirectPath(params.next) : ""} />
      </div>
    </AuthShell>
  );
}
