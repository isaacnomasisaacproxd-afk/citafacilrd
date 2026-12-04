import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/planes", "/negocios", "/dmca"],
        disallow: [
          "/app/",
          "/platform/",
          "/api/",
          "/cuenta/",
          "/onboarding/",
          "/login",
          "/registro",
          "/recuperar",
          "/actualizar-contrasena",
          "/reserva/",
        ],
      },
    ],
    sitemap: "https://citafacilrd.com/sitemap.xml",
    host: "https://citafacilrd.com",
  };
}
