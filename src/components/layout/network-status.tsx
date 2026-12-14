"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";

export function NetworkStatus() {
  const { t } = useI18n();
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator && window.isSecureContext) {
      void (async () => {
        try {
          const registration = await navigator.serviceWorker.register("/sw.js", {
            scope: "/",
            updateViaCache: "none",
          });
          // Check the network copy on app entry. The worker activates immediately and
          // removes only PostAI's own old static caches; HTML and user data are never cached.
          await registration.update();
        } catch (error) {
          // Keep the app usable if a browser, proxy, or host blocks optional PWA support.
          console.warn("PostAI service worker registration/update failed.", error);
        }
      })();
    }

    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (online !== false) return null;
  return (
    <div role="status" aria-live="polite" className="relative z-50 border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm font-semibold text-amber-950">
      {t("app.offline")}
    </div>
  );
}
