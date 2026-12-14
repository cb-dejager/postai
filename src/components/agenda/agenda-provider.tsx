"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, describeError } from "@/lib/api-client";
import { isReminderActive, orderByDueDate, todayInPostZone } from "@/lib/agenda/dates";
import type { Deadline, DeadlineFields, DeadlineHint, LinkedLetter } from "@/lib/agenda/types";
import type { NewLetter } from "@/lib/validation";

export interface EditorRequest {
  item?: Deadline;
  title?: string;
  date?: string;
  fixedLetter?: LinkedLetter;
  hint?: DeadlineHint | null;
  draft?: NewLetter;
  onSaved?: (deadline: Deadline) => void;
}

function useAgendaState() {
  const [items, setItems] = useState<Deadline[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [today, setToday] = useState(() => todayInPostZone());
  const [editor, setEditor] = useState<EditorRequest | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const inflight = useRef(new Set<string>());
  const version = useRef(0);
  const path = usePathname();
  const { t } = useI18n();
  const toast = useToast();

  const refresh = useCallback(() => {
    if (inflight.current.size) return;
    const request = ++version.current;
    return api<{ items: Deadline[] }>("/api/deadlines")
      .then(({ items }) => {
        if (version.current !== request) return;
        setItems(items);
        setStatus("ready");
      })
      .catch(() => {
        if (version.current === request) setStatus("error");
      });
  }, []);

  useEffect(() => {
    // Revalidate linked letter titles after edits, on tab focus, and at a date change.
    const focus = () => {
      if (document.visibilityState !== "visible") return;
      setToday(todayInPostZone());
      void refresh();
    };
    void refresh();
    const timer = window.setInterval(() => {
      if (todayInPostZone() !== today) focus();
    }, 30_000);
    document.addEventListener("visibilitychange", focus);
    return () => {
      version.current += 1;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [refresh, path, today]);

  // Ignore requests started before a mutation. Restore only the affected row on failure.
  function update(item: Deadline) {
    setItems((all) => [...all.filter((row) => row.id !== item.id), item].sort(orderByDueDate));
  }

  async function change<T>(key: string, operation: () => Promise<T>) {
    if (inflight.current.has(key)) throw new ApiError("deadline_changed", 409);
    version.current += 1;
    inflight.current.add(key);
    setBusy(new Set(inflight.current));
    try {
      return await operation();
    } finally {
      inflight.current.delete(key);
      setBusy(new Set(inflight.current));
      if (!inflight.current.size) void refresh();
    }
  }

  async function save(fields: DeadlineFields, request: EditorRequest) {
    const { item, draft } = request;
    return change(item?.id ?? "new", async () => {
      const saved = await api<Deadline>(item ? `/api/deadlines/${item.id}` : "/api/deadlines", {
        method: item ? "PATCH" : "POST",
        json: item ? { ...fields, revision: item.revision } : { ...fields, draft },
      });
      update(saved);
      request.onSaved?.(saved);
      toast.success(t(draft ? "agenda.savedBoth" : "agenda.saved"));
      setEditor(null);
      return saved;
    });
  }

  async function remove(item: Deadline) {
    await change(item.id, async () => {
      setItems((all) => all.filter((row) => row.id !== item.id));
      try {
        await api(`/api/deadlines/${item.id}?revision=${item.revision}`, { method: "DELETE" });
        toast.success(t("agenda.deleted"));
        setEditor(null);
      } catch (error) {
        update(item);
        throw error;
      }
    });
  }

  async function toggle(item: Deadline) {
    const completed = !item.completedAt;
    try {
      await change(item.id, async () => {
        update({ ...item, completedAt: completed ? new Date().toISOString() : null });
        try {
          const saved = await api<Deadline>(`/api/deadlines/${item.id}`, {
            method: "PATCH", json: { completed, revision: item.revision },
          });
          update(saved);
          toast.success(t(completed ? "agenda.completed" : "agenda.reopened"));
        } catch (error) {
          update(item);
          throw error;
        }
      });
    } catch (error) {
      toast.error(describeError(error, t));
    }
  }

  const reminders = items.filter((item) => isReminderActive(item, today));
  return { items, today, reminders, status, busy, refresh, toggle, editor, setEditor, save, remove };
}

const Agenda = createContext<ReturnType<typeof useAgendaState> | null>(null);

export function AgendaProvider({ children }: { children: ReactNode }) {
  const state = useAgendaState();
  return <Agenda value={state}>{children}</Agenda>;
}

export function useAgenda() {
  const state = useContext(Agenda);
  if (!state) throw new Error("Missing workspace agenda provider");
  return state;
}
