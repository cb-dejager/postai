/**
 * Shared domain types. Safe to import from both server and client code.
 */

export type Country = "NL" | "DE";
export type LetterStatus = "draft" | "ready" | "ordered" | "sent";
export type ShippingMethod = "standard" | "registered";
export type Carrier = "postnl" | "deutsche_post";
export type OrderStatus = "pending_payment" | "paid" | "sent" | "cancelled" | "failed";
export type ContactCategory =
  | "tax"
  | "insurance"
  | "pension"
  | "employer"
  | "bank"
  | "government"
  | "other";
export type ReportCategory = "bug" | "improvement" | "account" | "payment" | "other";
export type ReportPriority = "low" | "normal" | "high";
export type ReportStatus = "new" | "in_progress" | "resolved" | "closed";

/**
 * Safe technical context attached to a problem report. Strict whitelist —
 * never cookies, headers, session tokens, form contents or letter data.
 */
export interface ProblemReportContext {
  viewport?: { w: number; h: number };
  locale?: string;
  userAgent?: string;
}

export type PlanType = "free" | "pro";
export type SourceKind = "image" | "pdf" | "none";
export type LetterKind = "letter" | "form";

/** One filled-in row of a scanned paper form, with optional coordinates for the original visual scan overlay (Stirling-PDF style). */
export interface FormFieldDto {
  id: string;
  label: string;
  value: string;
  /** Percentage-based position on the original form image (0-100%) */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fontSize?: number;
  align?: "left" | "center" | "right";
}

/** The sender as printed on the letter. Comes from the localStorage profile or a saved client profile. */
export interface SenderInfo {
  name: string;
  street: string;
  postalCode: string;
  city: string;
  country: Country;
  email: string;
  phone: string;
  /** Optional transparent PNG data URL captured with the signature pad. */
  signatureDataUrl?: string | null;
}

export interface ProfileReferenceDto {
  id: string;
  label: string;
  value: string;
}

/** Persistent sender / client profile stored in PostgreSQL (great for accountants & Steuerberater). */
export interface ClientProfileDto {
  id: string;
  label: string;
  fullName: string;
  street: string;
  postalCode: string;
  city: string;
  country: Country;
  email: string;
  phone: string;
  birthDate: string;
  references: ProfileReferenceDto[];
  signatureDataUrl: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The editable text content of a letter (DIN 5008 blocks). */
export interface LetterContent {
  recipientName: string;
  recipientLine1: string;
  recipientLine2: string;
  reference: string;
  subject: string;
  body: string;
  summary: string;
}

export interface LetterDto extends LetterContent {
  kind: LetterKind;
  formFields: FormFieldDto[] | null;
  formImageBase64?: string | null;
  recipientEmail: string;
  deadlineHint: import("@/lib/agenda/types").DeadlineHint | null;
  senderProfileId: string | null;
  senderMissing: boolean;
  id: string;
  title: string;
  sourceKind: SourceKind;
  sourceFileName: string | null;
  extraInstruction: string;
  status: LetterStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ContactDto {
  id: string;
  name: string;
  line1: string;
  line2: string;
  country: Country;
  category: ContactCategory;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/** Immutable snapshot stored with each order so the admin can print exactly what was paid for. */
export interface OrderSnapshot {
  kind?: LetterKind;
  title: string;
  sender: SenderInfo;
  recipient: { name: string; line1: string; line2: string };
  recipientEmail?: string;
  reference: string;
  subject: string;
  body: string;
  /** Structured rows for filled-in forms; the letter body carries the same data as readable text. */
  formFields?: Array<{
    label: string;
    value: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    fontSize?: number;
  }>;
  /** Preserved original scan or photo for visual form fulfillment overlay (Stirling-PDF style) */
  formImageBase64?: string | null;
  letterDate: string;
}

export interface OrderDto {
  id: string;
  letterId: string | null;
  shippingMethod: ShippingMethod;
  carrier: Carrier;
  amountCents: number;
  currency: string;
  status: OrderStatus;
  paymentMethod: string | null;
  trackingCode: string | null;
  snapshot: OrderSnapshot;
  createdAt: string;
  paidAt: string | null;
  sentAt: string | null;
}

export interface AdminOrderDto extends OrderDto {
  customerName: string;
  customerEmail: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  plan: PlanType;
  freeEmailsUsed: number;
  emailCredits: number;
}

export interface SystemSettingsDto {
  /** Stored provider secrets could not be decrypted with the current key. */
  settingsEncryptionBroken: boolean;
  aiProvider: "openai" | "ollama";
  ollamaConfigured: boolean;
  ollamaModel: string;
  ollamaVerifiedAt: string | null;
  openaiConfigured: boolean;
  openaiApiKeyMasked: string;
  openaiModel: string;
  openaiVerifiedAt: string | null;
  stripeConfigured: boolean;
  stripeLiveMode: boolean;
  stripeWebhookConfigured: boolean;
  stripeVerifiedAt: string | null;
  stripeWebhookVerifiedAt: string | null;
  smtpVerifiedAt: string | null;
  stripePublishableKey: string;
  stripeSecretKeyMasked: string;
  stripeWebhookSecretMasked: string;
  smtpConfigured: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassMasked: string;
  mailFrom: string;
  googleLoginConfigured: boolean;
  googleClientId: string;
  googleClientSecretMasked: string;
  appleLoginConfigured: boolean;
  appleClientId: string;
  appleTeamId: string;
  appleKeyId: string;
  appleSecretMasked: string;
  updatedAt: string | null;
}

/** In-app notification feed entry. Only the kind plus payload are stored. */
export type NotificationKind = "order_paid" | "order_sent";

export interface NotificationPayload {
  title?: string;
  orderId?: string;
  trackingCode?: string | null;
  amountCents?: number;
}

export interface NotificationDto {
  id: string;
  kind: NotificationKind;
  payload: NotificationPayload;
  readAt: string | null;
  createdAt: string;
}

export interface ProblemReportDto {
  id: string;
  subject: string;
  category: ReportCategory;
  description: string;
  priority: ReportPriority;
  status: ReportStatus;
  route: string | null;
  context: ProblemReportContext | null;
  attachmentName: string | null;
  attachmentType: string | null;
  hasAttachment: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Admin view adds the reporter identity; the attachment bytes stay on the server. */
export interface AdminProblemReportDto extends ProblemReportDto {
  userId: string;
  reporterName: string;
  reporterEmail: string;
}
