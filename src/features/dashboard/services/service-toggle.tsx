"use client";

import { useState, useTransition } from "react";
import { setServiceActiveAction } from "@/lib/actions/catalog";

export function ServiceToggle({ businessId, serviceId, active }: { businessId: string; serviceId: string; active: boolean }) {
  const [message, setMessage] = useState(""); const [pending, startTransition] = useTransition();
  return <div><button type="button" disabled={pending} onClick={() => startTransition(async () => { const result = await setServiceActiveAction({ businessId, serviceId, active: !active }); setMessage(result.message); })} className="text-sm font-semibold text-[#286846] disabled:opacity-50">{pending ? "Guardando…" : active ? "Desactivar" : "Activar"}</button>{message && <p className="mt-1 text-xs text-[#718077]" role="status">{message}</p>}</div>;
}
