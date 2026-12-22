import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { UpdatePasswordForm } from "@/components/auth/password-reset-form";
import { requireUser } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Cambiar contraseña" };
export const dynamic = "force-dynamic";

export default async function UpdatePasswordPage() {
  await requireUser();
  return (
    <AuthShell eyebrow="Protege tu cuenta" title="Elige una contraseña nueva." description="Usa una contraseña que no compartas con otros servicios.">
      <UpdatePasswordForm />
    </AuthShell>
  );
}
