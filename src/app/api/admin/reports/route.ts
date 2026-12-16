import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { problemReports, users } from "@/db/schema";
import { apiError } from "@/lib/api";
import { adminAccess } from "@/lib/auth/admin";
import { toAdminProblemReportDto } from "@/lib/serializers";

export const dynamic = "force-dynamic";

/** Explicit columns: the attachment bytes are never loaded into the list. */
const QUEUE_COLUMNS = {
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

/**
 * GET reads the triage queue from the cookie session; POST accepts the same
 * queue with the temporary preview credential (mirrors /api/admin/orders).
 */
async function listReports(req: Request) {
  const access = await adminAccess(req);
  if (!access) return apiError("admin_unauthorized", 401);

  const rows = await db
    .select({ report: QUEUE_COLUMNS, reporterName: users.name, reporterEmail: users.email })
    .from(problemReports)
    .innerJoin(users, eq(users.id, problemReports.userId))
    .orderBy(desc(problemReports.createdAt));

  return NextResponse.json(
    {
      items: rows.map(({ report, reporterName, reporterEmail }) =>
        toAdminProblemReportDto({ ...report, reporterName, reporterEmail }),
      ),
      cookieActive: access === "cookie",
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export const GET = listReports;
export const POST = listReports;
