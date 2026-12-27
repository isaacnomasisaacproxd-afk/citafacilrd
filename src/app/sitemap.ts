import type { MetadataRoute } from "next";
import { createAdminClient } from "@/lib/supabase/admin";

const siteUrl = "https://citafacilrd.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: siteUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/planes`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/para-negocios`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/negocios`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/dmca`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];

  // Preview environments may intentionally omit privileged database credentials.
  // Keep the static sitemap available without throwing during build-time generation.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    return staticPages;
  }

  try {
    const supabase = createAdminClient();
    const { data: businesses, error } = await supabase
      .from("businesses")
      .select("slug,updated_at")
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(50000);

    if (error) throw error;

    const businessPages: MetadataRoute.Sitemap = (businesses ?? [])
      .filter((business) => Boolean(business.slug))
      .map((business) => ({
        url: `${siteUrl}/${business.slug}`,
        lastModified: business.updated_at ? new Date(business.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.7,
      }));

    return [...staticPages, ...businessPages];
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    console.warn("[sitemap] Dynamic business URLs unavailable; using static pages.", message);
    return staticPages;
  }
}
