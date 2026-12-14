import type { MetadataRoute } from "next";

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

/** Public pages only; the account workspace stays behind authentication. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${BASE_URL}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE_URL}/gratis`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/login`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/login?mode=register`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/juridisch`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];
}
