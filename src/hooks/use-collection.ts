"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";

/**
 * Loads a list from a JSON API (`{ items: T[] }`) and exposes setItems for optimistic updates.
 */
export function useCollection<T extends { id: string }>(url: string) {
  const [items, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async () => {
    try {
      const data = await api<{ items: T[] }>(url);
      setItems(data.items);
      setError(null);
      setStatus("ready");
    } catch (err) {
      setError(err);
      setStatus("error");
    }
  }, [url]);

  useEffect(() => {
    let cancelled = false;
    api<{ items: T[] }>(url)
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setError(null);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return {
    items,
    setItems,
    status,
    error,
    reload,
    isLoading: status === "loading",
  };
}
