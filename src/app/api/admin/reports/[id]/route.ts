import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { problemReports } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { adminAccess } from "@/lib/auth/admin";
import { UUID_RE, adminReportStatusSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const RETURN_COLUMNS = {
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

/** PATCH /api/admin/reports/[id] — triage status change (admin only). */
export async function PATCH(req: Request, { params }: RouteContext) {
  const access = await adminAccess(req);
  if (!access) return apiError("admin_unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);
  const parsed = await parseBody(req, adminReportStatusSchema);
  if (!parsed.ok) return parsed.response;

  const [updated] = await db
    .update(problemReports)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(problemReports.id, id))
    .returning(RETURN_COLUMNS);
  if (!updated) return apiError("not_found", 404);

  return NextResponse.json(updated, { headers: { "Cache-Control": "private, no-store" } });
}
