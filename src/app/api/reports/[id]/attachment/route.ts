import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { problemReports } from "@/db/schema";
import { apiError } from "@/lib/api";
import { adminAccess } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/reports/[id]/attachment — the stored bytes, never a public URL.
 * Owners read their own; the admin reads any. A signed-in non-owner gets 404
 * so report ids cannot be probed.
 */
export async function GET(req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  const admin = user ? null : await adminAccess(req);
  if (!user && !admin) return apiError("unauthorized", 401);

  const { id } = await params;
  const [row] = await db
    .select({
      userId: problemReports.userId,
      attachmentName: problemReports.attachmentName,
      attachmentType: problemReports.attachmentType,
      attachmentData: problemReports.attachmentData,
    })
    .from(problemReports)
    .where(
      admin
        ? eq(problemReports.id, id)
        : and(eq(problemReports.id, id), eq(problemReports.userId, user!.id)),
    )
    .limit(1);

  if (!row?.attachmentData) return apiError("not_found", 404);

  const filename = row.attachmentName ?? "bijlage";
  return new NextResponse(new Uint8Array(row.attachmentData), {
    status: 200,
    headers: {
      "Content-Type": row.attachmentType ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Content-Length": String(row.attachmentData.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
