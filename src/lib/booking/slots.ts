import "server-only";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const slotQuerySchema = z.object({
  businessSlug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  serviceId: z.uuid(),
  employeeId: z.uuid(),
  date: z.iso.date(),
});

export async function getAvailableSlots(input: z.infer<typeof slotQuerySchema>): Promise<string[]> {
  const parsed = slotQuerySchema.safeParse(input);
  if (!parsed.success) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_available_slots", {
    p_business_slug: parsed.data.businessSlug,
    p_service_id: parsed.data.serviceId,
    p_employee_id: parsed.data.employeeId,
    p_local_date: parsed.data.date,
  });
  if (error || !data) return [];
  return data.map(({ slot_start }) => slot_start);
}
