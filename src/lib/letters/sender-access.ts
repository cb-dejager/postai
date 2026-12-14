import { and, eq } from "drizzle-orm";
import type { db } from "@/db";
import { clientProfiles } from "@/db/schema";

/** Check the workspace before linking a draft. No address or signature is copied. */
export async function canLinkSender(reader: Pick<typeof db, "select">, userId: string, profileId?: string | null) {
  if (!profileId) return true;
  const [owned] = await reader.select({ id: clientProfiles.id }).from(clientProfiles)
    .where(and(eq(clientProfiles.userId, userId), eq(clientProfiles.id, profileId))).for("key share");
  return Boolean(owned);
}
