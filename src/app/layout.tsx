import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope";
import "./globals.css";
import { I18nProvider } from "@/i18n/provider";
import { getServerLocale } from "@/i18n/server";
import { ToastProvider } from "@/components/ui/toast";
import { Atmosphere } from "@/components/layout/atmosphere";
import { NetworkStatus } from "@/components/layout/network-status";

export const viewport: Viewport = {
  themeColor: "#f2f1ee",
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const isDe = locale === "de";
  return {
    title: isDe
      ? "CollaBrains PostAI — Behördenbriefe mit KI, gedruckt & versendet"
      : "CollaBrains PostAI — Brieven met AI, geprint & verstuurd",
    description: isDe
      ? "Foto oder PDF hochladen, KI füllt aus, wir drucken und versenden Ihren Brief im DIN-5008-Format."
      : "Foto of PDF uploaden, AI vult in, wij printen en versturen je brief in DIN 5008-formaat.",
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "PostAI",
    },
    other: {
      "apple-mobile-web-app-capable": "yes",
    },
    icons: {
      icon: [
        { url: "/logo/icons/icon-192.png", type: "image/png", sizes: "192x192" },
        { url: "/logo/icons/icon-512.png", type: "image/png", sizes: "512x512" },
      ],
      apple: [{ url: "/logo/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getServerLocale();

  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body className="min-h-screen bg-canvas font-sans text-ink-2 antialiased">
        <Atmosphere />
        <I18nProvider initialLocale={locale}>
          <NetworkStatus />
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
