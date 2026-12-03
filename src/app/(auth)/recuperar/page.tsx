import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordResetRequestForm } from "@/components/auth/password-reset-form";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPasswordPage() {
  return (
    <AuthShell eyebrow="Recupera el acceso" title="Restablece tu contraseña." description="Te enviaremos un enlace seguro al correo asociado a tu cuenta.">
      <PasswordResetRequestForm />
    </AuthShell>
  );
}
