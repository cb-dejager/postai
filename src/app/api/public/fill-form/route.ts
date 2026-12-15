import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { fillFormFromDocument } from "@/lib/letters/forms";
import { formatLetterDate } from "@/lib/format";
import { guestKey, rateLimit } from "@/lib/rate-limit";
import { ProviderNotConfiguredError } from "@/lib/provider-errors";
import { OllamaBusyError, OllamaDocumentError } from "@/lib/ollama";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;

const profileSchema = z.object({
  fullName: z.string().max(200),
  street: z.string().max(200),
  postalCode: z.string().max(20),
  city: z.string().max(120),
  country: z.enum(["NL", "DE"]),
  email: z.string().max(255).optional(),
  phone: z.string().max(40).optional(),
  birthDate: z.string().max(20).optional(),
  references: z
    .array(z.object({ label: z.string().max(80), value: z.string().max(200) }))
    .max(30)
    .optional(),
});

function parseJsonField(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string" || value.trim() === "") return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * POST /api/public/fill-form — the free, no-account tool on /gratis.
 * Nothing is stored: no account, no letter, no upload. Per-IP rate limited.
 */
export async function POST(req: Request) {
  const limit = rateLimit(
    `public-fill:${guestKey(req)}`,
    MAX_PER_WINDOW,
    WINDOW_MS,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited", retryAfterSeconds: limit.retryAfterSeconds },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return apiError("file_required", 400);
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return apiError("file_required", 422);

  const mimeType = file.type === "image/jpg" ? "image/jpeg" : file.type;
  if (!ALLOWED_TYPES.has(mimeType)) return apiError("file_type", 415);
  if (file.size > MAX_BYTES) return apiError("file_too_large", 413);

  const parsedProfile = profileSchema.safeParse(
    parseJsonField(form.get("profile")),
  );
  if (!parsedProfile.success) return apiError("invalid_input", 422);
  const profile = parsedProfile.data;

  try {
    const { form: filled, demo } = await fillFormFromDocument({
      document: {
        buffer: Buffer.from(await file.arrayBuffer()),
        mimeType,
        fileName: file.name || "formulier",
      },
      instruction: String(form.get("instruction") ?? "").slice(0, 1000),
      profile: {
        fullName: profile.fullName,
        street: profile.street,
        postalCode: profile.postalCode,
        city: profile.city,
        country: profile.country,
        email: profile.email ?? "",
        phone: profile.phone ?? "",
        birthDate: profile.birthDate ?? "",
        references: profile.references ?? [],
      },
      locale: form.get("locale") === "de" ? "de" : "nl",
      today: formatLetterDate(),
      // The public tool uses the real configured provider in production. In local
      // development, a missing key still yields a clearly labelled sample.
      demoAccount: false,
    });

    return NextResponse.json(
      {
        form_title: filled.title,
        form_language: filled.language,
        recipient_name: filled.recipient.name,
        recipient_line1: filled.recipient.line1,
        recipient_line2: filled.recipient.line2,
        recipient_email: filled.recipient.email,
        fields: filled.fields,
        summary: filled.summary,
        demo,
        remaining: limit.remaining,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError)
      return apiError("provider_not_configured", 503);
    if (error instanceof OllamaDocumentError) return apiError(error.code, 422);
    if (error instanceof OllamaBusyError) return apiError("ai_busy", 503);
    console.error(
      "[public/fill-form] failed",
      error instanceof Error ? error.name : "unknown",
    );
    return apiError("ai_failed", 502);
  }
}
