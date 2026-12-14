import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { deadlines, letters, type DeadlineRow } from "@/db/schema";
import type { Deadline, LinkedLetter } from "./types";

type Reader = Pick<typeof db, "select">;
export const letterSummary = {
  id: letters.id, title: letters.title, recipientName: letters.recipientName, status: letters.status,
};

type Summary = Omit<LinkedLetter, "status"> & { status: string };

export function deadlineDto(row: DeadlineRow, letter: Summary | null): Deadline {
  return {
    id: row.id,
    title: row.title,
    dueOn: row.dueOn,
    note: row.note,
    remindDays: row.remindDays,
    revision: row.revision,
    letterId: letter?.id ?? null,
    letter: letter ? { ...letter, status: letter.status as LinkedLetter["status"] } : null,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** A link is never proof of access: verify both sides, and only expose a small letter label. */
export async function listDeadlines(userId: string, id?: string) {
  const rows = await db.select({ item: deadlines, letter: letterSummary })
    .from(deadlines)
    .leftJoin(letters, and(eq(letters.id, deadlines.letterId), eq(letters.userId, userId)))
    .where(and(eq(deadlines.userId, userId), id ? eq(deadlines.id, id) : undefined))
    .orderBy(asc(deadlines.dueOn), asc(deadlines.title), asc(deadlines.id));
  return rows.map(({ item, letter }) => deadlineDto(item, letter));
}

/** Hold the referenced row during a write so a simultaneous deletion cannot invalidate it. */
export async function ownedLetter(tx: Reader, userId: string, id: string) {
  const [letter] = await tx.select(letterSummary).from(letters)
    .where(and(eq(letters.id, id), eq(letters.userId, userId))).for("key share");
  return letter ?? null;
}

export function agendaResponse(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}
