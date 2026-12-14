import { eq } from "drizzle-orm";
import type { db } from "@/db";
import { deadlines, letters } from "@/db/schema";
import { shiftDay, todayInPostZone } from "./dates";
import type { ReminderDays } from "./types";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Deliberately separate from importing real document dates. Only run on demo provisioning. */
export async function seedDemoAgenda(tx: Transaction, userId: string) {
  const today = todayInPostZone();
  const demoLetters = await tx.select({ id: letters.id, title: letters.title }).from(letters).where(eq(letters.userId, userId));
  const examples: Array<{ title: string; linked?: string; offset: number; days: ReminderDays; note?: string; done?: boolean }> = [
    { title: "Loonstroken opvragen", offset: -2, days: 1, note: "Vraag de laatste drie loonstroken op bij de salarisadministratie." },
    { title: "Bewijsstukken voor het Finanzamt", linked: "Bezwaar Steuerbescheid 2025", offset: 0, days: 3, note: "Controleer de rittenstaat en de werkgeversverklaring." },
    { title: "Inkomen voor zorgtoeslag controleren", linked: "Zorgtoeslag herzien 2026", offset: 2, days: 3 },
    { title: "Bevestiging opzegging nakijken", linked: "Kündigung Mobilfunkvertrag", offset: 6, days: 1 },
    { title: "Familienkasse bellen", linked: "Nachweis Kindergeld 2026", offset: 12, days: 3, note: "Is de schoolverklaring ontvangen?" },
    { title: "Pensioenoverzicht aanvragen", linked: "Rentenauskunft anfordern", offset: -5, days: 7, done: true },
  ];
  await tx.insert(deadlines).values(examples.map((example) => ({
    userId,
    letterId: demoLetters.find((letter) => letter.title === example.linked)?.id ?? null,
    title: example.title,
    note: example.note ?? "",
    dueOn: shiftDay(today, example.offset),
    remindDays: example.days,
    completedAt: example.done ? new Date() : null,
  })));
}
