"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { AuthFeedback } from "@/components/auth/auth-feedback";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { signUpAction } from "@/lib/actions/auth";

export function RegisterForm({ defaultType = "negocio" }: { defaultType?: "cliente" | "negocio" }) {
  const [state, formAction, pending] = useActionState(signUpAction, { status: "idle" as const, message: "" });

  return (
    <form action={formAction} className="grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="text-sm font-semibold text-[#0F3D47]">¿Cómo vas a usar CitaFácilRD?</legend>
        <div className="grid grid-cols-2 gap-2">
          {([["cliente", "Soy cliente", "Quiero reservar citas"], ["negocio", "Tengo un negocio", "Quiero recibir reservas"]] as const).map(([value, title, hint]) => (
            <label key={value} className="grid cursor-pointer gap-0.5 rounded-xl border border-[#D5E3E6] bg-white p-3 text-sm has-[:checked]:border-[#0F3D47] has-[:checked]:bg-[#F5F8FA]">
              <input type="radio" name="accountType" value={value} defaultChecked={defaultType === value} className="sr-only" />
              <span className="font-semibold text-[#0F3D47]">{title}</span>
              <span className="text-xs text-[#3D6770]">{hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField name="fullName" label="Tu nombre" autoComplete="name" placeholder="Nombre y apellido" minLength={2} maxLength={120} required />
      <TextField name="birthDate" label="Fecha de nacimiento" type="date" autoComplete="bday" hint="Debes tener al menos 13 años. Solo la usamos para verificar tu edad y no la guardamos." required />
      <TextField name="email" label="Correo electrónico" type="email" autoComplete="email" placeholder="nombre@correo.com" required />
      <TextField name="password" label="Crea una contraseña" type="password" autoComplete="new-password" hint="Usa al menos 8 caracteres." minLength={8} maxLength={128} required />
      <AuthFeedback status={state.status} message={state.message} />
      <Button type="submit" className="mt-1 min-h-12 w-full" disabled={pending}>
        {pending ? <><LoaderCircle size={16} className="animate-spin" /> Creando cuenta…</> : <>Crear cuenta <ArrowRight size={16} /></>}
      </Button>
      <p className="text-center text-sm text-[#3D6770]">
        ¿Ya tienes cuenta? <Link href="/login" className="font-semibold text-[#0F3D47] hover:text-[#0F3D47]">Inicia sesión</Link>
      </p>
    </form>
  );
}
