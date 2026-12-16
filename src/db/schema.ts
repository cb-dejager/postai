import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  customType,
} from "drizzle-orm/pg-core";
import type { DeadlineHint, ReminderDays } from "@/lib/agenda/types";
import type {
  FormFieldDto,
  OrderSnapshot,
  ProblemReportContext,
  ProfileReferenceDto,
} from "@/lib/types";

/** PostgreSQL bytea for the bounded problem-report attachment (never a public URL). */
const bytea = customType<{ data: Buffer; driverParameter: Buffer; dbData: Buffer }>({
  dataType: () => "bytea",
});

/**
 * PostAI database schema (PostgreSQL via Drizzle ORM).
 * Apply reviewed, version-controlled changes with: npm run db:migrate
 * Never use drizzle-kit push against production.
 */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  plan: varchar("plan", { length: 20 }).notNull().default("free"),
  freeEmailsUsed: integer("free_emails_used").notNull().default(0),
  emailCredits: integer("email_credits").notNull().default(0),
  /** OAuth providers: subject id as returned by Google / Apple (nullable). */
  googleId: varchar("google_id", { length: 255 }).unique(),
  appleId: varchar("apple_id", { length: 255 }).unique(),
  stripeSubscriptionId: varchar("stripe_subscription_id", {
    length: 255,
  }).unique(),
  subscriptionStatus: varchar("subscription_status", { length: 40 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 hash of the random session token (the raw token only lives in the cookie). */
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

/** Admin authentication is separate from customer accounts. Only keyed token hashes are stored. */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("admin_sessions_expiry_idx").on(table.expiresAt)],
);

export const letters = pgTable(
  "letters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    sourceKind: varchar("source_kind", { length: 10 })
      .notNull()
      .default("none"),
    sourceFileName: varchar("source_file_name", { length: 255 }),
    extraInstruction: text("extra_instruction").notNull().default(""),
    recipientName: varchar("recipient_name", { length: 200 })
      .notNull()
      .default(""),
    recipientLine1: varchar("recipient_line1", { length: 200 })
      .notNull()
      .default(""),
    recipientLine2: varchar("recipient_line2", { length: 200 })
      .notNull()
      .default(""),
    reference: varchar("reference", { length: 200 }).notNull().default(""),
    subject: varchar("subject", { length: 300 }).notNull().default(""),
    body: text("body").notNull().default(""),
    summary: text("summary").notNull().default(""),
    deadlineHint: jsonb("deadline_hint").$type<DeadlineHint>(),
    /** 'letter' = answered letter, 'form' = filled-in scanned paper form. */
    kind: varchar("kind", { length: 10 }).notNull().default("letter"),
    formFields: jsonb("form_fields").$type<FormFieldDto[]>(),
    formImageBase64: text("form_image_base64"),
    recipientEmail: varchar("recipient_email", { length: 255 })
      .notNull()
      .default(""),
    senderProfileId: uuid("sender_profile_id").references(
      () => clientProfiles.id,
      { onDelete: "set null" },
    ),
    // If the client was deleted, don't silently switch to the personal signature.
    usesClientProfile: boolean("uses_client_profile").notNull().default(false),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("letters_user_id_idx").on(table.userId),
    index("letters_profile_idx").on(table.senderProfileId),
  ],
);

/** Confirmed dates are private to the workspace and never part of a print snapshot. */
export const deadlines = pgTable(
  "deadlines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    letterId: uuid("letter_id").references(() => letters.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 180 }).notNull(),
    dueOn: date("due_on", { mode: "string" }).notNull(),
    remindDays: integer("remind_days").$type<ReminderDays>(),
    note: text("note").notNull().default(""),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    revision: integer("revision").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("deadlines_user_due_idx").on(table.userId, table.dueOn),
    index("deadlines_letter_idx").on(table.letterId),
  ],
);
export type DeadlineRow = typeof deadlines.$inferSelect;

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 200 }).notNull(),
    line1: varchar("line1", { length: 200 }).notNull(),
    line2: varchar("line2", { length: 200 }).notNull().default(""),
    country: varchar("country", { length: 2 }).notNull().default("DE"),
    category: varchar("category", { length: 30 }).notNull().default("other"),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("contacts_user_id_idx").on(table.userId)],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    letterId: uuid("letter_id").references(() => letters.id, {
      onDelete: "set null",
    }),
    shippingMethod: varchar("shipping_method", { length: 20 }).notNull(),
    carrier: varchar("carrier", { length: 20 }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("EUR"),
    /** pending_payment | paid | sent | cancelled | failed */
    status: varchar("status", { length: 20 })
      .notNull()
      .default("pending_payment"),
    paymentMethod: varchar("payment_method", { length: 40 }),
    stripeSessionId: varchar("stripe_session_id", { length: 255 }).unique(),
    /** Immutable copy of sender, recipient and letter text at the moment of purchase. */
    snapshot: jsonb("snapshot").$type<OrderSnapshot>().notNull(),
    trackingCode: varchar("tracking_code", { length: 60 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (table) => [
    index("orders_user_id_idx").on(table.userId),
    index("orders_status_idx").on(table.status),
  ],
);

export const clientProfiles = pgTable(
  "client_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 120 }).notNull(),
    fullName: varchar("full_name", { length: 200 }).notNull(),
    street: varchar("street", { length: 200 }).notNull().default(""),
    postalCode: varchar("postal_code", { length: 20 }).notNull().default(""),
    city: varchar("city", { length: 120 }).notNull().default(""),
    country: varchar("country", { length: 2 }).notNull().default("DE"),
    email: varchar("email", { length: 255 }).notNull().default(""),
    phone: varchar("phone", { length: 40 }).notNull().default(""),
    birthDate: varchar("birth_date", { length: 20 }).notNull().default(""),
    references: jsonb("references")
      .$type<ProfileReferenceDto[]>()
      .notNull()
      .default([]),
    signatureDataUrl: text("signature_data_url"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("client_profiles_user_id_idx").on(table.userId)],
);

/**
 * In-app notifications. Only the machine-readable kind plus a small payload are stored;
 * the bilingual copy is composed client-side so NL/DE switching stays instant.
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** order_paid | order_sent */
    kind: varchar("kind", { length: 40 }).notNull(),
    payload: jsonb("payload")
      .$type<Record<string, string | number | null>>()
      .notNull()
      .default({}),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("notifications_user_id_idx").on(table.userId)],
);

/**
 * System settings for Stripe & SMTP, configurable directly by the admin via /admin.
 * Falls back to process.env when empty.
 */
export const stripeCreditGrants = pgTable(
  "stripe_credit_grants",
  {
    /** Stripe Checkout Session id is the idempotency key for one credit purchase. */
    stripeSessionId: varchar("stripe_session_id", { length: 255 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credits: integer("credits").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("stripe_credit_grants_user_id_idx").on(table.userId)],
);

export const systemSettings = pgTable("system_settings", {
  id: varchar("id", { length: 50 }).primaryKey().default("default"),
  aiProvider: varchar("ai_provider", { length: 20 }),
  ollamaModel: varchar("ollama_model", { length: 100 }),
  ollamaVerifiedAt: timestamp("ollama_verified_at", { withTimezone: true }),
  ollamaVerifiedConfigHash: varchar("ollama_verified_config_hash", { length: 64 }),
  openaiApiKey: text("openai_api_key"),
  openaiModel: varchar("openai_model", { length: 100 }).default("gpt-4o"),
  openaiVerifiedAt: timestamp("openai_verified_at", { withTimezone: true }),
  stripePublishableKey: varchar("stripe_publishable_key", { length: 255 }),
  stripeSecretKey: text("stripe_secret_key"),
  stripeWebhookSecret: text("stripe_webhook_secret"),
  stripeVerifiedAt: timestamp("stripe_verified_at", { withTimezone: true }),
  stripeWebhookVerifiedAt: timestamp("stripe_webhook_verified_at", { withTimezone: true }),
  smtpVerifiedAt: timestamp("smtp_verified_at", { withTimezone: true }),
  smtpHost: varchar("smtp_host", { length: 255 }),
  smtpPort: integer("smtp_port").default(587),
  smtpSecure: boolean("smtp_secure").default(false),
  smtpUser: varchar("smtp_user", { length: 255 }),
  smtpPass: text("smtp_pass"),
  mailFrom: varchar("mail_from", { length: 255 }),
  googleClientId: varchar("google_client_id", { length: 255 }),
  googleClientSecret: text("google_client_secret"),
  appleClientId: varchar("apple_client_id", { length: 255 }),
  appleTeamId: varchar("apple_team_id", { length: 64 }),
  appleKeyId: varchar("apple_key_id", { length: 64 }),
  /** Apple "Sign in with Apple" .p8 private key (stored encrypted). */
  appleSecret: text("apple_secret"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** WebAuthn passkey credentials (one row per authenticator). */
export const webauthnCredentials = pgTable("webauthn_credentials", {
  /** base64url credential id — the authenticator's unique handle. */
  id: varchar("id", { length: 255 }).primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  /** COSE public key bytes, base64url encoded. */
  publicKey: text("public_key").notNull(),
  counter: integer("counter").notNull().default(0),
  transports: varchar("transports", { length: 100 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type LetterRow = typeof letters.$inferSelect;
/**
 * User-submitted problem reports (Fase 4). Owner-isolated for the visitor,
 * triaged by the single admin. The optional attachment lives in the database
 * (never a public URL) and is only served through the authorized route.
 */
export const problemReports = pgTable(
  "problem_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subject: varchar("subject", { length: 160 }).notNull(),
    /** bug | improvement | account | payment | other */
    category: varchar("category", { length: 40 }).notNull().default("other"),
    description: text("description").notNull(),
    /** low | normal | high */
    priority: varchar("priority", { length: 10 }).notNull().default("normal"),
    /** new | in_progress | resolved | closed */
    status: varchar("status", { length: 20 }).notNull().default("new"),
    /** Pathname only — never query, hash or origin. */
    route: varchar("route", { length: 255 }),
    /** Whitelisted technical context (viewport, locale, user agent). Never cookies, headers or tokens. */
    context: jsonb("context").$type<ProblemReportContext | null>(),
    attachmentName: varchar("attachment_name", { length: 255 }),
    attachmentType: varchar("attachment_type", { length: 120 }),
    attachmentData: bytea("attachment_data"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("problem_reports_user_id_idx").on(table.userId)],
);

export type ContactRow = typeof contacts.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type ClientProfileRow = typeof clientProfiles.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type ProblemReportRow = typeof problemReports.$inferSelect;
export type SystemSettingsRow = typeof systemSettings.$inferSelect;
