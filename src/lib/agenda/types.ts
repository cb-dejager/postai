import type { LetterStatus } from "@/lib/types";

/** This is an unconfirmed fragment from a source document, never an agenda entry. */
export interface DeadlineHint {
  date: string;
  phrase: string;
  exclusive: boolean;
  example: boolean;
}

export const reminderChoices = [0, 1, 3, 7, 14] as const;
export type ReminderDays = typeof reminderChoices[number] | null;

export interface DeadlineFields {
  title: string;
  dueOn: string;
  remindDays: ReminderDays;
  note: string;
  letterId: string | null;
}

export interface LinkedLetter {
  id: string;
  title: string;
  recipientName: string;
  status: LetterStatus;
}

export interface Deadline extends DeadlineFields {
  id: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
  letter: LinkedLetter | null;
}
