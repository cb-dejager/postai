import type { Carrier, Country, ShippingMethod } from "@/lib/types";

/** All prices in euro cents, incl. VAT. Single source of truth for UI, API and Stripe. */
export const CURRENCY = "EUR";

export const SHIPPING_PRICES_CENTS: Record<ShippingMethod, number> = {
  standard: 495,
  registered: 1195,
};

export const PRO_PRICE_CENTS = 1495;

/** Free email allowance before requiring a small micro-fee, bundle, or Pro plan. */
export const FREE_EMAILS_PER_ACCOUNT = 3;
export const FREE_EMAILS_PER_GUEST = 1;

export const EMAIL_CREDIT_PRICES_CENTS = {
  single: 95,      // € 0,95 per e-mail
  bundle_10: 495,  // € 4,95 voor 10 e-mails
} as const;

export function shippingAmountCents(method: ShippingMethod): number {
  return SHIPPING_PRICES_CENTS[method];
}

/** NL senders ship with PostNL, DE senders with Deutsche Post. */
export function carrierForCountry(country: Country): Carrier {
  return country === "DE" ? "deutsche_post" : "postnl";
}

export function carrierLabelKey(carrier: Carrier): "orders.carrierPostnl" | "orders.carrierDeutschePost" {
  return carrier === "postnl" ? "orders.carrierPostnl" : "orders.carrierDeutschePost";
}

export function formatMoney(cents: number, locale: "nl" | "de" = "nl"): string {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "nl-NL", {
    style: "currency",
    currency: CURRENCY,
  }).format(cents / 100);
}
