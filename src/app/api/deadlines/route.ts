import { db } from "@/db";
import { deadlines, letters } from "@/db/schema";
import { agendaResponse, deadlineDto, letterSummary, listDeadlines, ownedLetter } from "@/lib/agenda/data";
import { apiError, parseBody } from "@/lib/api";
import { canLinkSender } from "@/lib/letters/sender-access";
import { getCurrentUser } from "@/lib/auth/session";
import { deadlineCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);
  return agendaResponse({ items: await listDeadlines(user.id) });
}

/** A generator can create its first draft and confirmed calendar action atomically. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);
  const parsed = await parseBody(req, deadlineCreateSchema);
  if (!parsed.ok) return parsed.response;
  const { draft, letterId, ...fields } = parsed.data;

  const item = await db.transaction(async (tx) => {
    let linked = letterId ? await ownedLetter(tx, user.id, letterId) : null;
    if (letterId && !linked) return null;
    if (draft) {
      if (!await canLinkSender(tx, user.id, draft.senderProfileId)) return "missing";
      [linked] = await tx.insert(letters).values({
        ...draft, userId: user.id, status: "draft", usesClientProfile: Boolean(draft.senderProfileId),
      }).returning(letterSummary);
    }
    const [created] = await tx.insert(deadlines)
      .values({ ...fields, userId: user.id, letterId: linked?.id ?? null }).returning();
    return deadlineDto(created, linked);
  });

  if (item === "missing") return apiError("sender_missing", 404);
  return item ? agendaResponse(item, 201) : apiError("not_found", 404);
}
