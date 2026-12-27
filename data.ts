import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type Location = { business_id: string; city: string; sector: string | null };

// La tabla no está en los tipos generados.
export function locationDb() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createAdminClient() as any;
}

// Sin la migración devuelve null: el directorio funciona sin estos filtros.
export async function getLocations(): Promise<Location[] | null> {
  try {
    const { data, error } = await locationDb().from("business_location").select("business_id,city,sector").limit(5000);
    return error ? null : ((data ?? []) as Location[]);
  } catch {
    return null;
  }
}
