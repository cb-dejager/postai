"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { ReadinessItem } from "@/lib/readiness";

type Readiness = { complete: boolean; items: ReadinessItem[] };

const missingLabels: Record<string, { nl: string; de: string }> = {
  database_connection: { nl: "databaseverbinding", de: "Datenbankverbindung" },
  app_url: { nl: "NEXT_PUBLIC_APP_URL instellen", de: "NEXT_PUBLIC_APP_URL festlegen" },
  admin_password: { nl: "ADMIN_PASSWORD instellen", de: "ADMIN_PASSWORD festlegen" },
  settings_encryption_key: { nl: "POSTAI_SETTINGS_ENCRYPTION_KEY instellen", de: "POSTAI_SETTINGS_ENCRYPTION_KEY festlegen" },
  settings_storage: { nl: "instellingen niet leesbaar; controleer de encryptiesleutel", de: "Einstellungen nicht lesbar; Verschlüsselungsschlüssel prüfen" },
  api_key: { nl: "OpenAI API-sleutel toevoegen", de: "OpenAI-API-Schlüssel hinzufügen" },
  connection_test: { nl: "modeltest uitvoeren", de: "Modelltest ausführen" },
  ollama_model: { nl: "Ollama-modeltag en OLLAMA_BASE_URL instellen", de: "Ollama-Modelltag und OLLAMA_BASE_URL festlegen" },
  ollama_connection_test: { nl: "Ollama vision- en JSON-test uitvoeren", de: "Ollama-Vision- und JSON-Test ausführen" },
  secret_key: { nl: "Stripe Secret Key toevoegen", de: "Stripe Secret Key hinzufügen" },
  live_secret_key: { nl: "vervang testkey door een live Stripe-sleutel (sk_live_)", de: "Testschlüssel durch einen Live-Stripe-Schlüssel (sk_live_) ersetzen" },
  webhook_signing_secret: { nl: "Stripe webhook signing secret toevoegen", de: "Stripe Webhook Signing Secret hinzufügen" },
  stripe_connection_test: { nl: "Stripe-verbinding testen", de: "Stripe-Verbindung testen" },
  webhook_test_event: { nl: "ondertekend Stripe-testevent ontvangen", de: "signiertes Stripe-Testereignis empfangen" },
  smtp_host: { nl: "SMTP-host instellen", de: "SMTP-Host festlegen" },
  mail_from: { nl: "MAIL_FROM instellen", de: "MAIL_FROM festlegen" },
  send_test_email: { nl: "testmail succesvol versturen", de: "Testmail erfolgreich versenden" },
};

const details: Record<ReadinessItem["id"], { nl: string; de: string; href: string }> = {
  database: { nl: "Databaseverbinding ontbreekt", de: "Datenbankverbindung fehlt", href: "/admin" },
  app: { nl: "Serverconfiguratie ontbreekt", de: "Serverkonfiguration fehlt", href: "/admin" },
  ai: { nl: "AI-provider is niet volledig getest", de: "KI-Anbieter ist nicht vollständig getestet", href: "/admin#openai" },
  stripe: { nl: "Stripe is niet volledig getest", de: "Stripe ist nicht vollständig getestet", href: "/admin#stripe" },
  smtp: { nl: "SMTP is niet volledig getest", de: "SMTP ist nicht vollständig getestet", href: "/admin#smtp" },
};

export function ReadinessNotice() {
  const { locale } = useI18n();
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/readiness", { cache: "no-store" });
      if (!response.ok) throw new Error("Readiness check failed");
      setReadiness(await response.json() as Readiness);
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 60_000);
    window.addEventListener("postai-readiness-refresh", refresh);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      window.removeEventListener("postai-readiness-refresh", refresh);
    };
  }, [refresh]);

  const missing = readiness?.items.filter((item) => !item.ready) ?? [];
  if (!unavailable && (!readiness || (readiness.complete && missing.length === 0))) return null;
  const isGerman = locale === "de";

  return (
    <section role="status" aria-live="polite" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-4 text-amber-950 sm:px-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{isGerman ? "Einige Funktionen sind noch nicht bereit" : "Nog niet alle integraties werken"}</h2>
          <p className="mt-1 text-sm">
            {unavailable
              ? (isGerman ? "Die Statusprüfung ist nicht erreichbar; PostAI kann die Integrationen nicht als funktionsfähig bestätigen." : "De statuscontrole is niet bereikbaar; PostAI kan niet bevestigen dat de integraties werken.")
              : (isGerman ? "Diese Funktionen bleiben gesperrt, bis die Einstellungen tatsächlich getestet wurden." : "Deze functies blijven geblokkeerd totdat de instellingen echt zijn getest.")}
          </p>
          {missing.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-sm">
              {missing.map((item) => {
                const detail = details[item.id];
                return (
                  <li key={item.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>{detail[isGerman ? "de" : "nl"]}{item.missing.length ? ` — ${item.missing.map((code) => missingLabels[code]?.[isGerman ? "de" : "nl"] ?? code).join(", ")}` : ""}</span>
                    <Link href={detail.href} className="inline-flex items-center gap-1 font-bold underline underline-offset-2">
                      {isGerman ? "Konfigurieren" : "Instellen"}<ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {unavailable ? (
            <Link href="/admin" className="mt-2 inline-flex items-center gap-1 text-sm font-bold underline underline-offset-2">
              {isGerman ? "Systemeinstellungen öffnen" : "Open systeeminstellingen"}<ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
