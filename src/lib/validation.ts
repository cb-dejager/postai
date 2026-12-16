import { z } from "zod";
import { readDeadlinePhrase } from "@/lib/agenda/source";
import { validDay } from "@/lib/agenda/dates";
import { reminderChoices } from "@/lib/agenda/types";
import { repairFields } from "@/lib/letters/field-guard";

/** Shared zod schemas for API input validation (server) and form checks (client). */

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidSchema = z.string().regex(UUID_RE, "invalid_id");

export const countrySchema = z.enum(["NL", "DE"]);
export const categorySchema = z.enum([
  "tax",
  "insurance",
  "pension",
  "employer",
  "bank",
  "government",
  "other",
]);
export const shippingSchema = z.enum(["standard", "registered"]);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(200),
});

export const formFieldSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  value: z.string().trim().max(500),
  x: z.number().min(0).max(100).optional(),
  y: z.number().min(0).max(100).optional(),
  width: z.number().min(0).max(100).optional(),
  height: z.number().min(0).max(100).optional(),
  fontSize: z.number().min(6).max(24).optional(),
});

// Guard rail: a value that is exactly another field's label (or its own) is the
// signature of a label/value mismatch and is cleared before anything is stored.
export const formFieldsSchema = z
  .array(formFieldSchema)
  .max(60)
  .transform((fields) => repairFields(fields));

export const emailOrEmptySchema = z.union([z.string().trim().email().max(255), z.literal("")]);

export const letterCreateSchema = z.object({
  senderProfileId: uuidSchema.nullish(),
  kind: z.enum(["letter", "form"]).optional(),
  formFields: formFieldsSchema.optional(),
  formImageBase64: z.string().max(10_000_000).nullish(),
  recipientEmail: emailOrEmptySchema.optional(),
  title: z.string().trim().min(1).max(200),
  sourceKind: z.enum(["image", "pdf", "none"]).optional(),
  sourceFileName: z.string().max(255).nullable().optional(),
  extraInstruction: z.string().max(2000).optional(),
  recipientName: z.string().max(200).optional(),
  recipientLine1: z.string().max(200).optional(),
  recipientLine2: z.string().max(200).optional(),
  reference: z.string().max(200).optional(),
  subject: z.string().max(300).optional(),
  body: z.string().max(20000).optional(),
  summary: z.string().max(4000).optional(),
  deadlineHint: z.object({ phrase: z.string().max(85), example: z.boolean() })
    .transform(({ phrase, example }) => readDeadlinePhrase(phrase, example)).nullish(),
  status: z.enum(["draft", "ready"]).optional(),
});

export const letterUpdateSchema = letterCreateSchema.partial();

export type NewLetter = z.input<typeof letterCreateSchema>;

const deadlineFields = z.object({
  title: z.string().trim().min(1).max(180),
  dueOn: z.string().refine(validDay),
  remindDays: z.literal([...reminderChoices]).nullable(),
  note: z.string().trim().max(800),
  letterId: uuidSchema.nullable(),
});

export const deadlineCreateSchema = deadlineFields.extend({
  note: deadlineFields.shape.note.default(""),
  letterId: deadlineFields.shape.letterId.default(null),
  remindDays: deadlineFields.shape.remindDays.default(3),
  draft: letterCreateSchema.omit({ status: true }).optional(),
}).strict().refine((value) => !(value.draft && value.letterId));

export const deadlineUpdateSchema = deadlineFields.partial().extend({
  completed: z.boolean().optional(),
  revision: z.int().positive().max(2147483646).optional(),
}).strict().refine((value) => Object.keys(value).some((key) => key !== "revision"));

export const contactCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(200).optional(),
  country: countrySchema.optional(),
  category: categorySchema.optional(),
  notes: z.string().max(2000).optional(),
});

export const contactUpdateSchema = contactCreateSchema.partial();

export const signatureDataUrlSchema = z
  .string()
  .max(200_000)
  .refine((value) => value === "" || value.startsWith("data:image/png;base64,"), "invalid_signature");

export const senderSchema = z.object({
  name: z.string().trim().min(1).max(200),
  street: z.string().trim().min(1).max(200),
  postalCode: z.string().trim().min(2).max(20),
  city: z.string().trim().min(1).max(120),
  country: countrySchema,
  email: z.string().max(255),
  phone: z.string().max(40),
  signatureDataUrl: signatureDataUrlSchema.nullable().optional(),
});

export const profileReferenceSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().max(80),
  value: z.string().trim().max(200),
});

export const clientProfileCreateSchema = z.object({
  label: z.string().trim().min(1).max(120),
  fullName: z.string().trim().min(1).max(200),
  street: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().max(20).optional(),
  city: z.string().trim().max(120).optional(),
  country: countrySchema.optional(),
  email: z.string().trim().max(255).optional(),
  phone: z.string().trim().max(40).optional(),
  birthDate: z.string().trim().max(20).optional(),
  references: z.array(profileReferenceSchema).max(30).optional(),
  signatureDataUrl: signatureDataUrlSchema.nullable().optional(),
  isDefault: z.boolean().optional(),
});

export const clientProfileUpdateSchema = clientProfileCreateSchema.partial();

export const checkoutSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("letter"),
    letterId: uuidSchema,
    shippingMethod: shippingSchema,
    sender: senderSchema,
  }),
  z.object({
    kind: z.literal("subscription"),
  }),
  z.object({
    kind: z.literal("email_credits"),
    bundle: z.enum(["single", "bundle_10"]),
  }),
]);

export const systemSettingsUpdateSchema = z.object({
  aiProvider: z.enum(["openai", "ollama"]).optional(),
  ollamaModel: z.string().trim().max(100).regex(/^(?:|[A-Za-z0-9][A-Za-z0-9._:/-]*)$/).optional(),
  openaiApiKey: z.string().trim().max(1000).optional(),
  openaiModel: z.string().trim().min(1).max(100).optional(),
  stripePublishableKey: z.string().trim().max(255).optional(),
  stripeSecretKey: z.string().trim().max(1000).optional(),
  stripeWebhookSecret: z.string().trim().max(1000).optional(),
  smtpHost: z.string().trim().max(255).optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().trim().max(255).optional(),
  smtpPass: z.string().max(1000).optional(),
  mailFrom: z.string().trim().max(255).optional(),
  googleClientId: z.string().trim().max(255).optional(),
  googleClientSecret: z.string().max(1000).optional(),
  appleClientId: z.string().trim().max(255).optional(),
  appleTeamId: z.string().trim().max(64).optional(),
  appleKeyId: z.string().trim().max(64).optional(),
  appleSecret: z.string().max(4000).optional(),
});

export const testSmtpSchema = z.object({
  to: z.string().trim().email().max(255).optional(),
});

export const orderActionSchema = z.object({
  action: z.literal("cancel"),
});

export const adminOrderActionSchema = z.object({
  action: z.literal("mark_sent"),
  trackingCode: z.string().trim().max(60).optional(),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1).max(200),
});

export const privacyDeleteSchema = z.object({
  /** Must equal VERWIJDEREN (NL) or LÖSCHEN (DE) — guards against accidental deletion. */
  confirm: z.string().min(1).max(40),
});

export const sendEmailSchema = z.object({
  to: z.string().trim().email().max(255),
  subject: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
  pdfBase64: z.string().min(100).max(15_000_000),
  filename: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9._-]+$/),
  letterId: uuidSchema.optional(),
  locale: z.enum(["nl", "de"]).optional(),
});

export const reportCategorySchema = z.enum([
  "bug",
  "improvement",
  "account",
  "payment",
  "other",
]);
export const reportPrioritySchema = z.enum(["low", "normal", "high"]);
export const reportStatusSchema = z.enum([
  "new",
  "in_progress",
  "resolved",
  "closed",
]);

/** Whitelist only: unknown keys are dropped by zod before anything is stored. */
export const reportContextSchema = z.object({
  viewport: z
    .object({
      w: z.number().int().min(0).max(10000),
      h: z.number().int().min(0).max(10000),
    })
    .optional(),
  locale: z
    .string()
    .regex(/^[a-z]{2}(-[A-Z]{2})?$/)
    .max(8)
    .optional(),
  userAgent: z
    .string()
    .max(200)
    // Control characters would corrupt logs and the Content-Disposition header.
    .regex(/^[^\u0000-\u001f\u007f]*$/)
    .optional(),
});

export const problemReportCreateSchema = z.object({
  subject: z.string().trim().min(3).max(160),
  category: reportCategorySchema,
  description: z.string().trim().min(10).max(4000),
  priority: reportPrioritySchema.default("normal"),
  /** Raw client pathname; re-sanitized server-side before storage. */
  route: z.string().max(512).nullish(),
  context: reportContextSchema.nullish(),
});

export const adminReportStatusSchema = z.object({
  status: reportStatusSchema,
});
