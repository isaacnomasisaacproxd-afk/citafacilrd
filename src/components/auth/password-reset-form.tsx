"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { AuthFeedback } from "@/components/auth/auth-feedback";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { requestPasswordResetAction, updatePasswordAction } from "@/lib/actions/auth";

export function PasswordResetRequestForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, { status: "idle" as const, message: "" });
  return (
    <form action={formAction} className="grid gap-5">
      <TextField name="email" label="Correo electrónico" type="email" autoComplete="email" placeholder="nombre@negocio.com" required />
      <AuthFeedback status={state.status} message={state.message} />
      <Button type="submit" className="min-h-12 w-full" disabled={pending}>
        {pending ? <><LoaderCircle size={16} className="animate-spin" /> Enviando enlace…</> : <>Enviar enlace <ArrowRight size={16} /></>}
      </Button>
      <p className="text-center text-sm text-[#77867e]"><Link href="/login" className="font-semibold text-[#28704f] hover:text-[#174b36]">Volver al inicio de sesión</Link></p>
    </form>
  );
}

export function UpdatePasswordForm() {
  const [state, formAction, pending] = useActionState(updatePasswordAction, { status: "idle" as const, message: "" });
  return (
    <form action={formAction} className="grid gap-5">
      <TextField name="password" label="Nueva contraseña" type="password" autoComplete="new-password" hint="Usa al menos 8 caracteres." minLength={8} maxLength={128} required />
      <TextField name="confirmPassword" label="Confirma la contraseña" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      <AuthFeedback status={state.status} message={state.message} />
      <Button type="submit" className="min-h-12 w-full" disabled={pending}>
        {pending ? <><LoaderCircle size={16} className="animate-spin" /> Guardando…</> : <>Actualizar contraseña <ArrowRight size={16} /></>}
      </Button>
    </form>
  );
}
