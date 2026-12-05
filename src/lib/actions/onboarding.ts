"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthorizationError, requireUser, requireSuperadmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type OnboardingActionState = {
  status: "idle" | "success" | "error";
  message: string;
  redirectTo?: string;
};

function normalizeBusinessSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\//g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const onboardingSchema = z.object({
  businessName: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(120),
  slug: z.string().min(3, "Escribe al menos 3 caracteres para tu enlace.").max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "No pudimos preparar ese enlace. Usa letras, números o guiones."),
  category: z.string().trim().min(2, "Escribe el tipo de servicio.").max(80),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  employeeName: z.string().trim().min(2, "Escribe el nombre del profesional.").max(120),
  serviceName: z.string().trim().min(2, "Escribe el nombre del servicio.").max(120),
  servicePrice: z.coerce.number().finite().min(0).max(9999999),
  durationMinutes: z.coerce.number().int().min(5).max(720),
  days: z.array(z.enum(["0", "1", "2", "3", "4", "5", "6"])).min(1, "Selecciona al menos un día de atención."),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Indica una hora válida."),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Indica una hora válida."),
});

function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function onboardingError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("slug_en_uso") || normalized.includes("businesses_slug_key") || normalized.includes("duplicate key")) return "Ese enlace ya está ocupado. Te sugerimos añadir tu sector o ciudad al final, por ejemplo: romers-studio-santiago.";
  if (normalized.includes("ya_tiene_negocio")) return "Esta cuenta ya tiene un negocio registrado. Entra al panel para administrarlo o usa otra cuenta.";
  if (normalized.includes("plan_no_configurado")) return "No hay un plan inicial disponible. Contacta al equipo de CitaFácilRD.";
  if (normalized.includes("limite_empleados_plan")) return "La configuración inicial supera el límite del plan.";
  if (normalized.includes("zona_horaria_invalida")) return "La zona horaria seleccionada no es válida.";
  if (normalized.includes("datos_invalidos") || normalized.includes("businesses_slug_check")) return "El enlace no tiene un formato válido. Escribe solo el nombre, sin la barra / del principio.";
  return "No pudimos crear tu negocio. Revisa los datos e inténtalo otra vez. Si vuelve a ocurrir, contacta con soporte e indica este mensaje: " + message.slice(0, 140);
}

export async function onboardBusinessAction(
  _previous: OnboardingActionState,
  formData: FormData,
): Promise<OnboardingActionState> {
  const user = await requireUser();
  const businessName = formString(formData, "businessName");
  const submittedSlug = formString(formData, "slug");
  const parsed = onboardingSchema.safeParse({
    businessName,
    slug: normalizeBusinessSlug(submittedSlug || businessName),
    category: formString(formData, "category"),
    phone: formString(formData, "phone"),
    address: formString(formData, "address"),
    employeeName: formString(formData, "employeeName"),
    serviceName: formString(formData, "serviceName"),
    servicePrice: formString(formData, "servicePrice"),
    durationMinutes: formString(formData, "durationMinutes"),
    days: formData.getAll("days").filter((value): value is string => typeof value === "string"),
    startTime: formString(formData, "startTime"),
    endTime: formString(formData, "endTime"),
  });

  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Revisa la información del formulario." };
  if (parsed.data.endTime <= parsed.data.startTime) {
    return { status: "error", message: "La hora de cierre debe ser posterior a la hora de apertura." };
  }

  const data = parsed.data;
  const businessData = {
    slug: data.slug,
    name: data.businessName,
    category: data.category,
    phone: data.phone || null,
    address: data.address || null,
    timezone: "America/Santo_Domingo",
    employees: [
      {
        name: data.employeeName,
        hours: data.days.map((weekday) => ({ weekday: Number(weekday), start_time: data.startTime, end_time: data.endTime })),
        services: [{ name: data.serviceName, price: data.servicePrice, duration_minutes: data.durationMinutes }],
      },
    ],
  };

  try {
    const admin = createAdminClient();
    const { data: businessId, error } = await admin.rpc("onboard_business", {
      p_user_id: user.id,
      p_data: businessData,
    });
    if (error || !businessId) return { status: "error", message: onboardingError(error?.message ?? "business id missing") };

    const supabase = await createClient();
    const { data: business } = await supabase.from("businesses").select("status").eq("id", businessId).maybeSingle();
    const status = business?.status ?? "pending";
    revalidatePath("/app");

    return {
      status: "success",
      message: status === "active" ? "Tu negocio está listo." : "Recibimos la configuración. El negocio aparecerá cuando sea aprobado.",
      redirectTo: `/app?business=${encodeURIComponent(businessId)}`,
    };
  } catch {
    return { status: "error", message: "La configuración del servidor aún no está completa. Revisa las variables de entorno de Supabase." };
  }
}

export type BusinessStatusActionState = { status: "idle" | "success" | "error"; message: string };

export async function updateBusinessStatus(
  businessId: string,
  status: "active" | "suspended",
  _previous: BusinessStatusActionState,
  formData: FormData,
): Promise<BusinessStatusActionState> {
  try {
    const actor = await requireSuperadmin();
    const reason = formString(formData, "reason").trim().slice(0, 500) || null;
    const admin = createAdminClient();
    const { error } = await admin.rpc("admin_set_business_status", {
      p_actor: actor.id,
      p_business: businessId,
      p_status: status,
      ...(reason ? { p_reason: reason } : {}),
    });
    if (error) return { status: "error", message: "No se pudo actualizar el estado del negocio." };
    revalidatePath("/platform/negocios");
    revalidatePath("/app");
    return { status: "success", message: status === "active" ? "Negocio aprobado." : "Negocio suspendido." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { status: "error", message: "No tienes permiso para esta acción." };
    return { status: "error", message: "No se pudo completar la acción. Revisa la configuración del servidor." };
  }
}

export async function setBusinessStatusFormAction(businessId: string, status: "active" | "suspended", formData: FormData): Promise<void> {
  await updateBusinessStatus(businessId, status, { status: "idle" as const, message: "" }, formData);
}
