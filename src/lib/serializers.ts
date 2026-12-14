import type { ClientProfileRow, ContactRow, LetterRow, OrderRow } from "@/db/schema";
import type {
  ClientProfileDto,
  ContactDto,
  Country,
  FormFieldDto,
  LetterDto,
  LetterKind,
  OrderDto,
  ContactCategory,
  LetterStatus,
  Carrier,
  ShippingMethod,
  OrderStatus,
  SourceKind,
} from "@/lib/types";

/** Maps database rows to the JSON shapes the client consumes. Server-only. */

export function toLetterDto(row: LetterRow): LetterDto {
  return {
    id: row.id,
    title: row.title,
    kind: (row.kind === "form" ? "form" : "letter") as LetterKind,
    formFields: Array.isArray(row.formFields) ? (row.formFields as FormFieldDto[]) : null,
    formImageBase64: row.formImageBase64 ?? null,
    recipientEmail: row.recipientEmail ?? "",
    sourceKind: row.sourceKind as SourceKind,
    sourceFileName: row.sourceFileName ?? null,
    extraInstruction: row.extraInstruction,
    recipientName: row.recipientName,
    recipientLine1: row.recipientLine1,
    recipientLine2: row.recipientLine2,
    reference: row.reference,
    subject: row.subject,
    body: row.body,
    summary: row.summary,
    deadlineHint: row.deadlineHint,
    senderProfileId: row.senderProfileId,
    senderMissing: row.usesClientProfile && !row.senderProfileId,
    status: row.status as LetterStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toContactDto(row: ContactRow): ContactDto {
  return {
    id: row.id,
    name: row.name,
    line1: row.line1,
    line2: row.line2,
    country: row.country as Country,
    category: row.category as ContactCategory,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toOrderDto(row: OrderRow): OrderDto {
  return {
    id: row.id,
    letterId: row.letterId ?? null,
    shippingMethod: row.shippingMethod as ShippingMethod,
    carrier: row.carrier as Carrier,
    amountCents: row.amountCents,
    currency: row.currency,
    status: row.status as OrderStatus,
    paymentMethod: row.paymentMethod ?? null,
    trackingCode: row.trackingCode ?? null,
    snapshot: row.snapshot,
    createdAt: row.createdAt.toISOString(),
    paidAt: row.paidAt?.toISOString() ?? null,
    sentAt: row.sentAt?.toISOString() ?? null,
  };
}

export function toClientProfileDto(row: ClientProfileRow): ClientProfileDto {
  return {
    id: row.id,
    label: row.label,
    fullName: row.fullName,
    street: row.street,
    postalCode: row.postalCode,
    city: row.city,
    country: row.country === "NL" ? "NL" : "DE",
    email: row.email,
    phone: row.phone,
    birthDate: row.birthDate,
    references: Array.isArray(row.references) ? row.references : [],
    signatureDataUrl: row.signatureDataUrl ?? null,
    isDefault: row.isDefault,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
