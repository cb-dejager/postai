import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { problemReports } from "@/db/schema";
import { apiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import {
  MAX_REPORT_ATTACHMENT_BYTES,
  REPORT_ATTACHMENT_TYPES,
  sanitizeAttachmentName,
  sanitizeReportRoute,
} from "@/lib/reports";
import { rateLimit, rateLimitedResponse } from "@/lib/rate-limit";
import { toProblemReportDto } from "@/lib/serializers";
import { problemReportCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Everything except the attachment bytes — the list must stay light. */
const LIST_COLUMNS = {
  id: problemReports.id,
  userId: problemReports.userId,
  subject: problemReports.subject,
  category: problemReports.category,
  description: problemReports.description,
  priority: problemReports.priority,
  status: problemReports.status,
  route: problemReports.route,
  context: problemReports.context,
  attachmentName: problemReports.attachmentName,
  attachmentType: problemReports.attachmentType,
  createdAt: problemReports.createdAt,
  updatedAt: problemReports.updatedAt,
};

const MAX_REPORTS_PER_HOUR = 10;

function field(form: FormData, key: string): string | null {
  const value = form.get(key);
  return typeof value === "string" ? value : null;
}

/** GET /api/reports — the signed-in visitor's own reports (owner isolation). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const rows = await db
    .select(LIST_COLUMNS)
    .from(problemReports)
    .where(eq(problemReports.userId, user.id))
    .orderBy(desc(problemReports.createdAt));
  return NextResponse.json(
    { items: rows.map((row) => toProblemReportDto(row)) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/**
 * POST /api/reports — multipart/form-data so the optional bounded attachment
 * travels with the text fields. The technical context is whitelisted; the
 * attachment is capped and type-restricted before it touches the database.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const limit = rateLimit(`report:${user.id}`, MAX_REPORTS_PER_HOUR, 3_600_000);
  if (!limit.allowed) return rateLimitedResponse(limit, "too_many_requests");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return apiError("invalid_input", 400);
  }

  const rawContext = field(form, "context");
  let contextJson: unknown = undefined;
  if (rawContext) {
    try {
      contextJson = JSON.parse(rawContext);
    } catch {
      return apiError("invalid_input", 422);
    }
  }

  const parsed = problemReportCreateSchema.safeParse({
    subject: field(form, "subject"),
    category: field(form, "category"),
    description: field(form, "description"),
    priority: field(form, "priority") ?? undefined,
    route: field(form, "route") ?? undefined,
    context: contextJson ?? undefined,
  });
  if (!parsed.success) return apiError("invalid_input", 422);
  const data = parsed.data;

  let attachment: { name: string; type: string; data: Buffer } | null = null;
  const file = form.get("attachment");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_REPORT_ATTACHMENT_BYTES) return apiError("attachment_too_large", 422);
    if (!(REPORT_ATTACHMENT_TYPES as readonly string[]).includes(file.type)) {
      return apiError("attachment_unsupported", 422);
    }
    attachment = {
      name: sanitizeAttachmentName(file.name),
      type: file.type,
      data: Buffer.from(await file.arrayBuffer()),
    };
  }

  const [row] = await db
    .insert(problemReports)
    .values({
      userId: user.id,
      subject: data.subject,
      category: data.category,
      description: data.description,
      priority: data.priority,
      route: sanitizeReportRoute(data.route),
      context: data.context ?? null,
      attachmentName: attachment?.name ?? null,
      attachmentType: attachment?.type ?? null,
      attachmentData: attachment?.data ?? null,
    })
    .returning(LIST_COLUMNS);

  return NextResponse.json(toProblemReportDto(row!), { status: 201 });
}
