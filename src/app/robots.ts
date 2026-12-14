import type { MetadataRoute } from "next";

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

/** Keep private workspaces and API routes out of search engines; the free tool is public by design. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/gratis", "/login", "/juridisch"],
        disallow: [
          "/dashboard",
          "/generator",
          "/brieven",
          "/contacten",
          "/clienten",
          "/bestellingen",
          "/checkout",
          "/profiel",
          "/sjablonen",
          "/agenda",
          "/admin",
          "/api/",
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
    host: BASE_URL,
  };
}
