"use server";

import { slotQuerySchema, getAvailableSlots } from "@/lib/booking/slots";

export async function getPublicAvailableSlotsAction(input: unknown) {
  const parsed = slotQuerySchema.safeParse(input);
  if (!parsed.success) return { slots: [], message: "Selecciona un servicio, profesional y fecha válidos." };
  const slots = await getAvailableSlots(parsed.data);
  return { slots, message: slots.length ? "" : "No encontramos horarios disponibles para esta fecha." };
}
