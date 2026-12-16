import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { fillFormFromDocument } from "@/lib/letters/forms";
import { formatLetterDate } from "@/lib/format";
import { ProviderNotConfiguredError } from "@/lib/provider-errors";
import { rateLimit } from "@/lib/rate-limit";
import { OllamaBusyError, OllamaDocumentError } from "@/lib/ollama";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const AI_WINDOW_MS = 60 * 60 * 1000;
const MAX_AI_PER_WINDOW = 40;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const profileSchema = z.object({
  fullName: z.string().max(200),
  street: z.string().max(200),
  postalCode: z.string().max(20),
  city: z.string().max(120),
  country: z.enum(["NL", "DE"]),
  email: z.string().max(255),
  phone: z.string().max(40),
  birthDate: z.string().max(20),
  references: z
    .array(z.object({ label: z.string().max(80), value: z.string().max(200) }))
    .max(30),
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
 * POST /api/fill-form (multipart/form-data)
 *   file        – photo (JPG, PNG, WEBP) or PDF of a paper form (max 10 MB)
 *   instruction – optional free text, e.g. "2 Personen, keine Haustiere"
 *   profile     – JSON with the user's knowledge profile
 *   locale      – "nl" | "de" (summary language)
 * Returns detected fields prefilled strictly from profile + instruction.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  // AI/OCR runs are expensive: cap them per account (failed calls count too).
  const limit = rateLimit(`ai-fill:${user.id}`, MAX_AI_PER_WINDOW, AI_WINDOW_MS);
  if (!limit.allowed) return apiError("too_many_requests", 429);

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

  const instruction = String(form.get("instruction") ?? "").slice(0, 1000);
  const profile = profileSchema.safeParse(parseJsonField(form.get("profile")));
  if (!profile.success) return apiError("invalid_input", 422);

  try {
    const { form: filled, demo } = await fillFormFromDocument({
      document: {
        buffer: Buffer.from(await file.arrayBuffer()),
        mimeType,
        fileName: file.name || "formulier",
      },
      instruction,
      profile: profile.data,
      locale: form.get("locale") === "de" ? "de" : "nl",
      today: formatLetterDate(),
      demoAccount: user.email === "demo@postai.app",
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
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError)
      return apiError("provider_not_configured", 503);
    if (error instanceof OllamaDocumentError) return apiError(error.code, 422);
    if (error instanceof OllamaBusyError) return apiError("ai_busy", 503);
    console.error(
      "[fill-form] AI request failed",
      error instanceof Error ? error.name : "unknown",
    );
    return apiError("ai_failed", 502);
  }
}
