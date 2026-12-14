import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CollaBrains PostAI",
    short_name: "PostAI",
    description: "Brieven voorbereiden, controleren en versturen.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#f2f1ee",
    theme_color: "#f2f1ee",
    lang: "nl-NL",
    dir: "ltr",
    categories: ["business", "productivity"],
    icons: [
      { src: "/logo/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
