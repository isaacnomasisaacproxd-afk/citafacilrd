import type { MetadataRoute } from "next";

const siteUrl = "https://citafacilrd.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: siteUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/planes`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/negocios`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/dmca`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
