"use client";

import { useSearchParams } from "next/navigation";


/** Forward only non-sensitive choices, never arbitrary parameters, profile contents or credentials. */
export function useLetterLink(profileId: string) {
  const registered = useSearchParams().get("shipping") === "registered";
  return (path: string, letterId?: string) => {
    const params = new URLSearchParams();
    if (letterId) params.set("letterId", letterId);
    // Once saved, the draft is the source of truth; only carry a choice into an unsaved template.
    if (path === "/sjablonen" && profileId && profileId !== "loading" && profileId !== "unavailable") params.set("profileId", profileId);
    if (registered) params.set("shipping", "registered");
    return params.size ? `${path}?${params.toString()}` : path;
  };
}
