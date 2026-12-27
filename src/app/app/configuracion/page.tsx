import { Globe2, Store } from "lucide-react";
import { Card } from "@/components/ui/card";
import { BusinessProfileForm, BookingSettingsForm } from "@/features/dashboard/settings/settings-forms";
import { getCurrentBusiness } from "@/features/dashboard/business-context";
import { getPageSettings } from "@/features/page-settings/data";
import { getLocations } from "@/features/location/data";
import { LocationForm } from "@/features/location/form";
import { getMedia } from "@/features/media/data";
import { MediaManager } from "@/features/media/manager";
import { PageSettingsCard } from "@/features/page-settings/form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { business, supabase } = await getCurrentBusiness();
  const { data: settings } = await supabase.from("business_settings").select("*").eq("business_id", business.id).maybeSingle();
  const { data: profile } = await supabase.from("businesses").select("id,name,category,description,tagline,address,phone,whatsapp,maps_url,brand_color,slug,timezone,status").eq("id", business.id).maybeSingle();
  if (!settings || !profile) return <Card className="rounded-2xl p-6 text-sm text-[#3D6770]">No pudimos cargar la configuración. Actualiza la página para intentarlo otra vez.</Card>;
  const page = await getPageSettings(business.id);
  const media = await getMedia([business.id]);
  const locations = await getLocations();
  const location = locations?.find((item) => item.business_id === business.id);
  return <div className="grid gap-6"><div><p className="section-eyebrow">Preferencias</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Configuración</h1><p className="mt-2 text-sm text-[#3D6770]">Personaliza tu página y establece las reglas de reserva.</p></div>
    <Card className="flex flex-wrap items-center gap-3 rounded-2xl p-4"><span className="grid size-10 place-items-center rounded-xl bg-[#F5F8FA] text-[#3D6770]"><Store size={18}/></span><div><p className="font-semibold text-[#0F3D47]">/{profile.slug}</p><p className="mt-1 text-xs text-[#3D6770]">Zona horaria: {profile.timezone.replaceAll("_", " ")} · Moneda: DOP</p></div><Globe2 className="ml-auto text-[#3D6770]" size={19}/></Card>
    {locations && <LocationForm businessId={business.id} city={location?.city} sector={location?.sector}/>}<MediaManager businessId={business.id} media={media}/><PageSettingsCard businessId={business.id} slug={profile.slug} {...page}/><BusinessProfileForm business={profile}/><BookingSettingsForm businessId={business.id} settings={settings}/>
  </div>;
}
