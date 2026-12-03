"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { AuthFeedback } from "@/components/auth/auth-feedback";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { signInAction } from "@/lib/actions/auth";

export function LoginForm({ nextPath = "" }: { nextPath?: string }) {
  const [state, formAction, pending] = useActionState(signInAction, { status: "idle" as const, message: "" });

  return (
    <form action={formAction} className="grid gap-5">
      <input type="hidden" name="next" value={nextPath} />
      <TextField name="email" label="Correo electrónico" type="email" autoComplete="email" placeholder="nombre@correo.com" required />
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <label className="text-sm font-semibold text-[#345c4a]" htmlFor="login-password">Contraseña</label>
          <Link href="/recuperar" className="text-xs font-semibold text-[#327354] hover:text-[#194b37]">¿La olvidaste?</Link>
        </div>
        <input id="login-password" name="password" type="password" autoComplete="current-password" minLength={8} maxLength={128} required className="min-h-11 w-full rounded-xl border border-[#dce5dc] bg-white px-3.5 text-sm text-[#173b31] outline-none transition placeholder:text-[#a0aaa3] focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70" />
      </div>
      <AuthFeedback status={state.status} message={state.message} />
      <Button type="submit" className="min-h-12 w-full" disabled={pending}>
        {pending ? <><LoaderCircle size={16} className="animate-spin" /> Ingresando…</> : <>Iniciar sesión <ArrowRight size={16} /></>}
      </Button>
      <p className="text-center text-sm text-[#77867e]">
        ¿Aún no tienes cuenta? <Link href="/registro" className="font-semibold text-[#28704f] hover:text-[#174b36]">Crea tu cuenta</Link>
      </p>
    </form>
  );
}
