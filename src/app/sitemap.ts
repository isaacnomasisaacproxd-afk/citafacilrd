import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

const siteUrl = "https://citafacilrd.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: siteUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/planes`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/negocios`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/dmca`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];

  // Include active public business pages so search engines can discover them
  // even when the directory is rendered dynamically from Supabase.
  const supabase = await createClient();
  const { data: businesses, error } = await supabase
    .from("businesses")
    .select("slug")
    .eq("status", "active");

  if (error || !businesses?.length) return staticPages;

  const businessPages: MetadataRoute.Sitemap = businesses
    .filter((business) => typeof business.slug === "string" && business.slug.length > 0)
    .map((business) => ({
      url: `${siteUrl}/${encodeURIComponent(business.slug)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  return [...staticPages, ...businessPages];
}
